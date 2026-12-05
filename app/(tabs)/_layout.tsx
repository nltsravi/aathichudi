import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../src/context/AppContext';

export default function TabLayout() {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();

  const isAndroid = Platform.OS === 'android';

  // Bottom inset from navigation bars (Samsung 3-button nav ~48dp, gesture pill ~16-24dp, iOS ~34dp)
  const bottomInset = Math.max(insets.bottom, 0);

  // Top padding inside the tab bar
  const paddingTop = 6;

  // Content height for icons, text, and item vertical spacing
  const contentHeight = isAndroid ? 54 : 50;

  // Bottom padding ensures labels sit comfortably above the navigation bar / gesture bar
  const paddingBottom = bottomInset > 0
    ? bottomInset + (isAndroid ? 4 : 2)
    : (isAndroid ? 8 : 10);

  // Total tab bar height including navigation insets
  const tabBarHeight = contentHeight + paddingTop + paddingBottom;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarHideOnKeyboard: isAndroid,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.tabBarBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: tabBarHeight,
          paddingTop,
          paddingBottom,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
        },
        tabBarItemStyle: {
          paddingHorizontal: 0,
          paddingVertical: 2,
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarLabelStyle: {
          fontSize: isAndroid ? 10.5 : 11,
          fontWeight: '600',
          lineHeight: isAndroid ? 14 : undefined,
          includeFontPadding: false,
          textAlign: 'center',
        },
        tabBarIconStyle: {
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'முகப்பு',
          tabBarLabel: 'முகப்பு',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="poets"
        options={{
          title: 'புலவர்கள்',
          tabBarLabel: 'புலவர்கள்',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'book' : 'book-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'தேடல்',
          tabBarLabel: 'தேடல்',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'search' : 'search-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'விருப்பங்கள்',
          tabBarLabel: 'விருப்பங்கள்',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'heart' : 'heart-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'அமைப்புகள்',
          tabBarLabel: 'அமைப்புகள்',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'settings' : 'settings-outline'} size={22} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
