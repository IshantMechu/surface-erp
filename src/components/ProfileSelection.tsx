import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { getAllProfiles, createProfile, type Profile } from '../lib/cloudSync';
import { APP_VERSION } from '../constants/version';

const AVATAR_COLORS = [
  '#D32F2F', '#1565C0', '#2E7D32', '#6A1B9A',
  '#E65100', '#00695C', '#AD1457', '#F57F17',
  '#4527A0', '#00838F',
];

const DEFAULT_PROFILES = [
  'Admin User',
  'Alex Morgan',
  'Jordan Lee',
  'Sam Rivera',
  'Casey Kim',
  'Taylor Brooks',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface ProfileSelectionProps {
  onSelect: (id: string, name: string) => void;
}

export default function ProfileSelection({ onSelect }: ProfileSelectionProps) {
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
      const timeoutPromise = new Promise<Profile[]>((resolve) =>
        setTimeout(() => resolve(DEFAULT_PROFILES.map((n) => ({ id: n.toLowerCase().replace(/\s+/g, '_'), name: n }))), 4000)
      );
      const fetched = await Promise.race([getAllProfiles(), timeoutPromise]);
      setProfiles(fetched);
    } catch (e) {
      setProfiles(DEFAULT_PROFILES.map((n) => ({ id: n.toLowerCase().replace(/\s+/g, '_'), name: n })));
    }
    setLoading(false);
  };

  const handleSelect = async (profile: Profile) => {
    setSelecting(profile.id);
    try {
      await AsyncStorage.setItem('@active_profile_id', profile.id);
      await AsyncStorage.setItem('@active_profile_name', profile.name);
      onSelect(profile.id, profile.name);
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
          Your data is saved automatically and synced to the cloud 🔒{"\n"}
          {APP_VERSION}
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
  header: { paddingTop: 24, paddingBottom: 24 },
  logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 14 },
  logoMark: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: '#D32F2F',
    justifyContent: 'center', alignItems: 'center',
  },
  logoLetter: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  appName: { fontSize: 16, fontWeight: 'bold' },
  appSub: { fontSize: 12, fontWeight: '600', marginTop: -2 },
  welcomeTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  welcomeSub: { fontSize: 13, lineHeight: 19 },
  loadingContainer: { alignItems: 'center', paddingVertical: 40, gap: 14 },
  loadingText: { fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  profileCard: {
    width: '47%',
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
  },
  profileCardActive: {
    borderColor: '#D32F2F',
  },
  newProfileCard: { borderStyle: 'dashed' },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 10,
  },
  avatarLetter: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  profileName: { fontSize: 14, fontWeight: 'bold', textAlign: 'center' },
  footer: { textAlign: 'center', marginTop: 32, fontSize: 11, lineHeight: 16 },

  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%', borderRadius: 24,
    padding: 24,
  },
  modalTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 16 },
  modalInput: {
    borderWidth: 1.5, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, marginBottom: 16,
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  modalBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelBtn: { borderWidth: 1.5 },
  cancelBtnText: { fontSize: 14, fontWeight: '600' },
  createBtn: { backgroundColor: '#D32F2F' },
  createBtnText: { fontSize: 14, fontWeight: 'bold', color: '#FFFFFF' },
  disabledBtn: { backgroundColor: '#718096', opacity: 0.5 },
  modalLabelText: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  errorText: { color: '#FF5B80', fontSize: 13, fontWeight: '600', textAlign: 'center', marginBottom: 12 },
});
