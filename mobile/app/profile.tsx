import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../src/context/ThemeContext';
import { useAuth } from '../src/context/AuthContext';

export default function ProfileScreen() {
  const { palette } = useTheme();
  const { user, userName, updateDisplayName, updatePassword, logout, deleteAccount } = useAuth();

  const [nameInput, setNameInput] = useState(userName);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const initials = (userName || user?.email || 'U').slice(0, 1).toUpperCase();

  const handleSaveName = async () => {
    setSavingName(true);
    const res = await updateDisplayName(nameInput);
    setSavingName(false);
    Alert.alert(res.success ? 'Updated' : 'Error', res.success ? 'Display name saved.' : res.error || 'Failed to update name.');
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setSavingPwd(true);
    const res = await updatePassword(newPassword);
    setSavingPwd(false);
    if (res.success) {
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Updated', 'Your password has been changed.');
    } else {
      Alert.alert('Error', res.error || 'Could not update password.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scroll}
    >
      {/* Avatar & Identity */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border, alignItems: 'center' }]}>
        <View style={[styles.avatar, { backgroundColor: palette.primary }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={{ fontSize: 18, fontWeight: '800', color: palette.text }}>{userName}</Text>
        <Text style={{ fontSize: 12, color: palette.muted }}>{user?.email || 'Offline Session'}</Text>
      </View>

      {/* Display Name */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Display Name</Text>
        <TextInput
          placeholder="Your Name"
          placeholderTextColor={palette.muted}
          value={nameInput}
          onChangeText={setNameInput}
          style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={savingName}
          onPress={handleSaveName}
          style={[styles.primaryBtn, { backgroundColor: palette.primary, opacity: savingName ? 0.6 : 1 }]}
        >
          <Text style={styles.btnText}>{savingName ? 'Saving...' : 'Save Name'}</Text>
        </Pressable>
      </View>

      {/* Change Password */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Change Password</Text>
        <TextInput
          placeholder="New Password (min 6 chars)"
          placeholderTextColor={palette.muted}
          secureTextEntry
          value={newPassword}
          onChangeText={setNewPassword}
          style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
        />
        <TextInput
          placeholder="Confirm New Password"
          placeholderTextColor={palette.muted}
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={savingPwd}
          onPress={handleChangePassword}
          style={[styles.primaryBtn, { backgroundColor: palette.success, opacity: savingPwd ? 0.6 : 1 }]}
        >
          <Text style={styles.btnText}>{savingPwd ? 'Updating...' : 'Update Password'}</Text>
        </Pressable>
      </View>

      {/* Legal & Account Actions */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Privacy &amp; Support</Text>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/privacy')} style={[styles.linkRow, { borderTopColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Privacy Policy</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/terms')} style={[styles.linkRow, { borderTopColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Terms of Service</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/delete-account')} style={[styles.linkRow, { borderTopColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Web Account Deletion Page</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/support')} style={[styles.linkRow, { borderTopColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Contact Support</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.danger }]}>
        <Pressable
          onPress={() =>
            Alert.alert('Sign Out?', 'Local offline records on this device will be cleared.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Sign Out',
                style: 'destructive',
                onPress: async () => {
                  await logout();
                  router.replace('/(auth)/login');
                },
              },
            ])
          }
          style={[styles.primaryBtn, { backgroundColor: palette.card }]}
        >
          <Text style={{ color: palette.danger, fontWeight: '700', fontSize: 13 }}>Sign Out</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            Alert.alert(
              'Permanently Delete Account?',
              'Deletes your login and all synced cloud records permanently.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Forever',
                  style: 'destructive',
                  onPress: async () => {
                    const res = await deleteAccount();
                    if (!res.success) {
                      Alert.alert('Deletion Error', res.error || 'Try again or use the web deletion link.');
                    } else {
                      router.replace('/(auth)/login');
                    }
                  },
                },
              ]
            )
          }
          style={[styles.primaryBtn, { backgroundColor: palette.danger }]}
        >
          <Text style={styles.btnText}>Delete Account Permanently</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  avatar: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  primaryBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  linkRow: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
