import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  useColorScheme,
  SafeAreaView,
  StatusBar,
  Platform,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { LOGO_BASE64 } from '../constants/logo';
import { saveTilesState, loadTilesState, saveHistorySnapshot } from '../lib/cloudSync';
import ProfileSelection from '../components/ProfileSelection';
import { ActivityIndicator } from 'react-native';
import { APP_VERSION } from '../constants/version';

interface FlooringRoom {
  id: string;
  name: string;
  lengthFeet: number;
  widthFeet: number;
}

interface BathroomItem {
  id: string;
  name: string;
  lengthFeet: number;
  widthFeet: number;
  heightFeet: number;
  wastage: boolean;
}

interface KitchenItem {
  id: string;
  name: string;
  lengthFeet: number;
  widthFeet: number;
  heightFeet: number;
}

interface StaircaseItem {
  id: string;
  name: string;
  stepsCount: number;
  stepWidth: number;
  treadDepth: number;
  riserHeight: number;
  roundaboutLength: number;
  roundaboutWidth: number;
  riserTiles: boolean;
  roundabouts?: { id: string; length: number; width: number }[];
}

interface CladdingItem {
  id: string;
  name: string;
  lengthFeet: number;
  heightFeet: number;
}

interface ParkingItem {
  id: string;
  name: string;
  lengthFeet: number;
  widthFeet: number;
  wastage: boolean;
}

type TabType = 'flooring' | 'bathroom' | 'kitchen' | 'staircase' | 'cladding' | 'parking';

const Field = ({
  label,
  value,
  setValue,
  placeholder,
  suffix = 'ft',
  themeStyles,
  style,
}: {
  label: string;
  value: string;
  setValue: (v: string) => void;
  placeholder: string;
  suffix?: string;
  themeStyles: any;
  style?: any;
}) => (
  <View style={[styles.fieldContainer, style]}>
    <Text style={[styles.fieldLabel, themeStyles.textSecondary]}>{label}</Text>
    <View style={styles.inputWithSuffix}>
      <TextInput
        style={[styles.textInput, themeStyles.inputBackground, { flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0 }]}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor="#718096"
        value={value}
        onChangeText={setValue}
      />
      <View style={[styles.suffixBox, themeStyles.suffixBox]}>
        <Text style={[styles.suffixText, themeStyles.textSecondary]}>{suffix}</Text>
      </View>
    </View>
  </View>
);

