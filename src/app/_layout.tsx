import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useColorScheme } from 'react-native';
import { Tabs } from 'expo-router';
import Head from 'expo-router/head';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : DefaultTheme;

  const isIOSWeb = Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <ThemeProvider value={theme}>
      <Head>
        <title>Surface ERP</title>
      </Head>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: isDark ? '#0B0F19' : '#FFFFFF',
            borderTopColor: isDark ? '#1E293B' : '#E2E8F0',
            ...(Platform.OS === 'web' ? {
              height: isIOSWeb ? 84 : 64,
              paddingBottom: isIOSWeb ? 22 : 10,
              paddingTop: 10,
            } : {}),
          },
          tabBarActiveTintColor: '#D32F2F',
          tabBarInactiveTintColor: '#A0AEC0',
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Granite',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "cube" : "cube-outline"} size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="tiles"
          options={{
            title: 'Tiles',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "grid" : "grid-outline"} size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="view3d"
          options={{
            title: '3D View',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "eye" : "eye-outline"} size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "archive" : "archive-outline"} size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: 'Progress',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? "pie-chart" : "pie-chart-outline"} size={22} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            href: null,
          }}
        />
      </Tabs>
    </ThemeProvider>
  );
}
