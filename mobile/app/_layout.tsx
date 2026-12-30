import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { LedgerlyDataProvider } from '../src/context/LedgerlyDataContext';

const RootGate: React.FC = () => {
  const { palette, isDark } = useTheme();
  const { loading, user, isLocked, unlockWithBiometric, logout } = useAuth();

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={palette.primary} />
        <Text style={[styles.subText, { color: palette.muted }]}>Loading Ledgerly...</Text>
      </View>
    );
  }

  if (user && isLocked) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg, padding: 24 }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ShieldCheck size={48} color={palette.primary} />
        <Text style={[styles.lockTitle, { color: palette.text }]}>Ledgerly is Locked</Text>
        <Text style={[styles.subText, { color: palette.muted, textAlign: 'center' }]}>
          Verify your identity with Face ID or Fingerprint to view your finances.
        </Text>
        <Pressable
          style={[styles.btn, { backgroundColor: palette.primary }]}
          onPress={() => {
            unlockWithBiometric().catch(() => {});
          }}
        >
          <Text style={styles.btnText}>Unlock Ledgerly</Text>
        </Pressable>
        <Pressable style={styles.linkBtn} onPress={() => logout().catch(() => {})}>
          <Text style={{ color: palette.danger, fontSize: 13, fontWeight: '600' }}>Sign Out</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen
          name="entry"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Log Transaction',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: true,
            title: 'Settings',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
          }}
        />
        <Stack.Screen
          name="analytics"
          options={{
            headerShown: true,
            title: 'Analytics & Insights',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
          }}
        />
        <Stack.Screen
          name="profile"
          options={{
            headerShown: true,
            title: 'Profile & Account',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
          }}
        />
        <Stack.Screen
          name="import"
          options={{
            headerShown: true,
            title: 'Import Excel / CSV',
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
          }}
        />
      </Stack>
    </>
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <LedgerlyDataProvider>
            <RootGate />
          </LedgerlyDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  lockTitle: { fontSize: 22, fontWeight: '700', marginTop: 8 },
  subText: { fontSize: 13 },
  btn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 12 },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  linkBtn: { padding: 10, marginTop: 4 },
});