export default function TilesScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const navigation = useNavigation();

  const [activeTab, setActiveTab] = useState<TabType>('flooring');

  // Profile and sync state
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced'>('idle');
  const [initializing, setInitializing] = useState(true);

  // Edit history state
  const [activeHistoryRecordId, setActiveHistoryRecordId] = useState<string | null>(null);

  // Flooring State
  const [flooringRooms, setFlooringRooms] = useState<FlooringRoom[]>([]);
  const [skirtingEnabled, setSkirtingEnabled] = useState(false);
  const [floorNameInput, setFloorNameInput] = useState('');
  const [floorLengthInput, setFloorLengthInput] = useState('');
  const [floorWidthInput, setFloorWidthInput] = useState('');

  // Bathroom State
  const [bathrooms, setBathrooms] = useState<BathroomItem[]>([]);
  const [bathNameInput, setBathNameInput] = useState('');
  const [bathLengthInput, setBathLengthInput] = useState('');
  const [bathWidthInput, setBathWidthInput] = useState('');
  const [bathHeightInput, setBathHeightInput] = useState('');
  const [bathWastageInput, setBathWastageInput] = useState(false);

  // Kitchen State
  const [kitchens, setKitchens] = useState<KitchenItem[]>([]);
  const [kitchenNameInput, setKitchenNameInput] = useState('');
  const [kitchenLengthInput, setKitchenLengthInput] = useState('');
  const [kitchenWidthInput, setKitchenWidthInput] = useState('');
  const [kitchenHeightInput, setKitchenHeightInput] = useState('');

  // Staircase State
  const [staircases, setStaircases] = useState<StaircaseItem[]>([]);
  const [stairNameInput, setStairNameInput] = useState('');
  const [stairStepsCountInput, setStairStepsCountInput] = useState('');
  const [stairStepWidthInput, setStairStepWidthInput] = useState('');
  const [stairTreadDepthInput, setStairTreadDepthInput] = useState('');
  const [stairRiserHeightInput, setStairRiserHeightInput] = useState('');
  const [stairRoundaboutLengthInput, setStairRoundaboutLengthInput] = useState('');
  const [stairRoundaboutWidthInput, setStairRoundaboutWidthInput] = useState('');
  const [stairRiserTilesInput, setStairRiserTilesInput] = useState(false);
  const [tempRoundabouts, setTempRoundabouts] = useState<{ id: string; length: number; width: number }[]>([]);

  // Cladding State
  const [claddings, setCladdings] = useState<CladdingItem[]>([]);
  const [claddingNameInput, setCladdingNameInput] = useState('');
  const [claddingLengthInput, setCladdingLengthInput] = useState('');
  const [claddingHeightInput, setCladdingHeightInput] = useState('');

  // Parking State
  const [parkings, setParkings] = useState<ParkingItem[]>([]);
  const [parkingNameInput, setParkingNameInput] = useState('');
  const [parkingLengthInput, setParkingLengthInput] = useState('');
  const [parkingWidthInput, setParkingWidthInput] = useState('');
  const [parkingWastageInput, setParkingWastageInput] = useState(false);

  const showAlert = (title: string, message: string, buttons?: { text: string; style?: 'default' | 'destructive' | 'cancel'; onPress?: () => void }[]) => {
    if (Platform.OS === 'web') {
      if (buttons && buttons.length > 0) {
        const confirmButton = buttons.find(b => b.style === 'destructive' || b.text === 'Clear All' || b.text === 'Reset' || b.text === 'Delete') || buttons[buttons.length - 1];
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

  // Reload tile calculations and profile when tab becomes active/focused
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      initProfile();
    });
    return unsubscribe;
  }, [navigation]);

  // Load state on startup
  useEffect(() => {
    initProfile();
  }, []);

  const initProfile = async () => {
    try {
      const pId = await AsyncStorage.getItem('@active_profile_id');
      const pName = await AsyncStorage.getItem('@active_profile_name');
      if (pId) {
        setProfileId(pId);
        setProfileName(pName || pId);
        const savedRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`);
        if (savedRecordId) {
          setActiveHistoryRecordId(savedRecordId);
        } else {
          setActiveHistoryRecordId(null);
        }
        await loadState(pId);
      }
    } catch (e) {
      console.error('Failed to init profile in tiles', e);
    } finally {
      setInitializing(false);
    }
  };

  const loadState = async (pId: string) => {
    try {
      // Local first
      const local = await AsyncStorage.getItem(`@tiles_state_${pId}`);
      if (local) {
        applyState(JSON.parse(local));
      }
      // Cloud next
      const cloud = await loadTilesState(pId);
      if (cloud) {
        applyState(cloud);
        await AsyncStorage.setItem(`@tiles_state_${pId}`, JSON.stringify(cloud));
      }
    } catch (e) {
      console.error('Failed to load tile state', e);
    }
  };

  const applyState = (parsed: any) => {
    if (parsed.flooringRooms) setFlooringRooms(parsed.flooringRooms);
    if (parsed.skirtingEnabled !== undefined) setSkirtingEnabled(parsed.skirtingEnabled);
    
    // Bathroom migration
    if (parsed.bathrooms) {
      setBathrooms(parsed.bathrooms);
    } else if (parsed.bathroomLength || parsed.bathroomWidth || parsed.bathroomHeight) {
      const l = parseFloat(parsed.bathroomLength || '0');
      const w = parseFloat(parsed.bathroomWidth || '0');
      const h = parseFloat(parsed.bathroomHeight || '0');
      if (l > 0 || w > 0 || h > 0) {
        setBathrooms([{
          id: `bath_migrated_${Date.now()}`,
          name: 'Bathroom 1',
          lengthFeet: l,
          widthFeet: w,
          heightFeet: h,
          wastage: parsed.bathroomWastage || false
        }]);
      } else {
        setBathrooms([]);
      }
    } else {
      setBathrooms([]);
    }

    // Kitchen migration
    if (parsed.kitchens) {
      setKitchens(parsed.kitchens);
    } else if (parsed.kitchenLength || parsed.kitchenWidth || parsed.kitchenHeight) {
      const l = parseFloat(parsed.kitchenLength || '0');
      const w = parseFloat(parsed.kitchenWidth || '0');
      const h = parseFloat(parsed.kitchenHeight || '0');
      if (l > 0 || w > 0 || h > 0) {
        setKitchens([{
          id: `kitchen_migrated_${Date.now()}`,
          name: 'Kitchen 1',
          lengthFeet: l,
          widthFeet: w,
          heightFeet: h
        }]);
      } else {
        setKitchens([]);
      }
    } else {
      setKitchens([]);
    }

    // Staircase migration
    if (parsed.staircases) {
      setStaircases(parsed.staircases);
    } else if (parsed.stairStepsCount || parsed.stairStepWidth) {
      const count = parseInt(parsed.stairStepsCount || '0');
      const width = parseFloat(parsed.stairStepWidth || '0');
      const depth = parseFloat(parsed.stairTreadDepth || '0');
      const riser = parseFloat(parsed.stairRiserHeight || '0');
      const rl = parseFloat(parsed.stairRoundaboutLength || '0');
      const rw = parseFloat(parsed.stairRoundaboutWidth || '0');
      if (count > 0 || width > 0 || rl > 0 || rw > 0) {
        setStaircases([{
          id: `stair_migrated_${Date.now()}`,
          name: 'Staircase 1',
          stepsCount: count,
          stepWidth: width,
          treadDepth: depth,
          riserHeight: riser,
          roundaboutLength: rl,
          roundaboutWidth: rw,
          riserTiles: parsed.stairRiserTiles || false
        }]);
      } else {
        setStaircases([]);
      }
    } else {
      setStaircases([]);
    }

    // Cladding migration
    if (parsed.claddings) {
      setCladdings(parsed.claddings);
    } else if (parsed.claddingLength || parsed.claddingHeight) {
      const l = parseFloat(parsed.claddingLength || '0');
      const h = parseFloat(parsed.claddingHeight || '0');
      if (l > 0 || h > 0) {
        setCladdings([{
          id: `cladding_migrated_${Date.now()}`,
          name: 'Cladding 1',
          lengthFeet: l,
          heightFeet: h
        }]);
      } else {
        setCladdings([]);
      }
    } else {
      setCladdings([]);
    }

    // Parking state
    if (parsed.parkings) {
      setParkings(parsed.parkings);
    } else {
      setParkings([]);
    }
  };

  const saveState = async (updates: Record<string, any>) => {
    try {
      const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
      const saved = await AsyncStorage.getItem(`@tiles_state_${pId}`);
      const current = saved ? JSON.parse(saved) : {};
      const merged = {
        ...current,
        flooringRooms,
        skirtingEnabled,
        bathrooms,
        kitchens,
        staircases,
        claddings,
        parkings,
        ...updates,
      };
      await AsyncStorage.setItem(`@tiles_state_${pId}`, JSON.stringify(merged));
      // Sync to cloud in background
      setSyncStatus('syncing');
      await saveTilesState(pId, merged);
      setSyncStatus('synced');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (e) {
      console.error('Failed to save tile state', e);
      setSyncStatus('idle');
    }
  };

  const handleAddFlooringRoom = () => {
    const l = parseFloat(floorLengthInput);
    const w = parseFloat(floorWidthInput);
    const name = floorNameInput.trim() || `Room ${flooringRooms.length + 1}`;

    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0) {
      showAlert('Invalid Input', 'Please enter valid feet dimensions for length and width.');
      return;
    }

    const newRoom: FlooringRoom = {
      id: `floor_${Date.now()}`,
      name,
      lengthFeet: l,
      widthFeet: w,
    };

    const updated = [...flooringRooms, newRoom];
    setFlooringRooms(updated);
    saveState({ flooringRooms: updated });

    // Clear inputs
    setFloorNameInput('');
    setFloorLengthInput('');
    setFloorWidthInput('');
  };

  const handleDeleteFlooringRoom = (id: string) => {
    showAlert('Delete Room', 'Are you sure you want to delete this room?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          // Auto-save active state to history snapshot first to preserve the record
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedRooms = flooringRooms.filter((r) => r.id !== id);
            
            const mergedTiles = {
              flooringRooms: updatedRooms,
              skirtingEnabled,
              bathrooms,
              kitchens,
              staircases,
              claddings,
              parkings,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }

          const updated = flooringRooms.filter((r) => r.id !== id);
          setFlooringRooms(updated);
          saveState({ flooringRooms: updated });
        },
      },
    ]);
  };

  // Calculations for Active State
  const getFlooringArea = () => {
    return flooringRooms.reduce((sum, r) => {
      let l = r.lengthFeet;
      let w = r.widthFeet;
      if (skirtingEnabled) {
        l += 8 / 12; // Add 8 inches
        w += 8 / 12;
      }
      return sum + l * w;
    }, 0);
  };

  const getBathroomTotals = () => {
    return bathrooms.reduce((totals, b) => {
      const floorArea = b.lengthFeet * b.widthFeet;
      let wallArea = 2 * (b.lengthFeet + b.widthFeet) * b.heightFeet;
      if (b.wastage) {
        wallArea = wallArea * 1.1; // +10% wall wastage
      }
      return {
        floorArea: totals.floorArea + floorArea,
        wallArea: totals.wallArea + wallArea,
        totalArea: totals.totalArea + (floorArea + wallArea),
      };
    }, { floorArea: 0, wallArea: 0, totalArea: 0 });
  };

  const getKitchenTotals = () => {
    return kitchens.reduce((totals, k) => {
      const wallArea = 2 * (k.lengthFeet + k.widthFeet) * k.heightFeet;
      return {
        wallArea: totals.wallArea + wallArea,
      };
    }, { wallArea: 0 });
  };

  const getSingleStaircaseTotals = (s: StaircaseItem) => {
    const count = s.stepsCount;
    const width = s.stepWidth;
    const depth = s.treadDepth;
    const riser = s.riserHeight;
    const rL = s.roundaboutLength;
    const rW = s.roundaboutWidth;

    const stepTreadSqFt = (depth / 12) * width;
    const stepRiserSqFt = (riser / 12) * width;
    
    const stepperArea = stepTreadSqFt * count;
    const riserArea = stepRiserSqFt * count;
    const stepsArea = stepperArea + riserArea;

    // Fetch all roundabouts (fall back to single rL/rW if roundabouts is undefined)
    const listRoundabouts = s.roundabouts || [];
    let rlist = [...listRoundabouts];
    if (rlist.length === 0 && rL > 0 && rW > 0) {
      rlist.push({ id: 'legacy_roundabout', length: rL, width: rW });
    }

    let roundaboutArea = 0;
    let roundaboutBorderArea = 0;
    const borderRoundaboutW = 4 / 12; // 4 inches border

    rlist.forEach((r) => {
      roundaboutArea += r.length * r.width;
      const roundaboutBorderLength = r.length + 2 * r.width;
      roundaboutBorderArea += roundaboutBorderLength * borderRoundaboutW;
    });

    const stairsBorderW = 4 / 12; // 4 inches border
    const stairsBorderLength = ((depth + riser) / 12) * count;
    const stairsBorderArea = stairsBorderLength * stairsBorderW;

    // Calculations for riser tiles (4x2 tiles)
    const risersPerTile = riser > 0 ? Math.floor(24 / riser) : 0;
    const tilesPerStepWidth = Math.ceil(width / 4);
    const tilesNeeded = (s.riserTiles && risersPerTile > 0) ? (Math.ceil(count / risersPerTile) * tilesPerStepWidth) : 0;
    const boxesNeeded = Math.ceil(tilesNeeded / 2);

    // Granite Area: Exclude riser area if it is made of tiles.
    const graniteArea = s.riserTiles 
      ? (stepperArea + roundaboutArea + stairsBorderArea + roundaboutBorderArea) 
      : (stepsArea + roundaboutArea + stairsBorderArea + roundaboutBorderArea);

    const totalArea = stepsArea + roundaboutArea + stairsBorderArea + roundaboutBorderArea;

    return {
      stepperArea,
      riserArea,
      stepsArea,
      roundaboutArea,
      stairsBorderArea,
      roundaboutBorderArea,
      graniteArea,
      tilesNeeded,
      boxesNeeded,
      totalArea,
    };
  };

  const getStaircaseTotals = () => {
    return staircases.reduce((totals, s) => {
      const single = getSingleStaircaseTotals(s);
      return {
        stepperArea: totals.stepperArea + single.stepperArea,
        riserArea: totals.riserArea + single.riserArea,
        stepsArea: totals.stepsArea + single.stepsArea,
        roundaboutArea: totals.roundaboutArea + single.roundaboutArea,
        stairsBorderArea: totals.stairsBorderArea + single.stairsBorderArea,
        roundaboutBorderArea: totals.roundaboutBorderArea + single.roundaboutBorderArea,
        totalArea: totals.totalArea + single.totalArea,
        graniteArea: totals.graniteArea + single.graniteArea,
        tilesNeeded: totals.tilesNeeded + single.tilesNeeded,
        boxesNeeded: totals.boxesNeeded + single.boxesNeeded,
      };
    }, {
      stepperArea: 0,
      riserArea: 0,
      stepsArea: 0,
      roundaboutArea: 0,
      stairsBorderArea: 0,
      roundaboutBorderArea: 0,
      totalArea: 0,
      graniteArea: 0,
      tilesNeeded: 0,
      boxesNeeded: 0,
    });
  };

  const getCladdingArea = () => {
    return claddings.reduce((sum, c) => sum + (c.lengthFeet * c.heightFeet), 0);
  };

  const getParkingArea = () => {
    return parkings.reduce((sum, p) => {
      let area = p.lengthFeet * p.widthFeet;
      if (p.wastage) {
        area = area * 1.1; // +10% wastage
      }
      return sum + area;
    }, 0);
  };

  const calculateGrandTotal = () => {
    const stairsTilesArea = staircases.reduce((sum, s) => {
      const single = getSingleStaircaseTotals(s);
      return sum + (single.tilesNeeded * 8);
    }, 0);

    return (
      getFlooringArea() +
      getBathroomTotals().totalArea +
      getKitchenTotals().wallArea +
      stairsTilesArea +
      getCladdingArea() +
      getParkingArea()
    );
  };

  // Bathroom Handlers
  const handleAddBathroom = () => {
    const l = parseFloat(bathLengthInput);
    const w = parseFloat(bathWidthInput);
    const h = parseFloat(bathHeightInput);
    const name = bathNameInput.trim() || `Bathroom ${bathrooms.length + 1}`;

    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0 || isNaN(h) || h <= 0) {
      showAlert('Invalid Input', 'Please enter valid dimensions for length, width, and height.');
      return;
    }

    const newItem: BathroomItem = {
      id: `bath_${Date.now()}`,
      name,
      lengthFeet: l,
      widthFeet: w,
      heightFeet: h,
      wastage: bathWastageInput,
    };

    const updated = [...bathrooms, newItem];
    setBathrooms(updated);
    saveState({ bathrooms: updated });

    // Clear inputs
    setBathNameInput('');
    setBathLengthInput('');
    setBathWidthInput('');
    setBathHeightInput('');
    setBathWastageInput(false);
  };

  const handleDeleteBathroom = (id: string) => {
    showAlert('Delete Bathroom', 'Are you sure you want to delete this bathroom?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedItems = bathrooms.filter((item) => item.id !== id);
            const mergedTiles = {
              flooringRooms,
              skirtingEnabled,
              bathrooms: updatedItems,
              kitchens,
              staircases,
              claddings,
              parkings,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }

          const updated = bathrooms.filter((item) => item.id !== id);
          setBathrooms(updated);
          saveState({ bathrooms: updated });
        },
      },
    ]);
  };

  // Kitchen Handlers
  const handleAddKitchen = () => {
    const l = parseFloat(kitchenLengthInput);
    const w = parseFloat(kitchenWidthInput);
    const h = parseFloat(kitchenHeightInput);
    const name = kitchenNameInput.trim() || `Kitchen ${kitchens.length + 1}`;

    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0 || isNaN(h) || h <= 0) {
      showAlert('Invalid Input', 'Please enter valid dimensions.');
      return;
    }

    const newItem: KitchenItem = {
      id: `kitchen_${Date.now()}`,
      name,
      lengthFeet: l,
      widthFeet: w,
      heightFeet: h,
    };

    const updated = [...kitchens, newItem];
    setKitchens(updated);
    saveState({ kitchens: updated });

    setKitchenNameInput('');
    setKitchenLengthInput('');
    setKitchenWidthInput('');
    setKitchenHeightInput('');
  };

  const handleDeleteKitchen = (id: string) => {
    showAlert('Delete Kitchen', 'Are you sure you want to delete this kitchen?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedItems = kitchens.filter((item) => item.id !== id);
            const mergedTiles = {
              flooringRooms,
              skirtingEnabled,
              bathrooms,
              kitchens: updatedItems,
              staircases,
              claddings,
              parkings,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }
          const updated = kitchens.filter((item) => item.id !== id);
          setKitchens(updated);
          saveState({ kitchens: updated });
        },
      },
    ]);
  };

  // Staircase Handlers
  const handleAddTempRoundabout = () => {
    const l = parseFloat(stairRoundaboutLengthInput);
    const w = parseFloat(stairRoundaboutWidthInput);
    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0) {
      showAlert('Invalid Input', 'Please enter valid dimensions for landing / roundabout.');
      return;
    }
    const newRoundabout = {
      id: `roundabout_${Date.now()}`,
      length: l,
      width: w,
    };
    setTempRoundabouts([...tempRoundabouts, newRoundabout]);
    setStairRoundaboutLengthInput('');
    setStairRoundaboutWidthInput('');
  };

  const handleDeleteTempRoundabout = (id: string) => {
    setTempRoundabouts(tempRoundabouts.filter((r) => r.id !== id));
  };

  const handleAddStaircase = () => {
    const steps = parseInt(stairStepsCountInput);
    const width = parseFloat(stairStepWidthInput);
    const depth = parseFloat(stairTreadDepthInput);
    const riser = parseFloat(stairRiserHeightInput);
    const rL = parseFloat(stairRoundaboutLengthInput) || 0;
    const rW = parseFloat(stairRoundaboutWidthInput) || 0;
    const name = stairNameInput.trim() || `Staircase ${staircases.length + 1}`;

    if (isNaN(steps) || steps <= 0 || isNaN(width) || width <= 0 || isNaN(depth) || depth <= 0 || isNaN(riser) || riser <= 0) {
      showAlert('Invalid Input', 'Please enter valid steps, width, tread, and riser dimensions.');
      return;
    }

    const newItem: StaircaseItem = {
      id: `stair_${Date.now()}`,
      name,
      stepsCount: steps,
      stepWidth: width,
      treadDepth: depth,
      riserHeight: riser,
      roundaboutLength: rL,
      roundaboutWidth: rW,
      riserTiles: stairRiserTilesInput,
      roundabouts: tempRoundabouts,
    };

    const updated = [...staircases, newItem];
    setStaircases(updated);
    saveState({ staircases: updated });

    setStairNameInput('');
    setStairStepsCountInput('');
    setStairStepWidthInput('');
    setStairTreadDepthInput('');
    setStairRiserHeightInput('');
    setStairRoundaboutLengthInput('');
    setStairRoundaboutWidthInput('');
    setStairRiserTilesInput(false);
    setTempRoundabouts([]);
  };

  const handleDeleteStaircase = (id: string) => {
    showAlert('Delete Staircase', 'Are you sure you want to delete this staircase?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedItems = staircases.filter((item) => item.id !== id);
            const mergedTiles = {
              flooringRooms,
              skirtingEnabled,
              bathrooms,
              kitchens,
              staircases: updatedItems,
              claddings,
              parkings,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }
          const updated = staircases.filter((item) => item.id !== id);
          setStaircases(updated);
          saveState({ staircases: updated });
        },
      },
    ]);
  };

  // Cladding Handlers
  const handleAddCladding = () => {
    const l = parseFloat(claddingLengthInput);
    const h = parseFloat(claddingHeightInput);
    const name = claddingNameInput.trim() || `Cladding ${claddings.length + 1}`;

    if (isNaN(l) || l <= 0 || isNaN(h) || h <= 0) {
      showAlert('Invalid Input', 'Please enter valid length and height.');
      return;
    }

    const newItem: CladdingItem = {
      id: `cladding_${Date.now()}`,
      name,
      lengthFeet: l,
      heightFeet: h,
    };

    const updated = [...claddings, newItem];
    setCladdings(updated);
    saveState({ claddings: updated });

    setCladdingNameInput('');
    setCladdingLengthInput('');
    setCladdingHeightInput('');
  };

  const handleDeleteCladding = (id: string) => {
    showAlert('Delete Cladding', 'Are you sure you want to delete this cladding?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedItems = claddings.filter((item) => item.id !== id);
            const mergedTiles = {
              flooringRooms,
              skirtingEnabled,
              bathrooms,
              kitchens,
              staircases,
              claddings: updatedItems,
              parkings,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }
          const updated = claddings.filter((item) => item.id !== id);
          setCladdings(updated);
          saveState({ claddings: updated });
        },
      },
    ]);
  };

  // Parking Handlers
  const handleAddParking = () => {
    const l = parseFloat(parkingLengthInput);
    const w = parseFloat(parkingWidthInput);
    const name = parkingNameInput.trim() || `Parking ${parkings.length + 1}`;

    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0) {
      showAlert('Invalid Input', 'Please enter valid length and width.');
      return;
    }

    const newItem: ParkingItem = {
      id: `parking_${Date.now()}`,
      name,
      lengthFeet: l,
      widthFeet: w,
      wastage: parkingWastageInput,
    };

    const updated = [...parkings, newItem];
    setParkings(updated);
    saveState({ parkings: updated });

    setParkingNameInput('');
    setParkingLengthInput('');
    setParkingWidthInput('');
    setParkingWastageInput(false);
  };

  const handleDeleteParking = (id: string) => {
    showAlert('Delete Parking Area', 'Are you sure you want to delete this parking area?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            const slabs = localSlabs ? JSON.parse(localSlabs) : [];
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const updatedItems = parkings.filter((item) => item.id !== id);
            const mergedTiles = {
              flooringRooms,
              skirtingEnabled,
              bathrooms,
              kitchens,
              staircases,
              claddings,
              parkings: updatedItems,
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }
          const updated = parkings.filter((item) => item.id !== id);
          setParkings(updated);
          saveState({ parkings: updated });
        },
      },
    ]);
  };

  const handleClearAll = () => {
    showAlert('Reset Tile Calculator', 'This will delete all entered tile measurements. Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
          try {
            const localSlabs = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
            let slabs = [];
            try {
              slabs = localSlabs ? JSON.parse(localSlabs) : [];
            } catch (parseErr) {
              console.error('Failed to parse local slabs:', parseErr);
            }
            const activeClientName = await AsyncStorage.getItem(`@granite_client_name_${pId}`) || '';
            const activeMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            const mergedTiles = {
              flooringRooms: [],
              skirtingEnabled: false,
              bathrooms: [],
              kitchens: [],
              staircases: [],
              claddings: [],
              parkings: [],
            };
            await saveHistorySnapshot(pId, slabs, mergedTiles, activeClientName, activeMId, existingRecordId);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }

          // Reset React State (guaranteed to run)
          setFlooringRooms([]);
          setSkirtingEnabled(false);
          setBathrooms([]);
          setKitchens([]);
          setStaircases([]);
          setCladdings([]);
          setParkings([]);
          setActiveHistoryRecordId(null);

          try {
            await AsyncStorage.removeItem(`@active_history_record_id_${pId}`);
          } catch (e) {
            console.error('Failed to remove active history record id:', e);
          }

          await saveState({
            flooringRooms: [],
            skirtingEnabled: false,
            bathrooms: [],
            kitchens: [],
            staircases: [],
            claddings: [],
            parkings: [],
          });
        },
      },
    ]);
  };

  const handleSharePDF = () => {
    const totalArea = calculateGrandTotal();
    if (totalArea === 0) {
      showAlert('Empty Calculator', 'Please enter some calculations before sharing.');
      return;
    }

    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    let sectionsHtml = '';

    // 1. Flooring Section
    if (flooringRooms.length > 0) {
      const roomRows = flooringRooms
        .map((r) => {
          let l = r.lengthFeet;
          let w = r.widthFeet;
          if (skirtingEnabled) {
            l += 8 / 12;
            w += 8 / 12;
          }
          const area = l * w;
          return `
          <tr>
            <td>${r.name}</td>
            <td>${r.lengthFeet.toFixed(2)} ft ${skirtingEnabled ? '(+8" skirting)' : ''}</td>
            <td>${r.widthFeet.toFixed(2)} ft ${skirtingEnabled ? '(+8" skirting)' : ''}</td>
            <td class="text-right">${area.toFixed(2)} sqft</td>
          </tr>
        `;
        })
        .join('');

      sectionsHtml += `
        <div class="section-title">1. Flooring Area</div>
        <table>
          <thead>
            <tr>
              <th>Room Name</th>
              <th>Length</th>
              <th>Width</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${roomRows}
            <tr class="highlight-row">
              <td colspan="3">Flooring Subtotal</td>
              <td class="text-right">${getFlooringArea().toFixed(2)} sqft</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // 2. Bathroom Section
    if (bathrooms.length > 0) {
      const bathRows = bathrooms.map((b) => {
        const floorArea = b.lengthFeet * b.widthFeet;
        let wallArea = 2 * (b.lengthFeet + b.widthFeet) * b.heightFeet;
        if (b.wastage) {
          wallArea = wallArea * 1.1;
        }
        return `
          <tr>
            <td rowspan="2"><b>${b.name}</b></td>
            <td>Floor: ${b.lengthFeet.toFixed(2)} ft × ${b.widthFeet.toFixed(2)} ft</td>
            <td class="text-right">${floorArea.toFixed(2)} sqft</td>
          </tr>
          <tr>
            <td>Walls: 2 × (${b.lengthFeet.toFixed(2)} + ${b.widthFeet.toFixed(2)}) ft × ${b.heightFeet.toFixed(2)} ft ${b.wastage ? '(+10% wall wastage)' : ''}</td>
            <td class="text-right">${wallArea.toFixed(2)} sqft</td>
          </tr>
        `;
      }).join('');

      sectionsHtml += `
        <div class="section-title">2. Bathroom Tiles</div>
        <table>
          <thead>
            <tr>
              <th>Bathroom</th>
              <th>Details / Formulas</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${bathRows}
            <tr class="highlight-row">
              <td colspan="2">Bathroom Subtotal</td>
              <td class="text-right">${getBathroomTotals().totalArea.toFixed(2)} sqft</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // 3. Kitchen Section
    if (kitchens.length > 0) {
      const kitchenRows = kitchens.map((k) => {
        const wallArea = 2 * (k.lengthFeet + k.widthFeet) * k.heightFeet;
        return `
          <tr>
            <td><b>${k.name}</b></td>
            <td>Perimeter: 2 × (${k.lengthFeet.toFixed(2)} + ${k.widthFeet.toFixed(2)}) ft × Tiled Height: ${k.heightFeet.toFixed(2)} ft</td>
            <td class="text-right">${wallArea.toFixed(2)} sqft</td>
          </tr>
        `;
      }).join('');

      sectionsHtml += `
        <div class="section-title">3. Kitchen Wall Tiles</div>
        <table>
          <thead>
            <tr>
              <th>Kitchen</th>
              <th>Details / Formulas</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${kitchenRows}
            <tr class="highlight-row">
              <td colspan="2">Kitchen Subtotal</td>
              <td class="text-right">${getKitchenTotals().wallArea.toFixed(2)} sqft</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // 4. Staircase Section
    if (staircases.length > 0) {
      const stairsRows = staircases.map((s) => {
        const stats = getSingleStaircaseTotals(s);
        return `
          <tr class="highlight-row">
            <td colspan="3">${s.name}</td>
          </tr>
          <tr>
            <td>Stepper (Tread)</td>
            <td>${s.stepsCount} steps • Width: ${s.stepWidth} ft • Tread Depth: ${s.treadDepth}"</td>
            <td class="text-right">${stats.stepperArea.toFixed(2)} sqft (Granite)</td>
          </tr>
          <tr>
            <td>Riser ${s.riserTiles ? '(Tiles)' : '(Granite)'}</td>
            <td>${s.stepsCount} steps • Width: ${s.stepWidth} ft • Riser Height: ${s.riserHeight}"${s.riserTiles ? ` • Riser Tiles: ${stats.tilesNeeded} tiles (${stats.boxesNeeded} boxes of 4x2)` : ''}</td>
            <td class="text-right">${stats.riserArea.toFixed(2)} sqft ${s.riserTiles ? '(Tiles)' : '(Granite)'}</td>
          </tr>
          ${
            s.roundabouts && s.roundabouts.length > 0
              ? s.roundabouts.map((r, idx) => `
          <tr>
            <td>Roundabout Landing ${idx + 1}</td>
            <td>${r.length.toFixed(2)} ft × ${r.width.toFixed(2)} ft</td>
            <td class="text-right">${(r.length * r.width).toFixed(2)} sqft (Granite)</td>
          </tr>
          `).join('')
              : (s.roundaboutLength > 0 && s.roundaboutWidth > 0
                  ? `
          <tr>
            <td>Roundabout (Landing)</td>
            <td>${s.roundaboutLength.toFixed(2)} ft × ${s.roundaboutWidth.toFixed(2)} ft</td>
            <td class="text-right">${stats.roundaboutArea.toFixed(2)} sqft (Granite)</td>
          </tr>
          `
                  : '')
          }
          <tr>
            <td>Stairs Skirting Border</td>
            <td>${s.stepsCount} steps (4" width, 1 side of wall)</td>
            <td class="text-right">${stats.stairsBorderArea.toFixed(2)} sqft (Granite)</td>
          </tr>
          ${
            stats.roundaboutBorderArea > 0
              ? `
          <tr>
            <td>Roundabout Skirting Border</td>
            <td>Total Perimeter (4" width, 3 sides per landing)</td>
            <td class="text-right">${stats.roundaboutBorderArea.toFixed(2)} sqft (Granite)</td>
          </tr>
          `
              : ''
          }
          <tr class="highlight-row">
            <td colspan="2" style="text-align: right;">${s.name} Subtotal (Granite)</td>
            <td class="text-right">${stats.graniteArea.toFixed(2)} sqft</td>
          </tr>
          ${
            s.riserTiles
              ? `
          <tr class="highlight-row">
            <td colspan="2" style="text-align: right;">${s.name} Subtotal (Riser Tiles)</td>
            <td class="text-right">${stats.tilesNeeded} tiles (${stats.boxesNeeded} boxes)</td>
          </tr>
          `
              : ''
          }
        `;
      }).join('');

      sectionsHtml += `
        <div class="section-title">4. Staircase Tiles & Granite</div>
        <table>
          <thead>
            <tr>
              <th>Component</th>
              <th>Inputs / Details</th>
              <th class="text-right">Area / Quantity</th>
            </tr>
          </thead>
          <tbody>
            ${stairsRows}
            <tr class="highlight-row" style="background-color: rgba(220, 38, 38, 0.05);">
              <td colspan="2">Staircases Grand Subtotal (Granite)</td>
              <td class="text-right">${getStaircaseTotals().graniteArea.toFixed(2)} sqft</td>
            </tr>
            <tr class="highlight-row" style="background-color: rgba(220, 38, 38, 0.05);">
              <td colspan="2">Staircases Grand Subtotal (Riser Tiles)</td>
              <td class="text-right">${getStaircaseTotals().tilesNeeded} tiles (${getStaircaseTotals().boxesNeeded} boxes)</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // 5. Cladding Section
    if (claddings.length > 0) {
      const claddingRows = claddings.map((c) => {
        const area = c.lengthFeet * c.heightFeet;
        return `
          <tr>
            <td><b>${c.name}</b></td>
            <td>Length: ${c.lengthFeet.toFixed(2)} ft × Height: ${c.heightFeet.toFixed(2)} ft</td>
            <td class="text-right">${area.toFixed(2)} sqft</td>
          </tr>
        `;
      }).join('');

      sectionsHtml += `
        <div class="section-title">5. Wall Cladding</div>
        <table>
          <thead>
            <tr>
              <th>Cladding</th>
              <th>Dimensions</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${claddingRows}
            <tr class="highlight-row">
              <td colspan="2">Wall Cladding Subtotal</td>
              <td class="text-right">${getCladdingArea().toFixed(2)} sqft</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // 6. Parking Section
    if (parkings.length > 0) {
      const parkingRows = parkings.map((p) => {
        let area = p.lengthFeet * p.widthFeet;
        if (p.wastage) {
          area = area * 1.1;
        }
        return `
          <tr>
            <td><b>${p.name}</b></td>
            <td>Length: ${p.lengthFeet.toFixed(2)} ft × Width: ${p.widthFeet.toFixed(2)} ft ${p.wastage ? '(+10% wastage applied)' : ''}</td>
            <td class="text-right">${area.toFixed(2)} sqft</td>
          </tr>
        `;
      }).join('');

      sectionsHtml += `
        <div class="section-title">6. Parking Tiles</div>
        <table>
          <thead>
            <tr>
              <th>Parking Area</th>
              <th>Dimensions</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${parkingRows}
            <tr class="highlight-row">
              <td colspan="2">Parking Tiles Subtotal</td>
              <td class="text-right">${getParkingArea().toFixed(2)} sqft</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Tile Measurement Report</title>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
        <style>
          body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #1A202C;
            margin: 40px;
            font-size: 13px;
            line-height: 1.4;
          }
          .header-branding {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #E2E8F0;
            padding-bottom: 15px;
            margin-bottom: 25px;
          }
          .brand-logo {
            height: 48px;
            max-width: 250px;
          }
          .report-info {
            text-align: right;
          }
          .title {
            font-size: 18px;
            font-weight: bold;
            color: #0B0F19;
            margin: 0;
          }
          .subtitle {
            font-size: 11px;
            color: #718096;
            margin-top: 4px;
          }
          .section-title {
            font-size: 14px;
            font-weight: bold;
            color: #0B0F19;
            margin-top: 25px;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 25px;
          }
          th {
            background-color: #F7FAFC;
            font-weight: bold;
            text-align: left;
            padding: 10px;
            border-bottom: 2px solid #E2E8F0;
          }
          td {
            padding: 10px;
            border-bottom: 1px solid #E2E8F0;
          }
          .text-right {
            text-align: right;
          }
          .highlight-row {
            background-color: rgba(220, 38, 38, 0.02);
            font-weight: bold;
          }
          .total-box {
            background-color: rgba(220, 38, 38, 0.03);
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 12px 20px;
            display: inline-block;
            margin-top: 20px;
          }
          .total-label {
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #718096;
            font-weight: bold;
          }
          .total-val {
            font-size: 18px;
            font-weight: bold;
            color: #D32F2F;
            margin-top: 4px;
          }
          .actions-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background-color: #0B0F19;
            padding: 12px 20px;
            border-radius: 8px;
            margin-bottom: 25px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          }
          .action-btn {
            font-size: 14px;
            font-weight: bold;
            padding: 10px 18px;
            border-radius: 6px;
            border: none;
            cursor: pointer;
            transition: all 0.2s ease;
          }
          .back-btn {
            background-color: #E2E8F0;
            color: #2D3748;
          }
          .back-btn:hover {
            background-color: #CBD5E0;
          }
          .share-btn {
            background-color: #25D366;
            color: #FFFFFF;
          }
          .share-btn:hover {
            background-color: #128C7E;
          }
          .print-btn {
            background-color: #D32F2F;
            color: #FFFFFF;
          }
          .print-btn:hover {
            background-color: #B91C1C;
          }
          @media print {
            .no-print {
              display: none !important;
            }
            body {
              margin: 0;
            }
            .report-container {
              padding: 0 !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="actions-bar no-print">
          <button class="action-btn back-btn" onclick="window.close()">← Close & Go Back</button>
          <div style="display: flex; gap: 10px;">
            <button class="action-btn share-btn" onclick="sharePDF()">Share to WhatsApp / Apps</button>
            <button class="action-btn print-btn" onclick="window.print()">Print / Save PDF</button>
          </div>
        </div>

        <div class="report-container" style="background: white; padding: 10px; border-radius: 8px;">
          <div class="header-branding">
            <img class="brand-logo" src="${LOGO_BASE64}" />
            <div class="report-info">
              <div class="title">Tiles Measurement Report</div>
              <div class="subtitle">Generated on ${dateStr}</div>
            </div>
          </div>

        ${sectionsHtml}

          <div style="text-align: right; margin-top: 30px;">
            <div class="total-box">
              <div class="total-label">Grand Total Tiles Area</div>
              <div class="total-val">${totalArea.toFixed(2)} sqft</div>
              ${
                getStaircaseTotals().graniteArea > 0
                  ? `
              <div class="total-label" style="margin-top: 10px; border-top: 1px dashed #E2E8F0; padding-top: 10px; font-size: 13px;">Grand Total Granite Area</div>
              <div class="total-val" style="font-size: 16px;">${getStaircaseTotals().graniteArea.toFixed(2)} sqft</div>
              `
                  : ''
              }
              ${
                getStaircaseTotals().tilesNeeded > 0
                  ? `
              <div class="total-label" style="margin-top: 10px; border-top: 1px dashed #E2E8F0; padding-top: 10px; font-size: 13px;">Grand Total Riser Tiles (4x2)</div>
              <div class="total-val" style="font-size: 16px;">${getStaircaseTotals().tilesNeeded} tiles (${getStaircaseTotals().boxesNeeded} boxes)</div>
              `
                  : ''
              }
            </div>
          </div>
        </div>

        <script>
          async function sharePDF() {
            const { jsPDF } = window.jspdf;
            const reportElement = document.querySelector('.report-container');
            const shareBtn = document.querySelector('.share-btn');
            const originalText = shareBtn.innerText;
            
            shareBtn.innerText = 'Generating PDF...';
            shareBtn.disabled = true;
            
            try {
              const canvas = await html2canvas(reportElement, { 
                scale: 2,
                useCORS: true,
                logging: false
              });
              const imgData = canvas.toDataURL('image/jpeg', 0.95);
              
              const pdf = new jsPDF('p', 'mm', 'a4');
              const imgWidth = 210;
              const pageHeight = 297;
              const imgHeight = (canvas.height * imgWidth) / canvas.width;
              let heightLeft = imgHeight;
              let position = 0;
              
              pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
              heightLeft -= pageHeight;
              
              while (heightLeft >= 0) {
                position = heightLeft - imgHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
                heightLeft -= pageHeight;
              }
              
              const pdfBlob = pdf.output('blob');
              const pdfFile = new File([pdfBlob], 'Surface_ERP_Tiles_Report.pdf', { type: 'application/pdf' });
              
              if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                await navigator.share({
                  files: [pdfFile],
                  title: 'Surface ERP Tiles Report',
                  text: 'Here is the Tiles Measurement Report from Surface ERP.'
                });
              } else {
                pdf.save('Surface_ERP_Tiles_Report.pdf');
              }
            } catch (error) {
              console.error('Share error:', error);
              alert('Sharing not supported or failed. Downloading PDF file instead.');
              try {
                const pdf = new jsPDF('p', 'mm', 'a4');
                pdf.save('Surface_ERP_Tiles_Report.pdf');
              } catch (e) {}
            } finally {
              shareBtn.innerText = originalText;
              shareBtn.disabled = false;
            }
          }
        </script>
      </body>
      </html>
    `;

    if (Platform.OS === 'web') {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        
        const script = printWindow.document.createElement('script');
        script.innerHTML = `
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        `;
        printWindow.document.body.appendChild(script);
        return;
      }
    }

    (async () => {
      try {
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Tile Measurement Report',
          UTI: 'com.adobe.pdf',
        });
      } catch (e) {
        console.error('PDF Share error', e);
        showAlert('Error', 'Failed to generate and share PDF.');
      }
    })();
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
          loadState(id);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header Panel with Brand Logo */}
      <View style={[styles.headerContainer, activeThemeStyles.borderBottom]}>
        <Image source={{ uri: LOGO_BASE64 }} style={styles.headerLogo} />
        <View style={styles.headerRight}>
          {/* Sync indicator */}
          {syncStatus === 'syncing' && (
            <View style={styles.syncBadge}>
              <ActivityIndicator size={10} color="#718096" />
              <Text style={styles.syncText}>Syncing</Text>
            </View>
          )}
          {syncStatus === 'synced' && (
            <View style={styles.syncBadge}>
              <Ionicons name="cloud-done-outline" size={12} color="#48BB78" />
              <Text style={[styles.syncText, { color: '#48BB78' }]}>Saved</Text>
            </View>
          )}
          {/* Profile chip */}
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
          <TouchableOpacity style={[styles.clearButton, { flexDirection: 'row', alignItems: 'center', gap: 4 }]} onPress={handleClearAll}>
            <Ionicons name="refresh-outline" size={16} color="#FF5B80" />
            <Text style={{ color: '#FF5B80', fontSize: 13, fontWeight: 'bold' }}>Clear All</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Navigation tabs */}
      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroller}>
          {([
            { id: 'flooring', label: 'Flooring', icon: 'albums' },
            { id: 'bathroom', label: 'Bathroom', icon: 'water' },
            { id: 'kitchen', label: 'Kitchen', icon: 'restaurant' },
            { id: 'staircase', label: 'Stairs', icon: 'trending-up' },
            { id: 'cladding', label: 'Cladding', icon: 'grid' },
            { id: 'parking', label: 'Parking', icon: 'car' },
          ] as const).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Ionicons
                  name={isActive ? (tab.icon as any) : `${tab.icon}-outline` as any}
                  size={16}
                  color={isActive ? '#FFFFFF' : '#A0AEC0'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {activeHistoryRecordId && (
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: 'rgba(211, 47, 47, 0.1)',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 12,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: 'rgba(211, 47, 47, 0.2)'
          }}>
            <Ionicons name="create-outline" size={16} color="#D32F2F" style={{ marginRight: 8 }} />
            <Text style={{ fontSize: 13, color: '#D32F2F', fontWeight: '600' }}>Editing Saved Record ({profileName})</Text>
          </View>
        )}

        {/* FLOORING SECTION */}
        {activeTab === 'flooring' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Flooring Area</Text>
              
              <View style={styles.skirtingRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.skirtingTitle, activeThemeStyles.textPrimary]}>Add Skirting Border</Text>
                  <Text style={[styles.skirtingDesc, activeThemeStyles.textSecondary]}>Adds 8 inches to both Length & Width</Text>
                </View>
                <Switch
                  value={skirtingEnabled}
                  onValueChange={(v) => {
                    setSkirtingEnabled(v);
                    saveState({ skirtingEnabled: v });
                  }}
                  trackColor={{ false: '#2D3748', true: '#D32F2F' }}
                  thumbColor={Platform.OS === 'android' ? (skirtingEnabled ? '#FFFFFF' : '#A0AEC0') : undefined}
                />
              </View>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Room Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Master Bedroom, Hall"
                  placeholderTextColor="#718096"
                  value={floorNameInput}
                  onChangeText={setFloorNameInput}
                />
              </View>

              <View style={styles.inputsRow}>
                <Field label="Length" value={floorLengthInput} setValue={setFloorLengthInput} placeholder="e.g. 12" themeStyles={activeThemeStyles} style={{ flex: 1 }} />
                <Field label="Width" value={floorWidthInput} setValue={setFloorWidthInput} placeholder="e.g. 10" themeStyles={activeThemeStyles} style={{ flex: 1 }} />
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={handleAddFlooringRoom}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Room Flooring</Text>
              </TouchableOpacity>
            </View>

            {/* Added Flooring Rooms List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Rooms Flooring List</Text>
            {flooringRooms.length > 0 ? (
              flooringRooms.map((room) => {
                let l = room.lengthFeet;
                let w = room.widthFeet;
                if (skirtingEnabled) {
                  l += 8 / 12;
                  w += 8 / 12;
                }
                const area = l * w;

                return (
                  <View key={room.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{room.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        {room.lengthFeet.toFixed(1)}' × {room.widthFeet.toFixed(1)}' {skirtingEnabled ? ' (+8" Skirting)' : ''}
                      </Text>
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={styles.listCardArea}>{area.toFixed(2)} sqft</Text>
                      <TouchableOpacity onPress={() => handleDeleteFlooringRoom(room.id)} style={styles.deleteBtn}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No rooms added yet. Enter dimensions above to get started.</Text>
              </View>
            )}
          </View>
        )}

        {/* BATHROOM SECTION */}
        {activeTab === 'bathroom' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Bathroom Tiles</Text>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Bathroom Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Master Bathroom, Kids Bath"
                  placeholderTextColor="#718096"
                  value={bathNameInput}
                  onChangeText={setBathNameInput}
                />
              </View>

              <View style={styles.inputsRow}>
                <Field
                  label="Length"
                  value={bathLengthInput}
                  setValue={setBathLengthInput}
                  placeholder="e.g. 6"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Width"
                  value={bathWidthInput}
                  setValue={setBathWidthInput}
                  placeholder="e.g. 8"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={{ marginBottom: 16 }}>
                <Field
                  label="Height"
                  value={bathHeightInput}
                  setValue={setBathHeightInput}
                  placeholder="e.g. 7"
                  themeStyles={activeThemeStyles}
                />
              </View>

              <View style={styles.skirtingRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.skirtingTitle, activeThemeStyles.textPrimary]}>Add 10% Wastage</Text>
                  <Text style={[styles.skirtingDesc, activeThemeStyles.textSecondary]}>Applies to Wall Tiles only</Text>
                </View>
                <Switch
                  value={bathWastageInput}
                  onValueChange={setBathWastageInput}
                  trackColor={{ false: '#2D3748', true: '#D32F2F' }}
                  thumbColor={Platform.OS === 'android' ? (bathWastageInput ? '#FFFFFF' : '#A0AEC0') : undefined}
                />
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={handleAddBathroom}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Bathroom</Text>
              </TouchableOpacity>
            </View>

            {/* Added Bathrooms List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Bathrooms List</Text>
            {bathrooms.length > 0 ? (
              bathrooms.map((item) => {
                const floorArea = item.lengthFeet * item.widthFeet;
                let wallArea = 2 * (item.lengthFeet + item.widthFeet) * item.heightFeet;
                if (item.wastage) {
                  wallArea = wallArea * 1.1;
                }
                const total = floorArea + wallArea;

                return (
                  <View key={item.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{item.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        L:{item.lengthFeet}' × W:{item.widthFeet}' × H:{item.heightFeet}' {item.wastage ? '(+10% Wall Wastage)' : ''}
                      </Text>
                      <Text style={{ fontSize: 11, color: activeThemeStyles.textSecondary.color, marginTop: 4 }}>
                        Floor: {floorArea.toFixed(1)} sqft | Wall: {wallArea.toFixed(1)} sqft
                      </Text>
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={styles.listCardArea}>{total.toFixed(2)} sqft</Text>
                      <TouchableOpacity onPress={() => handleDeleteBathroom(item.id)} style={styles.deleteBtn}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No bathrooms added yet.</Text>
              </View>
            )}
          </View>
        )}

        {/* KITCHEN SECTION */}
        {activeTab === 'kitchen' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Kitchen Wall Tiles</Text>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Kitchen Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Kitchen Main, Pantry"
                  placeholderTextColor="#718096"
                  value={kitchenNameInput}
                  onChangeText={setKitchenNameInput}
                />
              </View>

              <View style={styles.inputsRow}>
                <Field
                  label="Length"
                  value={kitchenLengthInput}
                  setValue={setKitchenLengthInput}
                  placeholder="e.g. 10"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Width"
                  value={kitchenWidthInput}
                  setValue={setKitchenWidthInput}
                  placeholder="e.g. 10"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={{ marginBottom: 16 }}>
                <Field
                  label="Height"
                  value={kitchenHeightInput}
                  setValue={setKitchenHeightInput}
                  placeholder="e.g. 5"
                  themeStyles={activeThemeStyles}
                />
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={handleAddKitchen}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Kitchen Area</Text>
              </TouchableOpacity>
            </View>

            {/* Added Kitchens List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Kitchens List</Text>
            {kitchens.length > 0 ? (
              kitchens.map((item) => {
                const wallArea = 2 * (item.lengthFeet + item.widthFeet) * item.heightFeet;
                return (
                  <View key={item.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{item.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        Length:{item.lengthFeet}' × Width:{item.widthFeet}' × Height:{item.heightFeet}'
                      </Text>
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={styles.listCardArea}>{wallArea.toFixed(2)} sqft</Text>
                      <TouchableOpacity onPress={() => handleDeleteKitchen(item.id)} style={styles.deleteBtn}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No kitchens added yet.</Text>
              </View>
            )}
          </View>
        )}

        {/* STAIRCASE SECTION */}
        {activeTab === 'staircase' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Staircase Tiles</Text>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Staircase Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Ground to 1st, Back Stairs"
                  placeholderTextColor="#718096"
                  value={stairNameInput}
                  onChangeText={setStairNameInput}
                />
              </View>

              <Text style={[styles.subsectionTitle, activeThemeStyles.textPrimary]}>Steps Dimensions</Text>
              <View style={styles.inputsRow}>
                <Field
                  label="Step Count"
                  value={stairStepsCountInput}
                  setValue={setStairStepsCountInput}
                  placeholder="e.g. 15"
                  suffix="pcs"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Step Width"
                  value={stairStepWidthInput}
                  setValue={setStairStepWidthInput}
                  placeholder="e.g. 3.5"
                  suffix="ft"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={[styles.inputsRow, { marginBottom: 12 }]}>
                <Field
                  label="Tread Depth"
                  value={stairTreadDepthInput}
                  setValue={setStairTreadDepthInput}
                  placeholder="e.g. 11"
                  suffix="in"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Riser Height"
                  value={stairRiserHeightInput}
                  setValue={setStairRiserHeightInput}
                  placeholder="e.g. 7"
                  suffix="in"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>

              <View style={[styles.skirtingRow, { marginBottom: 16 }]}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.skirtingTitle, activeThemeStyles.textPrimary]}>Riser of Tiles</Text>
                  <Text style={[styles.skirtingDesc, activeThemeStyles.textSecondary]}>
                    Riser uses tiles instead of granite steps
                  </Text>
                </View>
                <Switch
                  value={stairRiserTilesInput}
                  onValueChange={setStairRiserTilesInput}
                  trackColor={{ false: '#2D3748', true: '#D32F2F' }}
                  thumbColor={Platform.OS === 'android' ? (stairRiserTilesInput ? '#FFFFFF' : '#A0AEC0') : undefined}
                />
              </View>

              <Text style={[styles.subsectionTitle, activeThemeStyles.textPrimary]}>Roundabout (Landing)</Text>
              <View style={[styles.inputsRow, { marginBottom: 8 }]}>
                <Field
                  label="Landing L"
                  value={stairRoundaboutLengthInput}
                  setValue={setStairRoundaboutLengthInput}
                  placeholder="e.g. 4"
                  suffix="ft"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Landing W"
                  value={stairRoundaboutWidthInput}
                  setValue={setStairRoundaboutWidthInput}
                  placeholder="e.g. 4"
                  suffix="ft"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>

              <TouchableOpacity 
                style={[styles.addBtn, { backgroundColor: '#4A5568', marginBottom: 16 }]} 
                onPress={handleAddTempRoundabout}
              >
                <Ionicons name="add-circle" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.addBtnText}>Add Landing / Roundabout</Text>
              </TouchableOpacity>

              {tempRoundabouts.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary, { marginBottom: 6, fontWeight: '700' }]}>
                    Added Landings ({tempRoundabouts.length}):
                  </Text>
                  {tempRoundabouts.map((r, index) => (
                    <View 
                      key={r.id} 
                      style={{ 
                        flexDirection: 'row', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', 
                        paddingHorizontal: 12, 
                        paddingVertical: 8, 
                        borderRadius: 8,
                        marginBottom: 4 
                      }}
                    >
                      <Text style={[activeThemeStyles.textPrimary, { fontSize: 13 }]}>
                        Landing {index + 1}: {r.length} ft × {r.width} ft
                      </Text>
                      <TouchableOpacity onPress={() => handleDeleteTempRoundabout(r.id)}>
                        <Ionicons name="trash-outline" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity style={styles.addBtn} onPress={handleAddStaircase}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Staircase</Text>
              </TouchableOpacity>
            </View>

            {/* Added Staircases List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Staircases List</Text>
            {staircases.length > 0 ? (
              staircases.map((item) => {
                const stats = getSingleStaircaseTotals(item);
                return (
                  <View key={item.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{item.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        {item.stepsCount} steps • Width: {item.stepWidth} ft • Tread: {item.treadDepth}" • Riser: {item.riserHeight}"
                      </Text>
                      <Text style={{ fontSize: 11, color: activeThemeStyles.textSecondary.color, marginTop: 4 }}>
                        Granite Area: {stats.graniteArea.toFixed(1)} sqft (Stepper: {stats.stepperArea.toFixed(1)} + Lndg: {stats.roundaboutArea.toFixed(1)} [{item.roundabouts?.length || (item.roundaboutLength > 0 ? 1 : 0)} land] + Bdr: {(stats.stairsBorderArea + stats.roundaboutBorderArea).toFixed(1)})
                      </Text>
                      {item.riserTiles && (
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#D32F2F', marginTop: 2 }}>
                          Riser Tiles: {stats.tilesNeeded} tiles ({stats.boxesNeeded} boxes of 4x2)
                        </Text>
                      )}
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={[styles.listCardArea, { fontSize: 13, textAlign: 'right' }]}>
                        Granite: {stats.graniteArea.toFixed(1)} sqft
                      </Text>
                      {item.riserTiles && (
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#D32F2F', textAlign: 'right', marginTop: 2 }}>
                          Tiles: {stats.tilesNeeded} ({stats.boxesNeeded} bxs)
                        </Text>
                      )}
                      <TouchableOpacity onPress={() => handleDeleteStaircase(item.id)} style={[styles.deleteBtn, { marginTop: 6 }]}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No staircases added yet.</Text>
              </View>
            )}
          </View>
        )}

        {/* CLADDING SECTION */}
        {activeTab === 'cladding' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Wall Cladding Tiles</Text>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Cladding Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Front Wall, Pillar Clad"
                  placeholderTextColor="#718096"
                  value={claddingNameInput}
                  onChangeText={setCladdingNameInput}
                />
              </View>

              <View style={[styles.inputsRow, { marginBottom: 16 }]}>
                <Field
                  label="Length"
                  value={claddingLengthInput}
                  setValue={setCladdingLengthInput}
                  placeholder="e.g. 15"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Height"
                  value={claddingHeightInput}
                  setValue={setCladdingHeightInput}
                  placeholder="e.g. 6"
                  suffix="ft"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={handleAddCladding}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Wall Cladding</Text>
              </TouchableOpacity>
            </View>

            {/* Added Claddings List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Claddings List</Text>
            {claddings.length > 0 ? (
              claddings.map((item) => {
                const area = item.lengthFeet * item.heightFeet;
                return (
                  <View key={item.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{item.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        Length:{item.lengthFeet}' × Height:{item.heightFeet}'
                      </Text>
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={styles.listCardArea}>{area.toFixed(2)} sqft</Text>
                      <TouchableOpacity onPress={() => handleDeleteCladding(item.id)} style={styles.deleteBtn}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No claddings added yet.</Text>
              </View>
            )}
          </View>
        )}

        {/* PARKING SECTION */}
        {activeTab === 'parking' && (
          <View>
            <View style={[styles.card, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Parking Tiles</Text>

              <View style={styles.fieldContainer}>
                <Text style={[styles.fieldLabel, activeThemeStyles.textSecondary]}>Parking Area Name</Text>
                <TextInput
                  style={[styles.textInput, activeThemeStyles.inputBackground]}
                  placeholder="e.g. Front Yard, Garage"
                  placeholderTextColor="#718096"
                  value={parkingNameInput}
                  onChangeText={setParkingNameInput}
                />
              </View>

              <View style={styles.inputsRow}>
                <Field
                  label="Length"
                  value={parkingLengthInput}
                  setValue={setParkingLengthInput}
                  placeholder="e.g. 20"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
                <Field
                  label="Width"
                  value={parkingWidthInput}
                  setValue={setParkingWidthInput}
                  placeholder="e.g. 15"
                  themeStyles={activeThemeStyles}
                  style={{ flex: 1 }}
                />
              </View>

              <View style={styles.skirtingRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.skirtingTitle, activeThemeStyles.textPrimary]}>Add 10% Wastage</Text>
                  <Text style={[styles.skirtingDesc, activeThemeStyles.textSecondary]}>Applies to Parking Tiles area</Text>
                </View>
                <Switch
                  value={parkingWastageInput}
                  onValueChange={setParkingWastageInput}
                  trackColor={{ false: '#2D3748', true: '#D32F2F' }}
                  thumbColor={Platform.OS === 'android' ? (parkingWastageInput ? '#FFFFFF' : '#A0AEC0') : undefined}
                />
              </View>

              <TouchableOpacity style={styles.addBtn} onPress={handleAddParking}>
                <Ionicons name="add" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.addBtnText}>Add Parking Area</Text>
              </TouchableOpacity>
            </View>

            {/* Added Parkings List */}
            <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary, { marginTop: 12 }]}>Parking Areas List</Text>
            {parkings.length > 0 ? (
              parkings.map((item) => {
                let area = item.lengthFeet * item.widthFeet;
                if (item.wastage) {
                  area = area * 1.1;
                }
                return (
                  <View key={item.id} style={[styles.listCard, activeThemeStyles.card]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.listCardName, activeThemeStyles.textPrimary]}>{item.name}</Text>
                      <Text style={[styles.listCardDesc, activeThemeStyles.textSecondary]}>
                        Length:{item.lengthFeet}' × Width:{item.widthFeet}' {item.wastage ? '(+10% Wastage)' : ''}
                      </Text>
                    </View>
                    <View style={styles.listCardRight}>
                      <Text style={styles.listCardArea}>{area.toFixed(2)} sqft</Text>
                      <TouchableOpacity onPress={() => handleDeleteParking(item.id)} style={styles.deleteBtn}>
                        <Ionicons name="close" size={16} color="#FF5B80" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={[styles.emptyCard, activeThemeStyles.card]}>
                <Text style={[styles.emptyText, activeThemeStyles.textSecondary]}>No parking areas added yet.</Text>
              </View>
            )}
          </View>
        )}

        <Text style={{ textAlign: 'center', color: isDark ? '#A0AEC0' : '#718096', fontSize: 11, paddingVertical: 20 }}>
          {APP_VERSION}
        </Text>
      </ScrollView>

      <View style={[styles.floatingFooter, activeThemeStyles.footer]}>
        <View>
          <Text style={[styles.totalLabel, activeThemeStyles.textSecondary]}>Total Tiles Area</Text>
          <Text style={[styles.totalValue, activeThemeStyles.textPrimary]}>
            {calculateGrandTotal().toFixed(2)} sqft
          </Text>
          {getStaircaseTotals().graniteArea > 0 && (
            <Text style={{ fontSize: 10, fontWeight: '700', color: activeThemeStyles.textSecondary.color, marginTop: 2 }}>
              Granite: {getStaircaseTotals().graniteArea.toFixed(1)} sqft
            </Text>
          )}
        </View>
        <TouchableOpacity style={styles.shareBtn} onPress={handleSharePDF}>
          <Ionicons name="share-social" size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.shareBtnText}>Share PDF</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  headerLogo: {
    width: 170,
    height: 48,
    resizeMode: 'contain',
  },
  pageLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: '600',
    marginBottom: 2,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  clearButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 91, 128, 0.1)',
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
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  syncText: {
    fontSize: 11,
    color: '#718096',
  },
  tabContainer: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#161F30',
  },
  tabScroller: {
    paddingHorizontal: 24,
    gap: 8,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161F30',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  tabItemActive: {
    backgroundColor: '#D32F2F', // Brand Red accent for active tab
    borderColor: '#D32F2F',
  },
  tabText: {
    color: '#A0AEC0',
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  scrollContainer: {
    padding: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  subsectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 12,
  },
  skirtingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(211, 47, 47, 0.03)', // Light brand red background
    borderWidth: 1,
    borderColor: 'rgba(211, 47, 47, 0.15)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
  },
  skirtingTitle: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  skirtingDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  fieldContainer: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWithSuffix: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#2D3748',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 14,
  },
  suffixBox: {
    paddingHorizontal: 10,
    paddingVertical: 8.5,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: '#2D3748',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    justifyContent: 'center',
  },
  suffixText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  addBtn: {
    backgroundColor: '#D32F2F', // Brand Red accent
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  listCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  listCardName: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  listCardDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  listCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listCardArea: {
    color: '#D32F2F', // Brand Red
    fontSize: 14,
    fontWeight: 'bold',
    marginRight: 10,
  },
  deleteBtn: {
    padding: 4,
  },
  emptyCard: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    textAlign: 'center',
  },
  breakdownBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  breakdownLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  breakdownValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  breakdownTotalLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  breakdownTotalValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#D32F2F', // Brand Red
  },
  floatingFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 20,
  },
  totalLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  shareBtn: {
    backgroundColor: '#D32F2F', // Brand Red
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

const lightStyles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F7FAFC',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  textPrimary: {
    color: '#1A202C',
  },
  textSecondary: {
    color: '#718096',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  inputBackground: {
    backgroundColor: '#F7FAFC',
    color: '#1A202C',
    borderColor: '#E2E8F0',
  },
  suffixBox: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E0',
  },
  breakdownBox: {
    backgroundColor: '#F7FAFC',
    borderColor: '#E2E8F0',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
  },
});

const darkStyles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#0B0F19',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderColor: '#161F30',
  },
  textPrimary: {
    color: '#FFFFFF',
  },
  textSecondary: {
    color: '#A0AEC0',
  },
  card: {
    backgroundColor: '#161F30',
    borderColor: '#1E293B',
  },
  inputBackground: {
    backgroundColor: '#0B0F19',
    color: '#FFFFFF',
    borderColor: '#2D3748',
  },
  suffixBox: {
    backgroundColor: '#1E293B',
    borderColor: '#2D3748',
  },
  breakdownBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderColor: '#1E293B',
  },
  footer: {
    backgroundColor: '#0B0F19',
    borderTopColor: '#161F30',
  },
});
