import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  useColorScheme,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from 'expo-router';
import Svg, { Circle, G } from 'react-native-svg';

import {
  getAllProfiles,
  loadHistorySnapshots,
  getSnapshotTimestamp,
  type HistorySnapshot,
} from '../lib/cloudSync';
import { ADMIN_PROFILE_ID } from '../lib/demoData';
import { APP_VERSION } from '../constants/version';

const SEGMENT_COLORS = [
  '#FF5B80', // Vibrant Pink-Red
  '#3182CE', // Royal Blue
  '#319795', // Teal
  '#D69E2E', // Mustard Gold
  '#805AD5', // Purple
  '#DD6B20', // Bright Orange
  '#38A169', // Forest Green
  '#4FD1C5', // Light Turquoise
  '#F687B3', // Pastel Pink
  '#4299E1', // Sky Blue
  '#E2E8F0', // Light Gray
];

export default function ProgressScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const navigation = useNavigation();

  // Profile context
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>('');
  const [initializing, setInitializing] = useState(true);

  // Lock status
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  // Data logs
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);

  // Reload when page is focused
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      initProfile();
    });
    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    initProfile();
  }, []);

  const initProfile = async () => {
    try {
      const pId = await AsyncStorage.getItem('@active_profile_id');
      const pName = await AsyncStorage.getItem('@active_profile_name');
      setProfileId(pId);
      setProfileName(pName || pId || '');

      // Check if unlocked previously
      const tempUnlock = await AsyncStorage.getItem('@admin_unlocked_temp');
      
      if (pId === ADMIN_PROFILE_ID || tempUnlock === 'true') {
        setIsUnlocked(true);
        if (pId) {
          fetchReportData();
        }
      } else {
        setIsUnlocked(false);
      }
    } catch (e) {
      console.error('Failed to init profile in Progress', e);
    } finally {
      setInitializing(false);
    }
  };

  const handleUnlock = async () => {
    if (passwordInput === 'admin123') {
      setIsUnlocked(true);
      setPasswordError(false);
      setPasswordInput('');
      await AsyncStorage.setItem('@admin_unlocked_temp', 'true');
      fetchReportData();
    } else {
      setPasswordError(true);
      if (Platform.OS === 'web') {
        window.alert('Incorrect admin password. Access denied.');
      } else {
        Alert.alert('Access Denied', 'Incorrect admin password.');
      }
    }
  };

  const fetchReportData = async () => {
    setLoadingLogs(true);
    try {
      const allProfiles = await getAllProfiles();
      setProfiles(allProfiles);
      
      const logs: any[] = [];
      for (const prof of allProfiles) {
        const snapshots = await loadHistorySnapshots(prof.id);
        snapshots.forEach((snap) => {
          logs.push({
            ...snap,
            workerId: prof.id,
            workerName: prof.name,
          });
        });
      }

      // Sort logs by date desc
      logs.sort((a, b) => getSnapshotTimestamp(b) - getSnapshotTimestamp(a));

      setHistoryLogs(logs);
    } catch (e) {
      console.error('Failed to fetch logs', e);
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleLockSignOut = async () => {
    await AsyncStorage.removeItem('@active_profile_id');
    await AsyncStorage.removeItem('@active_profile_name');
    await AsyncStorage.removeItem('@admin_unlocked_temp');
    setProfileId(null);
    setProfileName('');
    setIsUnlocked(false);
  };

  // Compile calculations
  const stats = useMemo(() => {
    let totalSlabsCount = 0;
    let totalAreaMeasured = 0;
    
    // User breakdown
    const userSummary: Record<string, { name: string; slabs: number; area: number }> = {};
    profiles.forEach((p) => {
      userSummary[p.id] = { name: p.name, slabs: 0, area: 0 };
    });

    // Granite types breakdown
    const graniteSummary: Record<string, number> = {};

    // Date ranges setups
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Start of this week (Sunday)
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());
    
    // Start of this month
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    let todaySlabsCount = 0;
    let todayAreaMeasured = 0;
    let weekSlabsCount = 0;
    let weekAreaMeasured = 0;
    let monthSlabsCount = 0;
    let monthAreaMeasured = 0;

    // Monthly historical performance
    const monthlyHistoryMap: Record<string, { monthKey: string; monthName: string; year: number; monthNum: number; slabs: number; area: number }> = {};

    historyLogs.forEach((log) => {
      const slabsList = log.granite_slabs || [];
      const workerId = log.workerId;
      const slabsCount = slabsList.length;
      
      totalSlabsCount += slabsCount;

      const logDate = new Date(getSnapshotTimestamp(log));

      if (!userSummary[workerId]) {
        userSummary[workerId] = { name: log.workerName || workerId, slabs: 0, area: 0 };
      }

      let logArea = 0;
      slabsList.forEach((s: any) => {
        totalAreaMeasured += s.areaSqFt;
        logArea += s.areaSqFt;
        userSummary[workerId].slabs += 1;
        userSummary[workerId].area += s.areaSqFt;

        const gName = s.name || 'Unlabeled';
        graniteSummary[gName] = (graniteSummary[gName] || 0) + s.areaSqFt;
      });

      // Filter by date ranges
      if (logDate >= startOfToday) {
        todaySlabsCount += slabsCount;
        todayAreaMeasured += logArea;
      }
      if (logDate >= startOfWeek) {
        weekSlabsCount += slabsCount;
        weekAreaMeasured += logArea;
      }
      if (logDate >= startOfMonth) {
        monthSlabsCount += slabsCount;
        monthAreaMeasured += logArea;
      }

      // Group by Month/Year
      const year = logDate.getFullYear();
      const monthNum = logDate.getMonth();
      const monthName = logDate.toLocaleString('default', { month: 'long' });
      const monthKey = `${year}-${String(monthNum + 1).padStart(2, '0')}`;

      if (!monthlyHistoryMap[monthKey]) {
        monthlyHistoryMap[monthKey] = {
          monthKey,
          monthName: `${monthName} ${year}`,
          year,
          monthNum,
          slabs: 0,
          area: 0
        };
      }
      monthlyHistoryMap[monthKey].slabs += slabsCount;
      monthlyHistoryMap[monthKey].area += logArea;
    });

    // Sort users by area desc
    const sortedUsers = Object.entries(userSummary)
      .map(([id, info]) => ({ id, ...info }))
      .sort((a, b) => b.area - a.area);

    // Sort granites by area desc
    const sortedGranites = Object.entries(graniteSummary)
      .map(([name, area]) => ({ name, area }))
      .sort((a, b) => b.area - a.area);

    const maxUserArea = sortedUsers.length > 0 ? sortedUsers[0].area : 1;

    // Convert monthlyHistoryMap to sorted array
    const sortedMonthlyHistory = Object.values(monthlyHistoryMap)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    // Compile pie chart segments
    const chartSegments = sortedGranites.slice(0, 8).map((g, idx) => {
      const pct = totalAreaMeasured > 0 ? Math.round((g.area / totalAreaMeasured) * 100) : 0;
      return {
        label: g.name,
        value: g.area,
        percent: pct,
        color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
      };
    });

    // If there are more than 8, group the rest into 'Others'
    if (sortedGranites.length > 8) {
      const otherArea = sortedGranites.slice(8).reduce((sum, g) => sum + g.area, 0);
      const otherPct = totalAreaMeasured > 0 ? Math.round((otherArea / totalAreaMeasured) * 100) : 0;
      if (otherArea > 0) {
        chartSegments.push({
          label: 'Others',
          value: otherArea,
          percent: otherPct,
          color: SEGMENT_COLORS[SEGMENT_COLORS.length - 1],
        });
      }
    }

    return {
      totalSlabs: totalSlabsCount,
      totalArea: totalAreaMeasured,
      todaySlabs: todaySlabsCount,
      todayArea: todayAreaMeasured,
      weekSlabs: weekSlabsCount,
      weekArea: weekAreaMeasured,
      monthSlabs: monthSlabsCount,
      monthArea: monthAreaMeasured,
      monthlyHistory: sortedMonthlyHistory,
      users: sortedUsers,
      granites: sortedGranites,
      maxUserArea,
      chartData: chartSegments,
    };
  }, [profiles, historyLogs]);

  // Donut SVG params
  const radius = 35;
  const strokeWidth = 12;
  const size = 110;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius; // ~219.91

  const activeThemeStyles = isDark ? darkStyles : lightStyles;
  const cardBg = isDark ? '#161F30' : '#FFFFFF';
  const textPrimary = isDark ? '#FFFFFF' : '#1A202C';
  const textSecondary = isDark ? '#A0AEC0' : '#718096';
  const border = isDark ? '#1E293B' : '#E2E8F0';

  if (initializing) {
    return (
      <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#D32F2F" />
      </SafeAreaView>
    );
  }

  // Lock Screen view
  if (!isUnlocked) {
    return (
      <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <View style={styles.lockContainer}>
          <View style={styles.lockIconBg}>
            <Ionicons name="lock-closed" size={32} color="#D32F2F" />
          </View>
          <Text style={[styles.lockTitle, activeThemeStyles.textPrimary]}>Admin Dashboard Restricted</Text>
          <Text style={[styles.lockDesc, activeThemeStyles.textSecondary]}>
            This section contains company-wide analytics and progress reports. Please enter the Admin Passcode to unlock.
          </Text>

          <View style={styles.lockInputContainer}>
            <TextInput
              style={[
                styles.lockInput,
                activeThemeStyles.inputBackground,
                passwordError && { borderColor: '#E53E3E' },
              ]}
              placeholder="Enter Admin Passcode"
              placeholderTextColor="#718096"
              secureTextEntry
              value={passwordInput}
              onChangeText={(text) => {
                setPasswordInput(text);
                if (passwordError) setPasswordError(false);
              }}
              returnKeyType="done"
              onSubmitEditing={handleUnlock}
            />
            <TouchableOpacity style={styles.unlockBtn} onPress={handleUnlock}>
              <Text style={styles.unlockBtnText}>Unlock Dashboard</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.switchProfileBtn} onPress={handleLockSignOut}>
            <Ionicons name="person-circle-outline" size={16} color="#718096" style={{ marginRight: 6 }} />
            <Text style={styles.switchProfileBtnText}>Switch Profile</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Render Dashboard
  return (
    <SafeAreaView style={[styles.safeArea, activeThemeStyles.safeArea]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header Panel */}
      <View style={[styles.headerContainer, activeThemeStyles.borderBottom]}>
        <View>
          <Text style={[styles.headerTitle, activeThemeStyles.textPrimary]}>Progress Report</Text>
          <Text style={{ fontSize: 11, color: '#D32F2F', fontWeight: 'bold', marginTop: 2 }}>ADMIN ACCESS</Text>
        </View>
        <View style={styles.headerRight}>
          {profileName ? (
            <View style={styles.profileChip}>
              <Ionicons name="person-circle-outline" size={14} color="#D32F2F" />
              <Text style={styles.profileChipText}>{profileName}</Text>
            </View>
          ) : null}
          <TouchableOpacity 
            style={styles.refreshButton} 
            onPress={fetchReportData}
            disabled={loadingLogs}
          >
            {loadingLogs ? (
              <ActivityIndicator size="small" color="#D32F2F" />
            ) : (
              <Ionicons name="refresh-outline" size={20} color="#FF5B80" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {loadingLogs && historyLogs.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={{ color: textSecondary, marginTop: 12, fontSize: 14 }}>Compiling measurements database...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          
          {/* 2x2 Grid of Summary Metrics */}
          <View style={styles.gridRow}>
            <View style={[styles.gridCard, activeThemeStyles.card]}>
              <Text style={[styles.cardSubText, activeThemeStyles.textSecondary]}>Today's Measuring</Text>
              <Text style={[styles.cardMainText, { color: '#38A169' }]}>
                {stats.todayArea.toFixed(1)} <Text style={{ fontSize: 11, fontWeight: 'normal', color: textSecondary }}>sqft</Text>
              </Text>
              <Text style={{ fontSize: 10, color: textSecondary, marginTop: 4 }}>{stats.todaySlabs} slabs</Text>
            </View>
            <View style={[styles.gridCard, activeThemeStyles.card]}>
              <Text style={[styles.cardSubText, activeThemeStyles.textSecondary]}>This Week</Text>
              <Text style={[styles.cardMainText, { color: '#3182CE' }]}>
                {stats.weekArea.toFixed(1)} <Text style={{ fontSize: 11, fontWeight: 'normal', color: textSecondary }}>sqft</Text>
              </Text>
              <Text style={{ fontSize: 10, color: textSecondary, marginTop: 4 }}>{stats.weekSlabs} slabs</Text>
            </View>
          </View>

          <View style={[styles.gridRow, { marginTop: 12 }]}>
            <View style={[styles.gridCard, activeThemeStyles.card]}>
              <Text style={[styles.cardSubText, activeThemeStyles.textSecondary]}>This Month</Text>
              <Text style={[styles.cardMainText, { color: '#D69E2E' }]}>
                {stats.monthArea.toFixed(1)} <Text style={{ fontSize: 11, fontWeight: 'normal', color: textSecondary }}>sqft</Text>
              </Text>
              <Text style={{ fontSize: 10, color: textSecondary, marginTop: 4 }}>{stats.monthSlabs} slabs</Text>
            </View>
            <View style={[styles.gridCard, activeThemeStyles.card]}>
              <Text style={[styles.cardSubText, activeThemeStyles.textSecondary]}>All-Time Total</Text>
              <Text style={[styles.cardMainText, { color: '#D32F2F' }]}>
                {stats.totalArea.toFixed(1)} <Text style={{ fontSize: 11, fontWeight: 'normal', color: textSecondary }}>sqft</Text>
              </Text>
              <Text style={{ fontSize: 10, color: textSecondary, marginTop: 4 }}>{stats.totalSlabs} slabs</Text>
            </View>
          </View>

          {/* Pie Chart Card */}
          <View style={[styles.card, activeThemeStyles.card]}>
            <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Granite Distribution</Text>
            <Text style={[styles.cardDesc, activeThemeStyles.textSecondary]}>Which granite has been measured the most (by sqft)</Text>
            
            <View style={styles.chartLayout}>
              <View style={styles.chartWrapper}>
                <Svg width={size} height={size}>
                  <G transform={`rotate(-90 ${center} ${center})`}>
                    {(() => {
                      let accumulatedPercent = 0;
                      return stats.chartData.map((item, idx) => {
                        const strokeDashoffset = circumference - (item.percent / 100) * circumference;
                        const rotation = (accumulatedPercent / 100) * 360;
                        accumulatedPercent += item.percent;
                        return (
                          <Circle
                            key={idx}
                            cx={center}
                            cy={center}
                            r={radius}
                            stroke={item.color}
                            strokeWidth={strokeWidth}
                            strokeDasharray={`${circumference} ${circumference}`}
                            strokeDashoffset={strokeDashoffset}
                            transform={`rotate(${rotation} ${center} ${center})`}
                            fill="transparent"
                          />
                        );
                      });
                    })()}
                    {stats.chartData.length === 0 && (
                      <Circle
                        cx={center}
                        cy={center}
                        r={radius}
                        stroke={isDark ? '#2D3748' : '#E2E8F0'}
                        strokeWidth={strokeWidth}
                        fill="transparent"
                      />
                    )}
                  </G>
                </Svg>
                <View style={styles.chartTextOverlay}>
                  <Text style={[styles.chartOverlayVal, activeThemeStyles.textPrimary]}>{stats.totalSlabs}</Text>
                  <Text style={{ fontSize: 9, color: textSecondary }}>Slabs</Text>
                </View>
              </View>

              {/* Legend List */}
              <View style={styles.legendContainer}>
                {stats.chartData.length === 0 ? (
                  <Text style={{ color: textSecondary, fontSize: 12 }}>No granite measurements synced yet.</Text>
                ) : (
                  stats.chartData.map((item, idx) => (
                    <View key={idx} style={styles.legendItem}>
                      <View style={[styles.legendIndicator, { backgroundColor: item.color }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.legendLabel, activeThemeStyles.textPrimary]} numberOfLines={1}>
                          {item.label}
                        </Text>
                        <Text style={{ fontSize: 10, color: textSecondary }}>
                          {item.value.toFixed(1)} sqft ({item.percent}%)
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          </View>

          {/* User Rankings List */}
          <View style={[styles.card, activeThemeStyles.card]}>
            <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>User Measurements</Text>
            <Text style={[styles.cardDesc, activeThemeStyles.textSecondary]}>Total area measured by each worker</Text>

            <View style={{ marginTop: 12 }}>
              {stats.users.map((u) => {
                const fillRatio = stats.totalArea > 0 ? u.area / stats.maxUserArea : 0;
                return (
                  <View key={u.id} style={styles.userRow}>
                    <View style={styles.userInfoRow}>
                      <Text style={[styles.userNameText, activeThemeStyles.textPrimary]}>{u.name}</Text>
                      <Text style={[styles.userMetricsText, activeThemeStyles.textSecondary]}>
                        {u.area.toFixed(1)} sqft ({u.slabs} slabs)
                      </Text>
                    </View>
                    {/* Custom progress bar */}
                    <View style={[styles.progressBarBg, { backgroundColor: isDark ? '#1A2436' : '#EDF2F7' }]}>
                      <View 
                        style={[
                          styles.progressBarFill, 
                          { 
                            width: `${Math.max(4, fillRatio * 100)}%`,
                            backgroundColor: '#D32F2F' 
                          }
                        ]} 
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Monthly Performance History */}
          <View style={[styles.card, activeThemeStyles.card]}>
            <Text style={[styles.cardTitle, activeThemeStyles.textPrimary]}>Monthly Performance History</Text>
            <Text style={[styles.cardDesc, activeThemeStyles.textSecondary]}>Historical breakdown of monthly records</Text>

            <View style={{ marginTop: 12 }}>
              {stats.monthlyHistory.length === 0 ? (
                <Text style={{ color: textSecondary, fontSize: 12 }}>No historical monthly records available yet.</Text>
              ) : (
                stats.monthlyHistory.map((item) => (
                  <View key={item.monthKey} style={[styles.monthlyHistoryRow, { borderBottomWidth: 1, borderColor: border, paddingBottom: 10, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                    <View style={styles.monthlyHistoryInfo}>
                      <Text style={[styles.monthlyNameText, activeThemeStyles.textPrimary]}>{item.monthName}</Text>
                      <Text style={[styles.monthlyMetricsText, activeThemeStyles.textSecondary]}>
                        {item.slabs} slabs measured
                      </Text>
                    </View>
                    <Text style={[styles.monthlyAreaText, { color: '#D32F2F', fontWeight: 'bold', fontSize: 14 }]}>{item.area.toFixed(1)} sqft</Text>
                  </View>
                ))
              )}
            </View>
          </View>

          {/* Recent Logs List */}
          <Text style={[styles.sectionTitle, activeThemeStyles.textPrimary]}>Recent Activity logs ({historyLogs.length})</Text>
          {historyLogs.length === 0 ? (
            <View style={[styles.emptyCard, activeThemeStyles.card]}>
              <Ionicons name="receipt-outline" size={32} color={textSecondary} style={{ marginBottom: 8 }} />
              <Text style={{ color: textSecondary, fontSize: 13 }}>No recent activity records registered.</Text>
            </View>
          ) : (
            historyLogs.slice(0, 15).map((log) => {
              const logSlabs = log.granite_slabs || [];
              const logSlabsArea = logSlabs.reduce((sum: number, s: any) => sum + s.areaSqFt, 0);
              
              return (
                <View key={log.id} style={[styles.logCard, activeThemeStyles.card]}>
                  <View style={[styles.logCardLeft, { backgroundColor: isDark ? 'rgba(211, 47, 47, 0.15)' : 'rgba(211, 47, 47, 0.08)' }]}>
                    <Text style={styles.logAvatarText}>
                      {(log.workerName || log.workerId).charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.logTitleText, activeThemeStyles.textPrimary]} numberOfLines={1}>
                      {log.clientName ? `Client: ${log.clientName}` : 'Unnamed Calc'}
                    </Text>
                    <Text style={{ fontSize: 11, color: textSecondary, marginBottom: 2 }}>
                      Measured by: {log.workerName || log.workerId}
                    </Text>
                    <Text style={{ fontSize: 11, color: textSecondary }}>
                      {log.formattedDate || log.id}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.logCardArea}>{logSlabsArea.toFixed(1)} sqft</Text>
                    <Text style={{ fontSize: 10, color: textSecondary }}>{logSlabs.length} slabs</Text>
                  </View>
                </View>
              );
            })
          )}

          <Text style={{ textAlign: 'center', color: textSecondary, fontSize: 11, paddingVertical: 16 }}>
            {APP_VERSION}
          </Text>
        </ScrollView>
      )}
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
  refreshButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 91, 128, 0.1)',
  },
  scrollContainer: { padding: 24, paddingBottom: 40 },
  summaryRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
  },
  monthlyHistoryRow: {
    paddingVertical: 12,
  },
  monthlyHistoryInfo: {
    flex: 1,
  },
  monthlyNameText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  monthlyMetricsText: {
    fontSize: 12,
    marginTop: 2,
  },
  monthlyAreaText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  cardMainText: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 6,
  },
  cardSubText: {
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  cardDesc: {
    fontSize: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  chartLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  chartWrapper: {
    position: 'relative',
    width: 110,
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartTextOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartOverlayVal: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  legendContainer: {
    flex: 1,
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  userRow: {
    marginBottom: 16,
  },
  userInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  userNameText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  userMetricsText: {
    fontSize: 11,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 12,
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderStyle: 'dashed',
  },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  logCardLeft: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logAvatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  logTitleText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  logCardArea: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#D32F2F',
  },

  // Lock overlay layout
  lockContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  lockIconBg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(211, 47, 47, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  lockTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  lockDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 28,
  },
  lockInputContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 32,
  },
  lockInput: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
  },
  unlockBtn: {
    backgroundColor: '#D32F2F',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  switchProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchProfileBtnText: {
    color: '#718096',
    fontSize: 13,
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
});
