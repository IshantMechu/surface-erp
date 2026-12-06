import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  serverTimestamp,
  query,
  orderBy,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { db, IS_FIREBASE_CONFIGURED } from './firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DUMMY_PROFILE_NAMES, buildDemoHistoryByProfile } from './demoData';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Profile {
  id: string;
  name: string;
  createdAt?: any;
}

export interface GraniteSlab {
  id: string;
  name: string;
  lengthInches: number;
  widthInches: number;
  areaSqFt: number;
}

export interface TilesState {
  flooringRooms?: any[];
  skirtingEnabled?: boolean;

  // Array-based states
  bathrooms?: any[];
  kitchens?: any[];
  staircases?: any[];
  claddings?: any[];
  parkings?: any[];

  // Legacy fields for backward compatibility
  bathroomLength?: string;
  bathroomWidth?: string;
  bathroomHeight?: string;
  bathroomWastage?: boolean;
  kitchenLength?: string;
  kitchenWidth?: string;
  kitchenHeight?: string;
  stairStepsCount?: string;
  stairStepWidth?: string;
  stairTreadDepth?: string;
  stairRiserHeight?: string;
  stairRoundaboutLength?: string;
  stairRoundaboutWidth?: string;
  claddingLength?: string;
  claddingHeight?: string;
}

export interface HistorySnapshot {
  id: string; // unique record ID
  granite_slabs?: GraniteSlab[];
  tiles_state?: TilesState;
  savedAt?: any;
  formattedDate?: string;
  clientName?: string;
  measurementId?: string;
}

// ─── Default Dummy Profiles ──────────────────────────────────────────────────

const DEFAULT_PROFILES = DUMMY_PROFILE_NAMES;
const DEMO_SEEDED_KEY = '@surface_erp_demo_seeded_v1';
const LOCAL_PROFILES_KEY = '@surface_erp_profiles_v1';

function toProfileId(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '_');
}

function getDefaultProfilesList(): Profile[] {
  return DEFAULT_PROFILES.map((name) => ({
    id: toProfileId(name),
    name,
  })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function ensureLocalDemoDataSeeded(): Promise<void> {
  try {
    const alreadySeeded = await AsyncStorage.getItem(DEMO_SEEDED_KEY);
    if (alreadySeeded === 'true') return;

    const demoHistory = buildDemoHistoryByProfile();
    for (const [profileId, snapshots] of Object.entries(demoHistory)) {
      const localKey = `@history_snapshots_${profileId}`;
      const existing = await AsyncStorage.getItem(localKey);
      if (!existing) {
        await AsyncStorage.setItem(localKey, JSON.stringify(snapshots));
      }
    }

    const existingProfiles = await AsyncStorage.getItem(LOCAL_PROFILES_KEY);
    if (!existingProfiles) {
      await AsyncStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(getDefaultProfilesList()));
    }

    await AsyncStorage.setItem(DEMO_SEEDED_KEY, 'true');
  } catch (e) {
    console.error('Failed to seed local demo data:', e);
  }
}

// ─── Profile Management ───────────────────────────────────────────────────────

export async function getAllProfiles(): Promise<Profile[]> {
  await ensureLocalDemoDataSeeded();

  if (!IS_FIREBASE_CONFIGURED) {
    try {
      const saved = await AsyncStorage.getItem(LOCAL_PROFILES_KEY);
      if (saved) {
        return (JSON.parse(saved) as Profile[]).sort((a, b) => a.name.localeCompare(b.name));
      }
    } catch (e) {
      console.error('Failed to read local profiles:', e);
    }
    return getDefaultProfilesList();
  }

  try {
    const snapshot = await getDocs(collection(db, 'profiles'));
    const profiles: Profile[] = [];
    snapshot.forEach((docSnap) => {
      profiles.push({ id: docSnap.id, ...(docSnap.data() as Omit<Profile, 'id'>) });
    });

    // If no profiles exist in Firestore, seed defaults + dummy history
    if (profiles.length === 0) {
      await seedDefaultProfilesAndDemoData();
      return getDefaultProfilesList();
    }

    // Ensure all current DEFAULT_PROFILES exist in the loaded profiles list
    for (const name of DEFAULT_PROFILES) {
      const profileId = toProfileId(name);
      if (!profiles.some((p) => p.id === profileId)) {
        try {
          await createProfile(name);
          profiles.push({ id: profileId, name });
        } catch (e) {
          console.error(`Failed to dynamically seed profile ${name}:`, e);
        }
      }
    }

    return profiles.sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) {
    console.error('Failed to load profiles:', e);
    return getDefaultProfilesList();
  }
}

async function seedDefaultProfilesAndDemoData() {
  const demoHistory = buildDemoHistoryByProfile();

  for (const name of DEFAULT_PROFILES) {
    const profileId = toProfileId(name);
    await setDoc(doc(db, 'profiles', profileId), {
      name,
      createdAt: serverTimestamp(),
      granite_slabs: [],
      tiles_state: {},
    });

    const snapshots = demoHistory[profileId] || [];
    for (const snap of snapshots) {
      await setDoc(doc(db, 'profiles', profileId, 'history', snap.id), {
        granite_slabs: snap.granite_slabs || [],
        tiles_state: snap.tiles_state || {},
        savedAt: new Date(snap.savedAt),
        formattedDate: snap.formattedDate || '',
        clientName: snap.clientName || '',
        measurementId: snap.measurementId || '',
      });
    }
  }
}

export async function createProfile(name: string): Promise<Profile> {
  const trimmed = name.trim();
  const profileId = toProfileId(trimmed);
  const profileObj: Profile = { id: profileId, name: trimmed };

  // Save locally
  try {
    const saved = await AsyncStorage.getItem(LOCAL_PROFILES_KEY);
    const list: Profile[] = saved ? JSON.parse(saved) : getDefaultProfilesList();
    if (!list.some((p) => p.id === profileId)) {
      list.push(profileObj);
      await AsyncStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(list));
    }
  } catch (e) {
    console.error('Failed to cache new profile locally:', e);
  }

  if (IS_FIREBASE_CONFIGURED) {
    try {
      await setDoc(doc(db, 'profiles', profileId), {
        name: trimmed,
        createdAt: serverTimestamp(),
        granite_slabs: [],
        tiles_state: {},
      });
    } catch (e) {
      console.error('Failed to save profile to Firestore:', e);
    }
  }

  return profileObj;
}

