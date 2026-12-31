import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutDashboard, Wallet, ReceiptText, Users } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { useLedgerlyData } from '../../src/context/LedgerlyDataContext';

export default function TabLayout() {
  const { user } = useAuth();
  const { palette, isDark } = useTheme();
  const { showPeopleTab } = useLedgerlyData();
  const insets = useSafeAreaInsets();

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  const bottomOffset = Math.max(insets.bottom, 12) + 8;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.muted,
        tabBarActiveBackgroundColor: isDark
          ? 'rgba(59, 130, 246, 0.18)'
          : 'rgba(1, 105, 233, 0.11)',
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: bottomOffset,
          height: 64,
          paddingHorizontal: 6,
          paddingTop: 0,
          paddingBottom: 0,
          borderRadius: 999,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: palette.border,
          borderTopColor: palette.border,
          elevation: 12,
          shadowColor: '#000000',
          shadowOpacity: isDark ? 0.45 : 0.14,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        },
        tabBarItemStyle: {
          borderRadius: 999,
          marginVertical: 6,
          marginHorizontal: 3,
          paddingVertical: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: -2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="wallets"
        options={{
          title: 'Wallets',
          tabBarIcon: ({ color, size }) => <Wallet size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => <ReceiptText size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: 'People',
          href: showPeopleTab ? '/(tabs)/people' : null,
          tabBarIcon: ({ color, size }) => <Users size={size - 4} color={color} />,
        }}
      />
    </Tabs>
  );
}
