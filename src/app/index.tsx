import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  useColorScheme,
  SafeAreaView,
  StatusBar,
  Platform,
  Image,
  ActivityIndicator,
  Modal,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { LOGO_BASE64 } from '../constants/logo';
import { saveGraniteSlabs, loadGraniteSlabs, saveHistorySnapshot } from '../lib/cloudSync';
import ProfileSelection from '../components/ProfileSelection';
import { APP_VERSION } from '../constants/version';

interface Slab {
  id: string;
  name: string;
  lengthInches: number;
  widthInches: number;
  areaSqFt: number;
}

const GRANITE_OPTIONS = [
  'Apple Green',
  'Bagera Black',
  'Bagera Brown',
  'Cut Size',
  'Katize',
  'Kholiwada',
  'Multi Tiger',
  'P White',
  'Paradeso',
  'Pearl Black',
  'Pearl Brown',
  'Rajasthan Black',
  'T Brown',
  'Taga 25mm',
  'Tiger',
  'Other',
];

const formatLengthInput = (text: string) => {
  let clean = text.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  if (parts.length > 2) {
    clean = parts[0] + '.' + parts.slice(1).join('');
  }
  const finalParts = clean.split('.');
  let integerPart = finalParts[0].slice(0, 3);
  let decimalPart = finalParts[1] !== undefined ? '.' + finalParts[1].slice(0, 2) : '';
  return integerPart + decimalPart;
};

const formatWidthInput = (text: string) => {
  let clean = text.replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  if (parts.length > 2) {
    clean = parts[0] + '.' + parts.slice(1).join('');
  }
  const finalParts = clean.split('.');
  let integerPart = finalParts[0].slice(0, 2);
  let decimalPart = finalParts[1] !== undefined ? '.' + finalParts[1].slice(0, 2) : '';
  return integerPart + decimalPart;
};