// ─── Granite Slabs Sync ───────────────────────────────────────────────────────

export async function saveGraniteSlabs(profileId: string, slabs: GraniteSlab[]): Promise<void> {
  if (!IS_FIREBASE_CONFIGURED) return;
  try {
    await setDoc(
      doc(db, 'profiles', profileId),
      { granite_slabs: slabs },
      { merge: true }
    );
  } catch (e) {
    console.error('Failed to save granite slabs to cloud:', e);
  }
}

export async function loadGraniteSlabs(profileId: string): Promise<GraniteSlab[]> {
  if (!IS_FIREBASE_CONFIGURED) return [];
  try {
    const docSnap = await getDoc(doc(db, 'profiles', profileId));
    if (docSnap.exists()) {
      return (docSnap.data().granite_slabs as GraniteSlab[]) || [];
    }
  } catch (e) {
    console.error('Failed to load granite slabs from cloud:', e);
  }
  return [];
}

// ─── Tiles State Sync ─────────────────────────────────────────────────────────

export async function saveTilesState(profileId: string, state: TilesState): Promise<void> {
  if (!IS_FIREBASE_CONFIGURED) return;
  try {
    await setDoc(
      doc(db, 'profiles', profileId),
      { tiles_state: state },
      { merge: true }
    );
  } catch (e) {
    console.error('Failed to save tiles state to cloud:', e);
  }
}

export async function loadTilesState(profileId: string): Promise<TilesState | null> {
  if (!IS_FIREBASE_CONFIGURED) return null;
  try {
    const docSnap = await getDoc(doc(db, 'profiles', profileId));
    if (docSnap.exists()) {
      return (docSnap.data().tiles_state as TilesState) || null;
    }
  } catch (e) {
    console.error('Failed to load tiles state from cloud:', e);
  }
  return null;
}

// ─── History Archiving (Permanent — No Expiration) ───────────────────────────

