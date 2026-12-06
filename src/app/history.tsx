import React, { useState, useEffect } from 'react';
import { useIsFocused } from '@react-navigation/native';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  useColorScheme,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LOGO_BASE64 } from '../constants/logo';
import {
  subscribeToHistorySnapshots,
  saveHistorySnapshot,
  saveGraniteSlabs,
  saveTilesState,
  loadGraniteSlabs,
  loadTilesState,
  deleteHistorySnapshot,
  getAllProfiles,
  ensureLocalDemoDataSeeded,
  type HistorySnapshot,
  type GraniteSlab,
  type TilesState,
  type Profile,
} from '../lib/cloudSync';
import { ADMIN_PROFILE_ID } from '../lib/demoData';
import ProfileSelection from '../components/ProfileSelection';
import { APP_VERSION } from '../constants/version';

export default function HistoryScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const isFocused = useIsFocused();

  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>('');
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Data states
  const [activeSlabs, setActiveSlabs] = useState<GraniteSlab[]>([]);
  const [activeTiles, setActiveTiles] = useState<TilesState | null>(null);
  const [snapshots, setSnapshots] = useState<HistorySnapshot[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  // Admin states
  const [adminProfiles, setAdminProfiles] = useState<Profile[]>([]);
  const [selectedAdminProfile, setSelectedAdminProfile] = useState<string | null>(null);
  const [selectedAdminName, setSelectedAdminName] = useState<string>('');

  // Reload profile and active data when tab becomes active/focused
  useEffect(() => {
    if (!isFocused) return;
    const reloadOnFocus = async () => {
      // Load active profile from storage
      const pId = await AsyncStorage.getItem('@active_profile_id');
      const pName = await AsyncStorage.getItem('@active_profile_name');
      if (pId) {
        setProfileId(pId);
        setProfileName(pName || pId);

        if (pId === ADMIN_PROFILE_ID) {
          const all = await getAllProfiles();
          setAdminProfiles(all);
        }

        const targetProfileId = selectedAdminProfile || pId;
        loadActiveData(targetProfileId);
      }
    };
    reloadOnFocus();
  }, [isFocused, selectedAdminProfile]);

  useEffect(() => {
    initProfile();
  }, []);

  // Real-time Firestore subscription hook with local AsyncStorage fallback
  useEffect(() => {
    const targetProfileId = selectedAdminProfile || profileId;
    if (!targetProfileId) return;

    let unsubscribed = false;
    let unsubscribeFirestore: (() => void) | null = null;

    // Load local cache immediately for zero-latency instant display
    const loadLocalFallback = async () => {
      try {
        await ensureLocalDemoDataSeeded();
        const localKey = `@history_snapshots_${targetProfileId}`;
        const savedLocal = await AsyncStorage.getItem(localKey);
        if (savedLocal && !unsubscribed) {
          const localHistory = JSON.parse(savedLocal);
          setSnapshots(localHistory);
        }
      } catch (err) {
        console.error('Failed to load local history cache:', err);
      }
    };
    loadLocalFallback();

    // Listen to database changes in real-time
    try {
      unsubscribeFirestore = subscribeToHistorySnapshots(targetProfileId, (updatedHistory) => {
        if (!unsubscribed) {
          setSnapshots(updatedHistory);
          // Sync local storage with latest cloud records
          AsyncStorage.setItem(`@history_snapshots_${targetProfileId}`, JSON.stringify(updatedHistory)).catch(e =>
            console.error('Failed to sync history to local cache:', e)
          );
        }
      });
    } catch (e) {
      console.error('Failed to subscribe to Firestore history:', e);
    }

    return () => {
      unsubscribed = true;
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, [profileId, selectedAdminProfile]);

  // Load active data for target profile
  useEffect(() => {
    const targetProfileId = selectedAdminProfile || profileId;
    if (targetProfileId) {
      loadActiveData(targetProfileId);
    }
  }, [profileId, selectedAdminProfile]);

  const initProfile = async () => {
    try {
      const pId = await AsyncStorage.getItem('@active_profile_id');
      const pName = await AsyncStorage.getItem('@active_profile_name');
      if (pId) {
        setProfileId(pId);
        setProfileName(pName || pId);

        if (pId === ADMIN_PROFILE_ID) {
          const all = await getAllProfiles();
          setAdminProfiles(all);
          setSelectedAdminProfile(pId);
          setSelectedAdminName(pName || pId);
        }
      }
    } catch (e) {
      console.error('Failed to init profile in history', e);
    } finally {
      setInitializing(false);
    }
  };

  const loadActiveData = async (pId: string) => {
    setLoading(true);
    try {
      // Slabs
      const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
      if (localSlabs) {
        setActiveSlabs(JSON.parse(localSlabs));
      } else {
        const cloudSlabs = await loadGraniteSlabs(pId);
        setActiveSlabs(cloudSlabs);
      }

      // Tiles
      const localTiles = await AsyncStorage.getItem(`@tiles_state_${pId}`);
      if (localTiles) {
        setActiveTiles(JSON.parse(localTiles));
      } else {
        const cloudTiles = await loadTilesState(pId);
        setActiveTiles(cloudTiles);
      }
    } catch (e) {
      console.error('Failed to load history data', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSnapshot = async () => {
    const targetProfileId = selectedAdminProfile || profileId;
    if (!targetProfileId) return;
    setSyncing(true);
    try {
      const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${targetProfileId}`) || '';
      const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${targetProfileId}`) || '';
      await saveHistorySnapshot(targetProfileId, activeSlabs, activeTiles || {}, activeClientName, activeMId);
      showAlert('Success', 'Current measurements saved as a record in history.');
    } catch (e) {
      console.error(e);
      showAlert('Error', 'Failed to save snapshot.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteRecord = async (snapshotId: string) => {
    const targetProfileId = selectedAdminProfile || profileId;
    if (!targetProfileId) return;

    showAlert(
      'Delete Record?',
      'Are you sure you want to permanently delete this history record? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await deleteHistorySnapshot(targetProfileId, snapshotId);
              showAlert('Success', 'History record deleted successfully.');
            } catch (e) {
              console.error(e);
              showAlert('Error', 'Failed to delete record.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleRestore = (snapshot: HistorySnapshot) => {
    const targetProfileId = selectedAdminProfile || profileId;
    if (!targetProfileId) return;

    const displayDate = snapshot.formattedDate || snapshot.id;
    showAlert(
      'Edit Measurement?',
      `Are you sure you want to edit the measurements from ${displayDate}? This will load them into the calculator.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Edit',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const slabs = snapshot.granite_slabs || [];
              const tiles = snapshot.tiles_state || {};

              // Save local
              await AsyncStorage.setItem(`@granite_slabs_${targetProfileId}`, JSON.stringify(slabs));
              await AsyncStorage.setItem(`@tiles_state_${targetProfileId}`, JSON.stringify(tiles));
              await AsyncStorage.setItem(`@active_history_record_id_${targetProfileId}`, snapshot.id);

              if (snapshot.clientName) {
                await AsyncStorage.setItem(`@granite_client_name_${targetProfileId}`, snapshot.clientName);
              } else {
                await AsyncStorage.removeItem(`@granite_client_name_${targetProfileId}`);
              }

              if (snapshot.measurementId) {
                await AsyncStorage.setItem(`@granite_measurement_id_${targetProfileId}`, snapshot.measurementId);
              } else {
                await AsyncStorage.removeItem(`@granite_measurement_id_${targetProfileId}`);
              }

              // Save cloud
              await saveGraniteSlabs(targetProfileId, slabs);
              await saveTilesState(targetProfileId, tiles);

              setActiveSlabs(slabs);
              setActiveTiles(tiles);

              showAlert('Success', 'Measurements loaded for editing! Switch to Granite or Tiles tab to view and modify them.');
            } catch (e) {
              console.error(e);
              showAlert('Error', 'Failed to load measurements.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const showAlert = (title: string, message: string, buttons?: { text: string; style?: 'default' | 'destructive' | 'cancel'; onPress?: () => void }[]) => {
    if (Platform.OS === 'web') {
      if (buttons && buttons.length > 0) {
        const confirmButton = buttons.find(b => b.style === 'destructive' || b.text === 'Restore' || b.text === 'Delete') || buttons[buttons.length - 1];
        const result = window.confirm(`${title}\n\n${message}`);
        if (result && confirmButton?.onPress) {
          confirmButton.onPress();
        }
      } else {
        window.alert(`${title}\n\n${message}`);
      }
    } else {
      Alert.alert(title, message, buttons);
    }
  };

  const activeThemeStyles = isDark ? darkStyles : lightStyles;

  if (initializing) {
    return (
      <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </SafeAreaView>
    );
  }

  if (!profileId) {
    return (
      <ProfileSelection
        onSelect={(id, name) => {
          setProfileId(id);
          setProfileName(name);
          loadActiveData(id);
        }}
      />
    );
  }

  const activeSlabsArea = activeSlabs.reduce((sum, s) => sum + s.areaSqFt, 0);

  return (
    <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header Panel */}
      <View style={[styles.headerContainer, activeThemeStyles.borderBottom]}>
        <Text style={[styles.headerTitle, activeThemeStyles.textPrimary]}>Saved Records</Text>
        <View style={styles.headerRight}>
          {profileName ? (
            <TouchableOpacity
              style={styles.profileChip}
              onPress={async () => {
                await AsyncStorage.removeItem('@active_profile_id');
                await AsyncStorage.removeItem('@active_profile_name');
                setProfileId(null);
                setProfileName('');
              }}
            >
              <Ionicons name="person-circle-outline" size={14} color="#D32F2F" />
              <Text style={styles.profileChipText}>{profileName}</Text>
              <Ionicons name="chevron-down" size={12} color="#D32F2F" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={[styles.clearButton, { flexDirection: 'row', alignItems: 'center', gap: 4 }]} onPress={() => loadActiveData(profileId)}>
            <Ionicons name="refresh-outline" size={16} color="#FF5B80" />
            <Text style={{ color: '#FF5B80', fontSize: 13, fontWeight: 'bold' }}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Admin Profile Selector Chips */}
        {profileId === ADMIN_PROFILE_ID && adminProfiles.length > 0 && (
          <View style={styles.adminSelector}>
            <Text style={[styles.adminSelectorLabel, activeThemeStyles.textSecondary]}>
              Viewing Records For:
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.adminChipsContainer}>
              {adminProfiles.map((p) => {
                const isSelected = selectedAdminProfile === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.adminChip,
                      isSelected && styles.adminChipActive,
                      { borderColor: isDark ? '#2D3748' : '#E2E8F0' },
                    ]}
                    onPress={() => {
                      setSelectedAdminProfile(p.id);
                      setSelectedAdminName(p.name);
                    }}
                  >
                    <Text style={[styles.adminChipText, isSelected && styles.adminChipTextActive]}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Active measurements card */}
        <View style={[styles.card, activeThemeStyles.card]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Active Measurements</Text>
            {syncing ? (
              <ActivityIndicator size="small" color="#D32F2F" />
            ) : (
              <TouchableOpacity style={styles.saveSnapshotBtn} onPress={handleSaveSnapshot}>
                <Ionicons name="cloud-upload-outline" size={16} color="#D32F2F" />
                <Text style={styles.saveSnapshotBtnText}>Save Record</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={[styles.cardSubtitle, activeThemeStyles.textSecondary]}>
            These are your current working measurements. Tap "Save Record" to back them up as a permanent entry in history.
          </Text>

          <View style={styles.measurementsSummary}>
            {/* Granite Summary */}
            <View style={[styles.summaryItem, { borderRightWidth: 1, borderColor: isDark ? '#2D3748' : '#E2E8F0' }]}>
              <Text style={[styles.summaryLabel, activeThemeStyles.textSecondary]}>Granite Slabs</Text>
              <Text style={[styles.summaryVal, activeThemeStyles.textPrimary]}>{activeSlabs.length} Slabs</Text>
              <Text style={styles.summarySubVal}>{activeSlabsArea.toFixed(2)} sqft</Text>
            </View>

            {/* Tiles Summary */}
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryLabel, activeThemeStyles.textSecondary]}>Tiles Rooms</Text>
              <Text style={[styles.summaryVal, activeThemeStyles.textPrimary]}>
                {activeTiles?.flooringRooms?.length || 0} Rooms
              </Text>
              <Text style={styles.summarySubVal}>
                Bath: {activeTiles?.bathrooms?.length || 0} | Stairs: {activeTiles?.staircases?.length || 0} | Park: {activeTiles?.parkings?.length || 0}
              </Text>
            </View>
          </View>
        </View>

        {/* History Snapshots list */}
        <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary]}>Saved Calculations ({snapshots.length})</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#D32F2F" style={{ marginTop: 24 }} />
        ) : snapshots.length === 0 ? (
          <View style={[styles.emptyContainer, activeThemeStyles.card]}>
            <Ionicons name="archive-outline" size={44} color={isDark ? '#2D3748' : '#CBD5E0'} style={{ marginBottom: 12 }} />
            <Text style={[styles.emptyTitle, activeThemeStyles.textPrimary]}>No Saved Calculations Yet</Text>
            <Text style={[styles.emptySubtitle, activeThemeStyles.textSecondary]}>
              Tap the "Save Record" button above to archive your first set of measurements.
            </Text>
          </View>
        ) : (
          snapshots.map((snap) => {
            const isExpanded = expandedDate === snap.id;
            const snapSlabs = snap.granite_slabs || [];
            const snapSlabsArea = snapSlabs.reduce((sum, s) => sum + s.areaSqFt, 0);
            const snapRoomsCount = snap.tiles_state?.flooringRooms?.length || 0;

            return (
              <View key={snap.id} style={[styles.card, activeThemeStyles.card, { paddingVertical: 12 }]}>
                <TouchableOpacity
                  style={styles.snapshotHeader}
                  onPress={() => setExpandedDate(isExpanded ? null : snap.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.snapshotDate, activeThemeStyles.textPrimary]}>
                      {snap.clientName ? `${snap.clientName}` : (snap.formattedDate || snap.id)}
                    </Text>
                    {snap.clientName ? (
                      <Text style={[styles.snapshotSub, activeThemeStyles.textSecondary, { fontSize: 11, marginBottom: 2 }]}>
                        {snap.measurementId ? `ID: ${snap.measurementId} | ` : ''}{snap.formattedDate || snap.id}
                      </Text>
                    ) : null}
                    <Text style={[styles.snapshotSub, activeThemeStyles.textSecondary]}>
                      Granite: {snapSlabs.length} slabs ({snapSlabsArea.toFixed(1)} sqft) | Tiles: {snapRoomsCount} rooms
                    </Text>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={isDark ? '#A0AEC0' : '#718096'}
                  />
                </TouchableOpacity>

                {isExpanded && (
                  <View style={[styles.snapshotDetails, { borderTopWidth: 1, borderColor: isDark ? '#2D3748' : '#E2E8F0' }]}>
                    {/* Slabs Detail */}
                    {snapSlabs.length > 0 && (
                      <View style={styles.detailSection}>
                        <Text style={styles.detailSectionTitle}>Granite Slabs:</Text>
                        {snapSlabs.map((s, idx) => (
                          <View key={idx} style={styles.detailRow}>
                            <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                              {idx + 1}. {s.name} ({s.lengthInches}" × {s.widthInches}")
                            </Text>
                            <Text style={styles.detailTextRight}>{s.areaSqFt.toFixed(2)} sqft</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Tiles Detail */}
                    {snap.tiles_state && (
                      <View style={[styles.detailSection, { marginTop: 12 }]}>
                        <Text style={styles.detailSectionTitle}>Tiles Calculator:</Text>
                        {snapRoomsCount > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Flooring: {snapRoomsCount} rooms
                          </Text>
                        )}
                        {snap.tiles_state.bathrooms && snap.tiles_state.bathrooms.length > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Bathrooms: {snap.tiles_state.bathrooms.length} sets configured
                          </Text>
                        )}
                        {snap.tiles_state.kitchens && snap.tiles_state.kitchens.length > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Kitchens: {snap.tiles_state.kitchens.length} sets configured
                          </Text>
                        )}
                        {snap.tiles_state.staircases && snap.tiles_state.staircases.length > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Staircases: {snap.tiles_state.staircases.length} sets configured
                          </Text>
                        )}
                        {snap.tiles_state.claddings && snap.tiles_state.claddings.length > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Claddings: {snap.tiles_state.claddings.length} sets configured
                          </Text>
                        )}
                        {snap.tiles_state.parkings && snap.tiles_state.parkings.length > 0 && (
                          <Text style={[styles.detailText, activeThemeStyles.textPrimary]}>
                            • Parking Areas: {snap.tiles_state.parkings.length} sets configured
                          </Text>
                        )}
                      </View>
                    )}

                    {/* Actions Row */}
                    <View style={styles.snapshotActions}>
                      <TouchableOpacity
                        style={[styles.deleteRecordBtn, { marginRight: 12 }]}
                        onPress={() => handleDeleteRecord(snap.id)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#FF5B80" style={{ marginRight: 6 }} />
                        <Text style={styles.deleteRecordBtnText}>Delete Record</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.restoreBtn} onPress={() => handleRestore(snap)}>
                        <Ionicons name="create-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                        <Text style={styles.restoreBtnText}>Edit Measurement</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        )}
        <Text style={{ textAlign: 'center', color: isDark ? '#A0AEC0' : '#718096', fontSize: 11, paddingVertical: 20 }}>
          {APP_VERSION}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(211, 47, 47, 0.1)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(211, 47, 47, 0.25)',
  },
  profileChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D32F2F',
  },
  clearButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 91, 128, 0.1)',
  },
  scrollContainer: { padding: 24, paddingBottom: 40 },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: 'bold' },
  saveSnapshotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(211, 47, 47, 0.1)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveSnapshotBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D32F2F',
    marginLeft: 4,
  },
  cardSubtitle: { fontSize: 12, lineHeight: 18, marginBottom: 16 },
  measurementsSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 6,
  },
  summaryItem: { flex: 1, paddingHorizontal: 8 },
  summaryLabel: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', marginBottom: 4 },
  summaryVal: { fontSize: 15, fontWeight: 'bold' },
  summarySubVal: { fontSize: 11, color: '#718096', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 16 },
  emptyContainer: {
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: 'bold', marginBottom: 6 },
  emptySubtitle: { fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: 8 },

  // Snapshots
  snapshotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  snapshotDate: { fontSize: 15, fontWeight: 'bold', marginBottom: 2 },
  snapshotSub: { fontSize: 12 },
  snapshotDetails: { marginTop: 12, paddingTop: 12 },
  detailSection: {},
  detailSectionTitle: { fontSize: 12, fontWeight: 'bold', color: '#D32F2F', marginBottom: 6 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  detailText: { fontSize: 12 },
  detailTextRight: { fontSize: 12, fontWeight: 'bold', color: '#718096' },
  snapshotActions: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  restoreBtn: {
    backgroundColor: '#D32F2F',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  restoreBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  deleteRecordBtn: {
    backgroundColor: 'rgba(255, 91, 128, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 91, 128, 0.25)',
  },
  deleteRecordBtnText: { color: '#FF5B80', fontSize: 13, fontWeight: 'bold' },
  adminSelector: {
    marginBottom: 20,
  },
  adminSelectorLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  adminChipsContainer: {
    gap: 8,
    paddingVertical: 4,
  },
  adminChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  adminChipActive: {
    backgroundColor: '#D32F2F',
    borderColor: '#D32F2F',
  },
  adminChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A0AEC0',
  },
  adminChipTextActive: {
    color: '#FFFFFF',
  },
});

const lightStyles = StyleSheet.create({
  safeArea: { backgroundColor: '#F7FAFC' },
  borderBottom: { borderBottomWidth: 1, borderColor: '#E2E8F0' },
  textPrimary: { color: '#1A202C' },
  textSecondary: { color: '#718096' },
  card: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
});

const darkStyles = StyleSheet.create({
  safeArea: { backgroundColor: '#0B0F19' },
  borderBottom: { borderBottomWidth: 1, borderColor: '#1E293B' },
  textPrimary: { color: '#FFFFFF' },
  textSecondary: { color: '#A0AEC0' },
  card: { backgroundColor: '#161F30', borderColor: '#1E293B' },
});
