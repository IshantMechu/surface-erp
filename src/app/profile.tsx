import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  StatusBar,
  useColorScheme,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getAllProfiles, createProfile, type Profile } from '../lib/cloudSync';

const AVATAR_COLORS = [
  '#D32F2F', '#1565C0', '#2E7D32', '#6A1B9A',
  '#E65100', '#00695C', '#AD1457', '#F57F17',
  '#4527A0', '#00838F',
];const DEFAULT_PROFILES = ['Admin User', 'Alex Morgan', 'Jordan Lee', 'Sam Rivera', 'Casey Kim', 'Taylor Brooks'];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    setLoading(true);
    try {
      // Race against a 5-second timeout so we never hang on a blank screen
      const timeoutPromise = new Promise<Profile[]>((resolve) =>
        setTimeout(() => resolve(DEFAULT_PROFILES.map((n) => ({ id: n.toLowerCase(), name: n }))), 5000)
      );
      const fetched = await Promise.race([getAllProfiles(), timeoutPromise]);
      setProfiles(fetched);
    } catch (e) {
      // Fallback to defaults if cloud is unavailable
      setProfiles(DEFAULT_PROFILES.map((n) => ({ id: n.toLowerCase(), name: n })));
    }
    setLoading(false);
  };

  const handleSelect = async (profile: Profile) => {
    await proceedWithSelect(profile);
  };

  const proceedWithSelect = async (profile: Profile) => {
    setSelecting(profile.id);
    try {
      await AsyncStorage.setItem('@active_profile_id', profile.id);
      await AsyncStorage.setItem('@active_profile_name', profile.name);
      // Small delay so the press animation feels good
      setTimeout(() => {
        router.replace('/');
      }, 200);
    } catch (e) {
      console.error('Failed to save profile selection', e);
      setSelecting(null);
    }
  };

  const handleCreateProfile = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const newProfile = await createProfile(newName.trim());
      setProfiles((prev) => [...prev, newProfile].sort((a, b) => a.name.localeCompare(b.name)));
      setShowNewModal(false);
      setNewName('');
      await handleSelect(newProfile);
    } catch (e) {
      console.error('Failed to create profile', e);
    } finally {
      setCreating(false);
    }
  };

  const bg = isDark ? '#0B0F19' : '#F7FAFC';
  const cardBg = isDark ? '#161F30' : '#FFFFFF';
  const textPrimary = isDark ? '#FFFFFF' : '#1A202C';
  const textSecondary = isDark ? '#A0AEC0' : '#718096';
  const border = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={bg} />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark}>
              <Text style={styles.logoLetter}>S</Text>
            </View>
            <View>
              <Text style={[styles.appName, { color: textPrimary }]}>Surface</Text>
              <Text style={[styles.appSub, { color: '#D32F2F' }]}>ERP</Text>
            </View>
          </View>
          <Text style={[styles.welcomeTitle, { color: textPrimary }]}>Who's measuring today?</Text>
          <Text style={[styles.welcomeSub, { color: textSecondary }]}>
            Select your profile to load your saved measurements and history.
          </Text>
        </View>

        {/* Profile Grid */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={[styles.loadingText, { color: textSecondary }]}>Loading profiles...</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {profiles.map((profile) => {
              const avatarColor = getAvatarColor(profile.name);
              const isSelecting = selecting === profile.id;
              return (
                <TouchableOpacity
                  key={profile.id}
                  style={[
                    styles.profileCard,
                    { backgroundColor: cardBg, borderColor: isSelecting ? '#D32F2F' : border },
                    isSelecting && styles.profileCardActive,
                  ]}
                  onPress={() => handleSelect(profile)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                    {isSelecting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.avatarLetter}>{profile.name.charAt(0).toUpperCase()}</Text>
                    )}
                  </View>
                  <Text style={[styles.profileName, { color: textPrimary }]} numberOfLines={1}>
                    {profile.name}
                  </Text>
                  {isSelecting && (
                    <Text style={styles.selectingText}>Loading...</Text>
                  )}
                </TouchableOpacity>
              );
            })}

            {/* Add New Profile Card */}
            <TouchableOpacity
              style={[styles.profileCard, styles.newProfileCard, { borderColor: border }]}
              onPress={() => setShowNewModal(true)}
              activeOpacity={0.75}
            >
              <View style={[styles.avatar, { backgroundColor: isDark ? '#1E293B' : '#F0F4F8' }]}>
                <Ionicons name="add" size={28} color="#D32F2F" />
              </View>
              <Text style={[styles.profileName, { color: '#D32F2F' }]}>New Profile</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.footer, { color: textSecondary }]}>
          Your data is saved automatically and synced to the cloud 🔒
        </Text>
      </ScrollView>

      {/* New Profile Modal */}
      <Modal visible={showNewModal} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: cardBg }]}>
            <Text style={[styles.modalTitle, { color: textPrimary }]}>Create New Profile</Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: isDark ? '#0B0F19' : '#F7FAFC',
                  color: textPrimary,
                  borderColor: border,
                },
              ]}
              placeholder="Enter your name"
              placeholderTextColor={textSecondary}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreateProfile}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn, { borderColor: border }]}
                onPress={() => {
                  setShowNewModal(false);
                  setNewName('');
                }}
              >
                <Text style={[styles.cancelBtnText, { color: textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.createBtn, !newName.trim() && styles.disabledBtn]}
                onPress={handleCreateProfile}
                disabled={!newName.trim() || creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.createBtnText}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { paddingHorizontal: 24, paddingBottom: 40 },
  header: { paddingTop: 48, paddingBottom: 36 },
  logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 32, gap: 14 },
  logoMark: {
    width: 52, height: 52, borderRadius: 16,
    backgroundColor: '#D32F2F',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#D32F2F', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 8, elevation: 6,
  },
  logoLetter: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF' },
  appName: { fontSize: 18, fontWeight: 'bold' },
  appSub: { fontSize: 13, fontWeight: '600', marginTop: -2 },
  welcomeTitle: { fontSize: 26, fontWeight: 'bold', marginBottom: 10 },
  welcomeSub: { fontSize: 14, lineHeight: 21 },
  loadingContainer: { alignItems: 'center', paddingVertical: 60, gap: 14 },
  loadingText: { fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  profileCard: {
    width: '47%',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  profileCardActive: {
    shadowColor: '#D32F2F',
    shadowOpacity: 0.25,
    elevation: 6,
  },
  newProfileCard: { borderStyle: 'dashed' },
  avatar: {
    width: 64, height: 64, borderRadius: 32,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarLetter: { fontSize: 26, fontWeight: 'bold', color: '#FFFFFF' },
  profileName: { fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
  selectingText: { fontSize: 11, color: '#D32F2F', marginTop: 4 },
  footer: { textAlign: 'center', marginTop: 36, fontSize: 12, lineHeight: 18 },

  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%', borderRadius: 24,
    padding: 28,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25, shadowRadius: 20, elevation: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20 },
  modalInput: {
    borderWidth: 1.5, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, marginBottom: 20,
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  modalBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelBtn: { borderWidth: 1.5 },
  cancelBtnText: { fontSize: 15, fontWeight: '600' },
  createBtn: { backgroundColor: '#D32F2F' },
  createBtnText: { fontSize: 15, fontWeight: 'bold', color: '#FFFFFF' },
  disabledBtn: { backgroundColor: '#718096', opacity: 0.5 },
});