export async function saveHistorySnapshot(
  profileId: string,
  slabs: GraniteSlab[],
  tilesState: TilesState,
  clientName?: string,
  measurementId?: string,
  existingRecordId?: string
): Promise<void> {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    let hours = now.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const formattedDate = `${year}-${month}-${day} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;

    const recordId = existingRecordId || `record_${Date.now()}`;
    const newSnapshot = {
      granite_slabs: slabs,
      tiles_state: tilesState,
      savedAt: now.toISOString(),
      formattedDate: formattedDate,
      clientName: clientName || '',
      measurementId: measurementId || '',
    };

    // 1. Try to save to Firestore (when configured)
    if (IS_FIREBASE_CONFIGURED) {
      try {
        await setDoc(doc(db, 'profiles', profileId, 'history', recordId), {
          ...newSnapshot,
          savedAt: now,
        });
      } catch (fsErr) {
        console.error('Failed to save snapshot to Firestore:', fsErr);
      }
    }

    // 2. Save locally to AsyncStorage permanently
    try {
      const localKey = `@history_snapshots_${profileId}`;
      const savedLocal = await AsyncStorage.getItem(localKey);
      let localSnapshots: any[] = savedLocal ? JSON.parse(savedLocal) : [];

      localSnapshots = localSnapshots.filter((s) => s.id !== recordId);
      localSnapshots.unshift({
        id: recordId,
        ...newSnapshot,
      });

      await AsyncStorage.setItem(localKey, JSON.stringify(localSnapshots));
    } catch (asErr) {
      console.error('Failed to cache snapshot locally in AsyncStorage:', asErr);
    }
  } catch (e) {
    console.error('Failed to save history snapshot:', e);
  }
}

export function getSnapshotTimestamp(snap: any): number {
  if (snap.savedAt) {
    if (typeof snap.savedAt.toMillis === 'function') {
      return snap.savedAt.toMillis();
    }
    if (snap.savedAt.seconds) {
      return snap.savedAt.seconds * 1000;
    }
    if (snap.savedAt instanceof Date) {
      return snap.savedAt.getTime();
    }
    if (typeof snap.savedAt.getTime === 'function') {
      return snap.savedAt.getTime();
    }
    const parsed = Date.parse(snap.savedAt);
    if (!isNaN(parsed)) {
      return parsed;
    }
  }
  const match = snap.id?.match?.(/record_(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  return Date.now();
}

export function isSnapshotExpired(_snap: any): boolean {
  // Records are retained permanently in Surface ERP.
  return false;
}

export async function loadHistorySnapshots(profileId: string): Promise<HistorySnapshot[]> {
  await ensureLocalDemoDataSeeded();

  if (IS_FIREBASE_CONFIGURED) {
    try {
      const q = query(
        collection(db, 'profiles', profileId, 'history'),
        orderBy('savedAt', 'desc')
      );
      const snapshot = await getDocs(q);
      const history: HistorySnapshot[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        history.push({ id: docSnap.id, ...(data as Omit<HistorySnapshot, 'id'>) });
      });

      if (history.length > 0) {
        return history;
      }
    } catch (e) {
      console.error('Failed to load history snapshots from Firestore:', e);
    }
  }

  // Fallback to local AsyncStorage (includes seeded demo records)
  try {
    const localKey = `@history_snapshots_${profileId}`;
    const savedLocal = await AsyncStorage.getItem(localKey);
    if (savedLocal) {
      const parsed: HistorySnapshot[] = JSON.parse(savedLocal);
      return parsed.sort((a, b) => getSnapshotTimestamp(b) - getSnapshotTimestamp(a));
    }
  } catch (e) {
    console.error('Failed to load local history snapshots:', e);
  }
  return [];
}

export function subscribeToHistorySnapshots(
  profileId: string,
  onUpdate: (history: HistorySnapshot[]) => void
) {
  if (!IS_FIREBASE_CONFIGURED) {
    loadHistorySnapshots(profileId).then(onUpdate).catch(console.error);
    return () => {};
  }

  const q = query(
    collection(db, 'profiles', profileId, 'history'),
    orderBy('savedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const history: HistorySnapshot[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        history.push({ id: docSnap.id, ...(data as Omit<HistorySnapshot, 'id'>) });
      });
      onUpdate(history);
    },
    (error) => {
      console.error('Failed to subscribe to history snapshots:', error);
    }
  );
}

export async function deleteHistorySnapshot(profileId: string, snapshotId: string): Promise<void> {
  try {
    if (IS_FIREBASE_CONFIGURED) {
      try {
        await deleteDoc(doc(db, 'profiles', profileId, 'history', snapshotId));
      } catch (fsErr) {
        console.error('Failed to delete snapshot from Firestore:', fsErr);
      }
    }

    try {
      const localKey = `@history_snapshots_${profileId}`;
      const savedLocal = await AsyncStorage.getItem(localKey);
      if (savedLocal) {
        let localSnapshots: any[] = JSON.parse(savedLocal);
        localSnapshots = localSnapshots.filter((s) => s.id !== snapshotId);
        await AsyncStorage.setItem(localKey, JSON.stringify(localSnapshots));
      }
    } catch (asErr) {
      console.error('Failed to delete snapshot from AsyncStorage cache:', asErr);
    }
  } catch (e) {
    console.error('Failed to delete history snapshot:', e);
  }
}
