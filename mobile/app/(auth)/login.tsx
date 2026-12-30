import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';

export default function LoginScreen() {
  const { palette } = useTheme();
  const { login, signup, resetPassword } = useAuth();

  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || password.length < 6) {
      setMessage({ type: 'error', text: 'Enter a valid email and password (6+ characters).' });
      return;
    }
    setSubmitting(true);
    setMessage(null);
    const res = isSignup
      ? await signup(email.trim(), password, name.trim())
      : await login(email.trim(), password);
    setSubmitting(false);

    if (!res.success) {
      setMessage({ type: 'error', text: res.error || 'Authentication failed.' });
      return;
    }
    if (isSignup) {
      setMessage({ type: 'info', text: 'Account created! Please verify your email or sign in.' });
      setIsSignup(false);
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setMessage({ type: 'error', text: 'Enter your email address first to reset your password.' });
      return;
    }
    const res = await resetPassword(email.trim());
    setMessage(
      res.success
        ? { type: 'info', text: 'Password reset link sent to your email.' }
        : { type: 'error', text: res.error || 'Could not send reset email.' }
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <View style={[styles.logoBadge, { backgroundColor: palette.primary }]}>
              <Text style={styles.logoText}>L</Text>
            </View>
            <Text style={[styles.title, { color: palette.text }]}>Ledgerly</Text>
            <Text style={[styles.subtitle, { color: palette.muted }]}>
              Personal Finance • Offline-First • Synced
            </Text>

            <View style={[styles.tabs, { backgroundColor: palette.card }]}>
              <Pressable
                style={[styles.tab, !isSignup && { backgroundColor: palette.surface }]}
                onPress={() => setIsSignup(false)}
              >
                <Text style={[styles.tabLabel, { color: !isSignup ? palette.text : palette.muted }]}>
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tab, isSignup && { backgroundColor: palette.surface }]}
                onPress={() => setIsSignup(true)}
              >
                <Text style={[styles.tabLabel, { color: isSignup ? palette.text : palette.muted }]}>
                  Create Account
                </Text>
              </Pressable>
            </View>

            {message && (
              <View
                style={[
                  styles.alert,
                  {
                    borderColor: message.type === 'error' ? palette.danger : palette.success,
                  },
                ]}
              >
                <Text
                  style={{
                    color: message.type === 'error' ? palette.danger : palette.success,
                    fontSize: 12,
                  }}
                >
                  {message.text}
                </Text>
              </View>
            )}

            {isSignup && (
              <TextInput
                placeholder="Display Name"
                placeholderTextColor={palette.muted}
                value={name}
                onChangeText={setName}
                style={[
                  styles.input,
                  { backgroundColor: palette.card, borderColor: palette.border, color: palette.text },
                ]}
              />
            )}

            <TextInput
              placeholder="Email Address"
              placeholderTextColor={palette.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              style={[
                styles.input,
                { backgroundColor: palette.card, borderColor: palette.border, color: palette.text },
              ]}
            />

            <TextInput
              placeholder="Password (min 6 characters)"
              placeholderTextColor={palette.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={[
                styles.input,
                { backgroundColor: palette.card, borderColor: palette.border, color: palette.text },
              ]}
            />

            {!isSignup && (
              <Pressable onPress={handleForgot} style={styles.forgot}>
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '600' }}>
                  Forgot password?
                </Text>
              </Pressable>
            )}

            <Pressable
              disabled={submitting}
              onPress={handleSubmit}
              style={[
                styles.submitBtn,
                { backgroundColor: palette.primary, opacity: submitting ? 0.6 : 1 },
              ]}
            >
              <Text style={styles.submitText}>
                {submitting ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
              </Text>
            </Pressable>

            <View style={styles.legalRow}>
              <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/privacy')}>
                <Text style={[styles.legalLink, { color: palette.muted }]}>Privacy</Text>
              </Pressable>
              <Text style={{ color: palette.muted }}>•</Text>
              <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/terms')}>
                <Text style={[styles.legalLink, { color: palette.muted }]}>Terms</Text>
              </Pressable>
              <Text style={{ color: palette.muted }}>•</Text>
              <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/support')}>
                <Text style={[styles.legalLink, { color: palette.muted }]}>Support</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 24, gap: 12 },
  logoBadge: { width: 52, height: 52, borderRadius: 16, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 12, textAlign: 'center', marginBottom: 4 },
  tabs: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  tabLabel: { fontSize: 13, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 10 },
  forgot: { alignSelf: 'flex-end' },
  submitBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  legalRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 8 },
  legalLink: { fontSize: 11, fontWeight: '500' },
});
