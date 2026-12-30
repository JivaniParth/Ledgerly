import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme, ThemeMode } from '../src/context/ThemeContext';
import { useAuth } from '../src/context/AuthContext';
import { useLedgerlyData } from '../src/context/LedgerlyDataContext';
import { ColorSwatches } from '../src/theme/colors';
import { pickSpreadsheetForPreview } from '../src/lib/excelUtils';

export default function SettingsScreen() {
  const { palette, theme, setTheme, expenseWalletColor, setExpenseWalletColor } = useTheme();
  const { user, biometricEnabled, toggleBiometric, logout, deleteAccount } = useAuth();
  const {
    forceShowPeopleTab,
    hasPeopleData,
    toggleShowPeopleTab,
    budgetGoals,
    upsertBudgetGoal,
    savingsGoals,
    addSavingsGoal,
    wipeAllData,
  } = useLedgerlyData();

  const [overallLimit, setOverallLimit] = useState(
    String(budgetGoals.find((b) => b.category.toLowerCase() === 'overall')?.limit_amount ?? '')
  );
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scroll}
    >
      {/* Appearance */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Appearance</Text>
        <View style={styles.rowGap}>
          {(['dark', 'light', 'system'] as ThemeMode[]).map((m) => (
            <Pressable
              key={m}
              onPress={() => setTheme(m)}
              style={[
                styles.chip,
                {
                  backgroundColor: theme === m ? palette.primary : palette.card,
                  borderColor: theme === m ? palette.primary : palette.border,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme === m ? '#FFFFFF' : palette.text, textTransform: 'capitalize' }}>
                {m}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontSize: 11, color: palette.muted, marginTop: 4 }}>Expense Wallet Color</Text>
        <View style={styles.swatchRow}>
          {ColorSwatches.map((hex) => (
            <Pressable
              key={hex}
              onPress={() => setExpenseWalletColor(hex)}
              style={[
                styles.swatch,
                { backgroundColor: hex, borderWidth: expenseWalletColor === hex ? 3 : 0, borderColor: palette.text },
              ]}
            />
          ))}
        </View>
      </View>

      {/* Security & Navigation */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Security &amp; Navigation</Text>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>Biometric App Lock</Text>
            <Text style={{ fontSize: 11, color: palette.muted }}>Require Face ID / Fingerprint on open</Text>
          </View>
          <Switch
            value={biometricEnabled}
            onValueChange={async (val) => {
              const res = await toggleBiometric(val);
              if (!res.success && res.error) Alert.alert('Biometric Lock', res.error);
            }}
          />
        </View>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>Show People Tab</Text>
            <Text style={{ fontSize: 11, color: palette.muted }}>
              {hasPeopleData ? 'Auto-enabled because you have people/IOUs' : 'Keep hidden for solo use'}
            </Text>
          </View>
          <Switch
            value={forceShowPeopleTab || hasPeopleData}
            disabled={hasPeopleData}
            onValueChange={toggleShowPeopleTab}
          />
        </View>
      </View>

      {/* Overall Monthly Budget Cap */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Overall Monthly Budget (₹)</Text>
        <View style={styles.rowGap}>
          <TextInput
            placeholder="e.g. 25000"
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={overallLimit}
            onChangeText={setOverallLimit}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              const n = parseFloat(overallLimit);
              if (isNaN(n) || n <= 0) return;
              await upsertBudgetGoal('Overall', n);
              Alert.alert('Saved', 'Overall monthly budget updated.');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>
      </View>

      {/* Quick Add Savings Goal */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Savings Goals ({savingsGoals.length})</Text>
        <TextInput
          placeholder="Goal Name (e.g. Vacation)"
          placeholderTextColor={palette.muted}
          value={goalName}
          onChangeText={setGoalName}
          style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
        />
        <View style={styles.rowGap}>
          <TextInput
            placeholder="Target (₹)"
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={goalTarget}
            onChangeText={setGoalTarget}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              const t = parseFloat(goalTarget);
              if (!goalName.trim() || isNaN(t) || t <= 0) return;
              await addSavingsGoal({ name: goalName.trim(), target_amount: t, current_amount: 0, category: 'Overall' });
              setGoalName('');
              setGoalTarget('');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.success }]}
          >
            <Text style={styles.saveText}>Add</Text>
          </Pressable>
        </View>
      </View>

      {/* Data Tools & Legal */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Data &amp; Legal</Text>
        <Pressable
          onPress={async () => {
            const res = await pickSpreadsheetForPreview();
            if (res) Alert.alert('Spreadsheet Loaded', `${res.name}: ${res.rowCount} rows detected.`);
          }}
          style={[styles.linkRow, { borderColor: palette.border }]}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: palette.primary }}>Import Excel / CSV (Preview)</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/privacy')} style={[styles.linkRow, { borderColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Privacy Policy</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/terms')} style={[styles.linkRow, { borderColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Terms of Service</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://ledgerly.parthjivani.com/support')} style={[styles.linkRow, { borderColor: palette.border }]}>
          <Text style={{ fontSize: 13, color: palette.text }}>Help &amp; Support</Text>
        </Pressable>
      </View>

      {/* Account Actions */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.danger }]}>
        <Text style={[styles.sectionTitle, { color: palette.danger }]}>Account ({user?.email || 'Local'})</Text>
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
          style={[styles.dangerBtn, { backgroundColor: palette.card }]}
        >
          <Text style={{ color: palette.danger, fontWeight: '700', fontSize: 13 }}>Sign Out</Text>
        </Pressable>

        <Pressable
          onPress={() =>
            Alert.alert(
              'Permanently Delete Account?',
              'This permanently deletes your login and all synced cloud records. This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Account',
                  style: 'destructive',
                  onPress: async () => {
                    const res = await deleteAccount();
                    if (!res.success) {
                      Alert.alert('Deletion Error', res.error || 'Try again or contact support.');
                    } else {
                      router.replace('/(auth)/login');
                    }
                  },
                },
              ]
            )
          }
          style={[styles.dangerBtn, { backgroundColor: palette.danger }]}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Delete Account Permanently</Text>
        </Pressable>

        <Pressable
          onPress={() =>
            Alert.alert('Clear Local Cache?', 'Removes local SQLite rows (cloud data stays safe).', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear Local', style: 'destructive', onPress: wipeAllData },
            ])
          }
          style={{ alignItems: 'center', paddingVertical: 6 }}
        >
          <Text style={{ fontSize: 12, color: palette.muted }}>Clear Local Cache Only</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chip: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  swatchRow: { flexDirection: 'row', gap: 10, paddingTop: 2 },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  linkRow: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  dangerBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