export default function GraniteScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const navigation = useNavigation();

  const [slabs, setSlabs] = useState<Slab[]>([]);
  const [nameInput, setNameInput] = useState('');
  const [lengthInput, setLengthInput] = useState('');
  const [widthInput, setWidthInput] = useState('');
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced'>('idle');
  const [initializing, setInitializing] = useState(true);

  // Edit and Custom Name states
  const [activeHistoryRecordId, setActiveHistoryRecordId] = useState<string | null>(null);
  const [showNamePicker, setShowNamePicker] = useState(false);
  const [isOtherSelected, setIsOtherSelected] = useState(false);
  const [customNameInput, setCustomNameInput] = useState('');

  // Local theme variables
  const cardBg = isDark ? '#161F30' : '#FFFFFF';
  const textPrimary = isDark ? '#FFFFFF' : '#1A202C';
  const textSecondary = isDark ? '#A0AEC0' : '#718096';
  const border = isDark ? '#1E293B' : '#E2E8F0';

  // Client measurement states
  const [clientName, setClientName] = useState('');
  const [clientInput, setClientInput] = useState('');
  const [measurementId, setMeasurementId] = useState('');
  const [isMeasuringStarted, setIsMeasuringStarted] = useState(false);

  // Success Toast state
  const [showToast, setShowToast] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-50)).current;
  const toastTimeoutRef = useRef<any>(null);

  const triggerSuccessToast = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    if (Platform.OS === 'web') {
      let toast = document.getElementById('success-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'success-toast';
        toast.style.position = 'absolute';
        toast.style.left = '0';
        toast.style.right = '0';
        toast.style.width = '220px';
        toast.style.margin = '0 auto';
        toast.style.backgroundColor = '#1B5E20';
        toast.style.color = '#FFFFFF';
        toast.style.padding = '10px 18px';
        toast.style.borderRadius = '30px';
        toast.style.fontSize = '14px';
        toast.style.fontWeight = 'bold';
        toast.style.display = 'flex';
        toast.style.alignItems = 'center';
        toast.style.justifyContent = 'center';
        toast.style.zIndex = '999999';
        toast.style.boxShadow = '0 3px 8px rgba(0,0,0,0.3)';
        toast.style.border = '1px solid #2E7D32';
        toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        toast.innerHTML = `<span style="margin-right: 6px; font-size: 16px;">✔</span> Successfully Added`;
        document.body.appendChild(toast);
      }

      // Calculate exact scroll top to stay pinned at visual top of mobile screen
      const scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      toast.style.top = (scrollTop + 30) + 'px';

      // Reset animation state
      toast.style.display = 'flex';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-20px)';

      // Trigger show animation
      setTimeout(() => {
        if (toast) {
          toast.style.opacity = '1';
          toast.style.transform = 'translateY(0px)';
        }
      }, 50);

      toastTimeoutRef.current = setTimeout(() => {
        if (toast) {
          toast.style.opacity = '0';
          toast.style.transform = 'translateY(-20px)';
          setTimeout(() => {
            // Hide element from pointer events after animation ends
            if (toast && toast.style.opacity === '0') {
              toast.style.display = 'none';
            }
          }, 300);
        }
      }, 1500);

    } else {
      setShowToast(true);
      fadeAnim.setValue(0);
      slideAnim.setValue(-50);
      
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
      ]).start();

      toastTimeoutRef.current = setTimeout(() => {
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: -50,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setShowToast(false);
        });
      }, 1500);
    }
  };

  const lengthRef = useRef<TextInput>(null);
  const widthRef = useRef<TextInput>(null);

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

  // Reload slabs and profile when tab becomes active/focused
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      initProfile();
    });
    return unsubscribe;
  }, [navigation]);

  // Load slabs on start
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
        // Load from local first for instant display
        const local = await AsyncStorage.getItem(`@granite_slabs_${pId}`);
        if (local) setSlabs(JSON.parse(local));
        // Then fetch from cloud and update
        const cloudSlabs = await loadGraniteSlabs(pId);
        if (cloudSlabs.length > 0) {
          setSlabs(cloudSlabs);
          await AsyncStorage.setItem(`@granite_slabs_${pId}`, JSON.stringify(cloudSlabs));
        }

        // Load client name & measurement ID
        const savedClient = await AsyncStorage.getItem(`@granite_client_name_${pId}`);
        const savedMId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`);
        const savedRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`);
        if (savedRecordId) {
          setActiveHistoryRecordId(savedRecordId);
        } else {
          setActiveHistoryRecordId(null);
        }

        if (savedClient) {
          setClientName(savedClient);
          setClientInput(savedClient);
          setMeasurementId(savedMId || '');
          setIsMeasuringStarted(true);
        } else {
          setClientName('');
          setClientInput('');
          setMeasurementId('');
          setIsMeasuringStarted(false);
        }
      }
    } catch (e) {
      console.error('Failed to init profile', e);
    } finally {
      setInitializing(false);
    }
  };

  const saveSlabs = async (updatedSlabs: Slab[]) => {
    try {
      setSlabs(updatedSlabs);
      // Always save locally first for crash safety
      const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
      await AsyncStorage.setItem(`@granite_slabs_${pId}`, JSON.stringify(updatedSlabs));
      // Legacy key for backward compat
      await AsyncStorage.setItem('@room_calc_granite_slabs', JSON.stringify(updatedSlabs));
      // Sync to cloud in background
      setSyncStatus('syncing');
      await saveGraniteSlabs(pId, updatedSlabs);
      setSyncStatus('synced');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (e) {
      console.error('Failed to save granite slabs', e);
      setSyncStatus('idle');
      showAlert('Error', 'Failed to save data.');
    }
  };

  const handleAddSlab = () => {
    const length = parseFloat(lengthInput);
    const width = parseFloat(widthInput);
    
    let resolvedName = nameInput;
    if (isOtherSelected) {
      resolvedName = customNameInput.trim();
    }
    const name = resolvedName || `Slab #${slabs.length + 1}`;

    if (isNaN(length) || length <= 0 || isNaN(width) || width <= 0) {
      showAlert('Invalid Dimensions', 'Please enter valid numbers greater than 0 for length and width.');
      return;
    }

    const area = Math.floor(((length * width) / 144) * 100 + 0.00001) / 100;
    const newSlab: Slab = {
      id: `slab_${Date.now()}`,
      name: name,
      lengthInches: length,
      widthInches: width,
      areaSqFt: area,
    };

    const updated = [...slabs, newSlab];
    saveSlabs(updated);

    // Clear inputs (keep the granite name so it continues for next slabs)
    setLengthInput('');
    setWidthInput('');

    // Refocus length input for next slab
    lengthRef.current?.focus();

    // Trigger success toast animation
    triggerSuccessToast();
  };

  const handleStartMeasurement = async () => {
    if (!clientInput.trim()) {
      showAlert('Client Name Required', 'Please enter a client name to start measurement.');
      return;
    }
    const trimmed = clientInput.trim();
    const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
    const uniqueId = `GM-${Math.floor(100000 + Math.random() * 900000)}`;

    setClientName(trimmed);
    setMeasurementId(uniqueId);
    setIsMeasuringStarted(true);
    setActiveHistoryRecordId(null);

    await AsyncStorage.setItem(`@granite_client_name_${pId}`, trimmed);
    await AsyncStorage.setItem(`@granite_measurement_id_${pId}`, uniqueId);
    await AsyncStorage.removeItem(`@active_history_record_id_${pId}`);
  };

  const handleNewClientReset = async () => {
    showAlert(
      'New Granite Session?',
      'This will save the current active slabs to history, then clear all slabs and start a new measurement session. Proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'New Session',
          style: 'destructive',
          onPress: async () => {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const mId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';

            if (slabs.length > 0) {
              try {
                let tilesState = {};
                try {
                  const localTiles = await AsyncStorage.getItem(`@tiles_state_${pId}`);
                  tilesState = localTiles ? JSON.parse(localTiles) : {};
                } catch (parseErr) {
                  console.error('Failed to parse local tiles:', parseErr);
                }
                const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
                await saveHistorySnapshot(pId, slabs, tilesState, clientName, mId, existingRecordId);
              } catch (err) {
                console.error('Auto-save history failed:', err);
              }
            }

            // Reset React State (guaranteed to run)
            setSlabs([]);
            setClientName('');
            setClientInput('');
            setIsMeasuringStarted(false);
            setActiveHistoryRecordId(null);

            try {
              await AsyncStorage.removeItem(`@granite_slabs_${pId}`);
              await AsyncStorage.removeItem(`@granite_client_name_${pId}`);
              await AsyncStorage.removeItem(`@granite_measurement_id_${pId}`);
              await AsyncStorage.removeItem(`@active_history_record_id_${pId}`);
            } catch (e) {
              console.error('Failed to clear AsyncStorage:', e);
            }
            await saveSlabs([]);
          },
        },
      ]
    );
  };

  const handleDeleteSlab = (id: string) => {
    showAlert('Delete Slab', 'Are you sure you want to delete this slab?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
            const mId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            const localTiles = await AsyncStorage.getItem(`@tiles_state_${pId}`);
            const tilesState = localTiles ? JSON.parse(localTiles) : {};
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            
            const updated = slabs.filter((s) => s.id !== id);
            await saveHistorySnapshot(pId, updated, tilesState, clientName, mId, existingRecordId);
            saveSlabs(updated);
          } catch (err) {
            console.error('Auto-save history failed:', err);
          }
        },
      },
    ]);
  };

  const handleSameAsLast = () => {
    if (slabs.length === 0) return;
    const lastSlab = slabs[slabs.length - 1];
    const area = lastSlab.areaSqFt;
    
    let resolvedName = nameInput;
    if (isOtherSelected) {
      resolvedName = customNameInput.trim();
    }
    const name = resolvedName || `Slab #${slabs.length + 1}`;
    
    const newSlab: Slab = {
      id: `slab_${Date.now()}`,
      name: name,
      lengthInches: lastSlab.lengthInches,
      widthInches: lastSlab.widthInches,
      areaSqFt: area,
    };
    
    const updated = [...slabs, newSlab];
    saveSlabs(updated);
    
    setLengthInput('');
    setWidthInput('');
    lengthRef.current?.focus();

    // Trigger success toast animation
    triggerSuccessToast();
  };

  const handleClearAll = () => {
    showAlert('Clear & Reset Session', 'This will delete all slabs in this list and clear the current client session. Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear & Reset',
        style: 'destructive',
        onPress: async () => {
          const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
          try {
            const mId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';
            let tilesState = {};
            try {
              const localTiles = await AsyncStorage.getItem(`@tiles_state_${pId}`);
              tilesState = localTiles ? JSON.parse(localTiles) : {};
            } catch (e) {
              console.error('Failed to parse tiles state:', e);
            }
            const existingRecordId = await AsyncStorage.getItem(`@active_history_record_id_${pId}`) || undefined;
            
            if (slabs.length > 0) {
              await saveHistorySnapshot(pId, slabs, tilesState, clientName, mId, existingRecordId);
            }
          } catch (err) {
            console.error('Clear session history save failed:', err);
          }

          // Reset React State (guaranteed to run)
          setSlabs([]);
          setClientName('');
          setClientInput('');
          setMeasurementId('');
          setIsMeasuringStarted(false);
          setActiveHistoryRecordId(null);
          setNameInput('');
          setCustomNameInput('');
          setIsOtherSelected(false);

          try {
            await AsyncStorage.removeItem(`@granite_slabs_${pId}`);
            await AsyncStorage.removeItem(`@granite_client_name_${pId}`);
            await AsyncStorage.removeItem(`@granite_measurement_id_${pId}`);
            await AsyncStorage.removeItem(`@active_history_record_id_${pId}`);
          } catch (e) {
            console.error('Failed to clear AsyncStorage:', e);
          }

          await saveSlabs([]);
        },
      },
    ]);
  };

  const calculateTotalArea = () => {
    const sum = slabs.reduce((sum, s) => sum + s.areaSqFt, 0);
    return Math.round(sum * 100) / 100;
  };

  // Instant calculated area for current inputs
  const getLiveArea = () => {
    const l = parseFloat(lengthInput);
    const w = parseFloat(widthInput);
    if (isNaN(l) || l <= 0 || isNaN(w) || w <= 0) return 0;
    return Math.floor(((l * w) / 144) * 100 + 0.00001) / 100;
  };

  const handleSharePDF = async () => {
    if (slabs.length === 0) {
      showAlert('Empty List', 'Please add some slabs before exporting a PDF.');
      return;
    }

    const pId = profileId || await AsyncStorage.getItem('@active_profile_id') || 'default';
    const mId = await AsyncStorage.getItem(`@granite_measurement_id_${pId}`) || '';

    const totalArea = calculateTotalArea();
    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const rows = slabs
      .map(
        (s, idx) => `
      <tr>
        <td style="width: 50px;">${idx + 1}</td>
        <td>${s.name}</td>
        <td>${s.lengthInches.toFixed(1)}"</td>
        <td>${s.widthInches.toFixed(1)}"</td>
        <td class="text-right">${s.areaSqFt.toFixed(2)} sqft</td>
      </tr>
    `
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Granite Measurement Report</title>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
        <style>
          body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #1A202C;
            margin: 40px;
            font-size: 14px;
            line-height: 1.5;
          }
          .header-branding {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #E2E8F0;
            padding-bottom: 20px;
            margin-bottom: 30px;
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
            margin-top: 5px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          th {
            background-color: #F7FAFC;
            font-weight: bold;
            text-align: left;
            padding: 12px;
            border-bottom: 2px solid #E2E8F0;
          }
          td {
            padding: 12px;
            border-bottom: 1px solid #E2E8F0;
          }
          .text-right {
            text-align: right;
          }
          .total-box {
            background-color: rgba(220, 38, 38, 0.03);
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 15px 25px;
            display: inline-block;
          }
          .total-label {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #718096;
            font-weight: bold;
          }
          .total-val {
            font-size: 20px;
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
              <div class="title">Granite Measurement Report</div>
              <div class="subtitle">Generated on ${dateStr} • Total Slabs: ${slabs.length}</div>
              ${clientName ? `<div style="font-size: 13px; font-weight: bold; margin-top: 4px; color: #1565C0;">Client: ${clientName}</div>` : ''}
              ${mId ? `<div style="font-size: 11px; font-weight: bold; color: #718096; margin-top: 2px;">Measurement ID: ${mId}</div>` : ''}
            </div>
          </div>

        <table>
          <thead>
            <tr>
              <th style="width: 50px;">#</th>
              <th>Granite Slab Description</th>
              <th>Length (Inches)</th>
              <th>Width (Inches)</th>
              <th class="text-right">Area (SqFt)</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

          <div style="text-align: right;">
            <div class="total-box">
              <div class="total-label">Grand Total Area</div>
              <div class="total-val">${totalArea.toFixed(2)} sqft</div>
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
              const pdfFile = new File([pdfBlob], 'Surface_ERP_Granite_Report.pdf', { type: 'application/pdf' });
              
              if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                await navigator.share({
                  files: [pdfFile],
                  title: 'Surface ERP Granite Report',
                  text: 'Here is the Granite Measurement Report from Surface ERP.'
                });
              } else {
                pdf.save('Surface_ERP_Granite_Report.pdf');
              }
            } catch (error) {
              console.error('Share error:', error);
              alert('Sharing not supported or failed. Downloading PDF file instead.');
              try {
                const pdf = new jsPDF('p', 'mm', 'a4');
                pdf.save('Surface_ERP_Granite_Report.pdf');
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
          dialogTitle: 'Share Granite Measurement Report',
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
          // Load slabs for this newly selected profile
          AsyncStorage.getItem(`@granite_slabs_${id}`).then((local) => {
            if (local) setSlabs(JSON.parse(local));
            else setSlabs([]);
          });
          loadGraniteSlabs(id).then((cloudSlabs) => {
            if (cloudSlabs.length > 0) setSlabs(cloudSlabs);
          });
        }}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* SUCCESS TOAST POPUP */}
      {showToast && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.toastContent}>
            <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.toastText}>Successfully Added</Text>
          </View>
        </Animated.View>
      )}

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
          {isMeasuringStarted && (
            <TouchableOpacity style={[styles.clearButton, { flexDirection: 'row', alignItems: 'center', gap: 4 }]} onPress={handleClearAll}>
              <Ionicons name="trash-outline" size={16} color="#FF5B80" />
              <Text style={{ color: '#FF5B80', fontSize: 13, fontWeight: 'bold' }}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!isMeasuringStarted ? (
          <View style={[styles.inputCard, activeThemeStyles.card, { padding: 24, marginTop: 12 }]}>
            <Ionicons name="create-outline" size={44} color="#D32F2F" style={{ alignSelf: 'center', marginBottom: 16 }} />
            <Text style={[styles.cardTitle, activeThemeStyles.textPrimary, { textAlign: 'center', fontSize: 18, marginBottom: 8 }]}>
              Start Granite Measurement
            </Text>
            <Text style={[styles.cardSubtitle, activeThemeStyles.textSecondary, { textAlign: 'center', marginBottom: 20, fontSize: 13, lineHeight: 18 }]}>
              Please enter the client's name to begin measuring slabs. This will help you track and share their specific reports.
            </Text>
            <View style={{ marginBottom: 20 }}>
              <Text style={[styles.inputLabel, activeThemeStyles.textSecondary]}>Client Name</Text>
              <TextInput
                style={[styles.textInput, activeThemeStyles.inputBackground]}
                placeholder="e.g. Skyline Tower"
                placeholderTextColor="#718096"
                value={clientInput}
                onChangeText={setClientInput}
                returnKeyType="done"
                enterKeyHint="done"
                onSubmitEditing={handleStartMeasurement}
              />
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={handleStartMeasurement}>
              <Text style={styles.addBtnText}>Start Measuring</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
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

            {/* Active Session Info Bar */}
            <View style={[styles.clientBar, activeThemeStyles.card]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.clientLabel, activeThemeStyles.textSecondary]}>Measuring For Client</Text>
                  {activeHistoryRecordId && (
                    <View style={{ backgroundColor: 'rgba(211, 47, 47, 0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 8, color: '#D32F2F', fontWeight: 'bold' }}>EDITING RECORD</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.clientNameValue, activeThemeStyles.textPrimary]} numberOfLines={1}>
                  {clientName}
                </Text>
                {measurementId ? (
                  <Text style={styles.measurementIdText}>ID: {measurementId}</Text>
                ) : null}
              </View>
              <TouchableOpacity style={styles.newClientBtn} onPress={handleNewClientReset}>
                <Ionicons name="refresh-outline" size={16} color="#D32F2F" style={{ marginRight: 4 }} />
                <Text style={styles.newClientBtnText}>New Client</Text>
              </TouchableOpacity>
            </View>

            {/* Input Form Card */}
            <View style={[styles.inputCard, activeThemeStyles.card]}>
              <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Add Slab Dimensions</Text>
              
              {/* Granite Name Dropdown */}
              <View style={{ marginBottom: 16 }}>
                <Text style={[styles.inputLabel, activeThemeStyles.textSecondary]}>Granite Slab Name / Type</Text>
                <TouchableOpacity
                  style={[styles.textInput, activeThemeStyles.inputBackground, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                  onPress={() => setShowNamePicker(true)}
                >
                  <Text style={{ color: nameInput ? textPrimary : '#718096', fontSize: 14 }}>
                    {nameInput || 'Select Granite Type'}
                  </Text>
                  <Ionicons name="chevron-down" size={18} color="#718096" />
                </TouchableOpacity>
              </View>

              {/* Custom Granite Input (Other) */}
              {isOtherSelected && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={[styles.inputLabel, activeThemeStyles.textSecondary]}>Enter Custom Granite Name</Text>
                  <TextInput
                    style={[styles.textInput, activeThemeStyles.inputBackground]}
                    placeholder="e.g. Aravali Drift, Custom Black"
                    placeholderTextColor="#718096"
                    value={customNameInput}
                    onChangeText={setCustomNameInput}
                    returnKeyType="next"
                    enterKeyHint="next"
                    onSubmitEditing={() => lengthRef.current?.focus()}
                  />
                </View>
              )}

              <View style={styles.inputsRow}>
                <View style={styles.inputFieldWrapper}>
                  <Text style={[styles.inputLabel, activeThemeStyles.textSecondary]}>Length (Inches)</Text>
                  <View style={styles.inputWithIconContainer}>
                    <TextInput
                      ref={lengthRef}
                      style={[styles.textInput, activeThemeStyles.inputBackground, { width: '100%', paddingRight: 44 }]}
                      keyboardType="decimal-pad"
                      placeholder="e.g. 60"
                      placeholderTextColor="#718096"
                      value={lengthInput}
                      onChangeText={(val) => setLengthInput(formatLengthInput(val))}
                      returnKeyType="next"
                      enterKeyHint="next"
                      onSubmitEditing={() => widthRef.current?.focus()}
                    />
                     <TouchableOpacity 
                      style={styles.inputIconButton}
                      onPress={() => widthRef.current?.focus()}
                      {...({ onMouseDown: (e: any) => e.preventDefault() } as any)}
                    >
                      <Ionicons name="arrow-forward" size={18} color="#D32F2F" />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.inputFieldWrapper}>
                  <Text style={[styles.inputLabel, activeThemeStyles.textSecondary]}>Width (Inches)</Text>
                  <View style={styles.inputWithIconContainer}>
                    <TextInput
                      ref={widthRef}
                      style={[styles.textInput, activeThemeStyles.inputBackground, { width: '100%', paddingRight: 44 }]}
                      keyboardType="decimal-pad"
                      placeholder="e.g. 30"
                      placeholderTextColor="#718096"
                      value={widthInput}
                      onChangeText={(val) => setWidthInput(formatWidthInput(val))}
                      returnKeyType="done"
                      enterKeyHint="done"
                      onSubmitEditing={handleAddSlab}
                    />
                     <TouchableOpacity 
                      style={styles.inputIconButton}
                      onPress={handleAddSlab}
                      {...({ onMouseDown: (e: any) => e.preventDefault() } as any)}
                    >
                      <Ionicons name="add" size={20} color="#D32F2F" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Live Preview Indicator */}
              {getLiveArea() > 0 && (
                <View style={styles.liveAreaContainer}>
                  <Text style={styles.liveAreaLabel}>Calculated Area:</Text>
                  <Text style={styles.liveAreaValue}>{getLiveArea().toFixed(2)} sqft</Text>
                </View>
              )}

          <View style={styles.buttonRow}>
            {slabs.length > 0 && (
              <TouchableOpacity 
                style={[styles.secondaryBtn, activeThemeStyles.secondaryBtn, { flex: 1, marginRight: 12 }]} 
                onPress={handleSameAsLast}
              >
                <Ionicons name="copy-outline" size={16} color="#D32F2F" style={{ marginRight: 6 }} />
                <Text style={[styles.secondaryBtnText, activeThemeStyles.secondaryBtnText]}>Same as last</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.addBtn, { flex: 1 }]} onPress={handleAddSlab}>
              <Ionicons name="add" size={20} color="#0B0F19" style={{ marginRight: 6 }} />
              <Text style={styles.addBtnText}>Add Slab</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* List Header */}
        <View style={styles.listHeaderRow}>
          <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary]}>
            Slabs List ({slabs.length})
          </Text>
        </View>

        {/* Slabs List */}
        {slabs.length > 0 ? (
          slabs.map((slab, idx) => (
            <View key={slab.id} style={[styles.slabCard, activeThemeStyles.card]}>
              <View style={styles.slabInfo}>
                <View style={[styles.slabIndexBg, activeThemeStyles.indexBg]}>
                  <Text style={[styles.slabIndexText, activeThemeStyles.textPrimary]}>#{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.slabNameText, activeThemeStyles.textPrimary]} numberOfLines={1}>
                    {slab.name}
                  </Text>
                  <Text style={[styles.slabDimensions, activeThemeStyles.textSecondary]}>
                    {slab.lengthInches.toFixed(1)}" × {slab.widthInches.toFixed(1)}"
                  </Text>
                </View>
              </View>
              <View style={styles.slabRight}>
                <Text style={styles.slabAreaText}>{slab.areaSqFt.toFixed(2)} sqft</Text>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDeleteSlab(slab.id)}
                >
                  <Ionicons name="close" size={18} color="#FF5B80" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={[styles.emptyContainer, activeThemeStyles.card]}>
            <Ionicons name="cube-outline" size={44} color={isDark ? '#2D3748' : '#CBD5E0'} style={{ marginBottom: 12 }} />
            <Text style={[styles.emptyTitle, activeThemeStyles.textPrimary]}>No Slabs Added Yet</Text>
            <Text style={[styles.emptySubtitle, activeThemeStyles.textSecondary]}>
              Enter slab name and dimensions in inches above, then click add to calculate slab area.
            </Text>
          </View>
        )}
          </>
        )}
        <Text style={{ textAlign: 'center', color: textSecondary, fontSize: 11, paddingVertical: 20 }}>
          {APP_VERSION}
        </Text>
      </ScrollView>

      {/* Floating Total Area & Share Bar */}
      {slabs.length > 0 && (
        <View style={[styles.floatingFooter, activeThemeStyles.footer]}>
          <View>
            <Text style={[styles.totalLabel, activeThemeStyles.textSecondary]}>Total Area</Text>
            <Text style={[styles.totalValue, activeThemeStyles.textPrimary]}>
              {calculateTotalArea().toFixed(2)} sqft
            </Text>
          </View>
          <TouchableOpacity style={styles.shareBtn} onPress={handleSharePDF}>
            <Ionicons name="share-social" size={20} color="#0B0F19" style={{ marginRight: 6 }} />
            <Text style={styles.shareBtnText}>Share PDF</Text>
          </TouchableOpacity>
        </View>
      )}
      {/* Granite Name Picker Modal */}
      <Modal visible={showNamePicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, maxHeight: '80%' }]}>
            <Text style={[styles.modalTitle, { color: textPrimary, marginBottom: 12 }]}>Select Granite Type</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {GRANITE_OPTIONS.map((opt) => {
                const isSelected = nameInput === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={{
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderColor: border,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                    onPress={() => {
                      setNameInput(opt);
                      if (opt === 'Other') {
                        setIsOtherSelected(true);
                      } else {
                        setIsOtherSelected(false);
                      }
                      setShowNamePicker(false);
                    }}
                  >
                    <Text style={{ fontSize: 15, color: isSelected ? '#D32F2F' : textPrimary, fontWeight: isSelected ? 'bold' : 'normal' }}>
                      {opt}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color="#D32F2F" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.modalBtn, styles.cancelBtn, { marginTop: 16, borderColor: border }]}
              onPress={() => setShowNamePicker(false)}
            >
              <Text style={[styles.cancelBtnText, { color: textSecondary }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toastContainer: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    top: Platform.OS === 'ios' ? 70 : 40,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B5E20',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#2E7D32',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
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
  scrollContainer: {
    padding: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  inputCard: {
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    marginBottom: 28,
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
  cardSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  inputFieldWrapper: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#2D3748',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  inputWithIconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  inputIconButton: {
    position: 'absolute',
    right: 12,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    zIndex: 10,
  },
  liveAreaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 16,
    paddingRight: 4,
  },
  liveAreaLabel: {
    color: '#718096',
    fontSize: 13,
    marginRight: 6,
  },
  liveAreaValue: {
    color: '#D32F2F', // Brand red accent
    fontSize: 15,
    fontWeight: 'bold',
  },
  addBtn: {
    backgroundColor: '#D32F2F', // Brand red accent
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  listHeaderRow: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  slabCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  slabInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  slabIndexBg: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginRight: 12,
  },
  slabIndexText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  slabNameText: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  slabDimensions: {
    fontSize: 12,
  },
  slabRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slabAreaText: {
    color: '#D32F2F', // Brand red
    fontSize: 15,
    fontWeight: 'bold',
    marginRight: 12,
  },
  deleteButton: {
    padding: 6,
  },
  emptyContainer: {
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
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
    backgroundColor: '#D32F2F', // Brand red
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
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1.5,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  clientBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  clientLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  clientNameValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  measurementIdText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#D32F2F',
    marginTop: 2,
  },
  newClientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(211, 47, 47, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  newClientBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D32F2F',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 24,
    padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  modalBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    borderWidth: 1.5,
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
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
  indexBg: {
    backgroundColor: '#E2E8F0',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  secondaryBtnText: {
    color: '#D32F2F',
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
  indexBg: {
    backgroundColor: '#1E293B',
  },
  footer: {
    backgroundColor: '#0B0F19',
    borderTopColor: '#161F30',
  },
  secondaryBtn: {
    backgroundColor: 'rgba(211, 47, 47, 0.05)',
    borderColor: '#D32F2F',
  },
  secondaryBtnText: {
    color: '#D32F2F',
  },
});
