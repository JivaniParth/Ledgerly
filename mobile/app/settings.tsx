import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BarChart3, ChevronRight, FileSpreadsheet, Trash2, User } from 'lucide-react-native';
import { useTheme, ThemeMode } from '../src/context/ThemeContext';
import { useAuth } from '../src/context/AuthContext';
import { useLedgerlyData } from '../src/context/LedgerlyDataContext';
import { ColorSwatches } from '../src/theme/colors';
import { formatCurrency } from '../src/lib/core';
import type { RecurringTransaction } from '../src/lib/core';

const INTERVALS: RecurringTransaction['interval_type'][] = ['Monthly', 'Weekly', 'Yearly', 'Daily'];

export default function SettingsScreen() {
  const { palette, theme, setTheme, expenseWalletColor, setExpenseWalletColor } = useTheme();
  const { user, biometricEnabled, toggleBiometric, logout, deleteAccount } = useAuth();
  const {
    forceShowPeopleTab,
    hasPeopleData,
    toggleShowPeopleTab,
    expenseCategories,
    incomeCategories,
    addCategory,
    deleteCategory,
    budgetGoals,
    upsertBudgetGoal,
    deleteBudgetGoal,
    savingsGoals,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    recurringTransactions,
    addRecurringTransaction,
    toggleRecurringTransaction,
    deleteRecurringTransaction,
    wipeAllData,
  } = useLedgerlyData();

  const [newExpCat, setNewExpCat] = useState('');
  const [newIncCat, setNewIncCat] = useState('');
  const [budgetCat, setBudgetCat] = useState('Overall');
  const [budgetLimit, setBudgetLimit] = useState(
    String(budgetGoals.find((b) => b.category.toLowerCase() === 'overall')?.limit_amount ?? '')
  );
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recInterval, setRecInterval] = useState<RecurringTransaction['interval_type']>('Monthly');

  const budgetCatChoices = ['Overall', ...expenseCategories];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scroll}
    >
      {/* Shortcuts */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Pressable onPress={() => router.push('/profile')} style={styles.navRow}>
          <User size={18} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: palette.text }}>Profile &amp; Account</Text>
            <Text style={{ fontSize: 11, color: palette.muted }}>{user?.email || 'Manage name & password'}</Text>
          </View>
          <ChevronRight size={16} color={palette.muted} />
        </Pressable>
        <Pressable onPress={() => router.push('/analytics')} style={[styles.navRow, styles.borderTop, { borderTopColor: palette.border }]}>
          <BarChart3 size={18} color={palette.success} />
          <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: palette.text }}>Analytics &amp; Insights</Text>
          <ChevronRight size={16} color={palette.muted} />
        </Pressable>
        <Pressable onPress={() => router.push('/import')} style={[styles.navRow, styles.borderTop, { borderTopColor: palette.border }]}>
          <FileSpreadsheet size={18} color={palette.warning} />
          <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: palette.text }}>Import Excel / CSV</Text>
          <ChevronRight size={16} color={palette.muted} />
        </Pressable>
      </View>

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

      {/* Categories CRUD */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Categories</Text>
        <Text style={{ fontSize: 11, color: palette.muted }}>Expense Categories (tap × to remove)</Text>
        <View style={styles.rowGap}>
          <TextInput
            placeholder="New expense category"
            placeholderTextColor={palette.muted}
            value={newExpCat}
            onChangeText={setNewExpCat}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              if (!newExpCat.trim()) return;
              await addCategory(newExpCat.trim(), 'expense');
              setNewExpCat('');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.saveText}>Add</Text>
          </Pressable>
        </View>
        <View style={styles.wrapRow}>
          {expenseCategories.map((c) => (
            <Pressable
              key={`exp-${c}`}
              onPress={() =>
                Alert.alert('Remove Category?', c, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => deleteCategory(c, 'expense') },
                ])
              }
              style={[styles.tagChip, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Text style={{ fontSize: 11, color: palette.text, fontWeight: '600' }}>{c} ×</Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ fontSize: 11, color: palette.muted, marginTop: 6 }}>Income Categories</Text>
        <View style={styles.rowGap}>
          <TextInput
            placeholder="New income category"
            placeholderTextColor={palette.muted}
            value={newIncCat}
            onChangeText={setNewIncCat}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              if (!newIncCat.trim()) return;
              await addCategory(newIncCat.trim(), 'income');
              setNewIncCat('');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.success }]}
          >
            <Text style={styles.saveText}>Add</Text>
          </Pressable>
        </View>
        <View style={styles.wrapRow}>
          {incomeCategories.map((c) => (
            <Pressable
              key={`inc-${c}`}
              onPress={() =>
                Alert.alert('Remove Category?', c, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => deleteCategory(c, 'income') },
                ])
              }
              style={[styles.tagChip, { backgroundColor: 'rgba(13,158,106,0.14)', borderColor: palette.success }]}
            >
              <Text style={{ fontSize: 11, color: palette.success, fontWeight: '600' }}>{c} ×</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Budget Caps CRUD */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Monthly Budget Caps</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChipRow}>
          {budgetCatChoices.map((c) => (
            <Pressable
              key={`bcat-${c}`}
              onPress={() => {
                setBudgetCat(c);
                const existing = budgetGoals.find((b) => b.category.toLowerCase() === c.toLowerCase());
                setBudgetLimit(existing ? String(existing.limit_amount) : '');
              }}
              style={[
                styles.tagChip,
                {
                  backgroundColor: budgetCat === c ? palette.primary : palette.card,
                  borderColor: budgetCat === c ? palette.primary : palette.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: budgetCat === c ? '#FFFFFF' : palette.text }}>
                {c}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.rowGap}>
          <TextInput
            placeholder={`${budgetCat} cap (₹)`}
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={budgetLimit}
            onChangeText={setBudgetLimit}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              const n = parseFloat(budgetLimit);
              if (isNaN(n) || n <= 0) return;
              await upsertBudgetGoal(budgetCat, Math.round(n * 100) / 100);
              Alert.alert('Saved', `${budgetCat} monthly cap updated.`);
            }}
            style={[styles.saveBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.saveText}>Set</Text>
          </Pressable>
        </View>
        {budgetGoals.map((b) => (
          <View key={`bg-${b.category}`} style={[styles.listRow, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>{b.category}</Text>
              <Text style={{ fontSize: 11, color: palette.muted }}>{formatCurrency(b.limit_amount)} / month</Text>
            </View>
            <Pressable onPress={() => deleteBudgetGoal(b.category)}>
              <Trash2 size={15} color={palette.danger} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Savings Goals CRUD */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Savings Goals ({savingsGoals.length})</Text>
        <TextInput
          placeholder="Goal Name (e.g. Emergency Fund)"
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
              await addSavingsGoal({ name: goalName.trim(), target_amount: Math.round(t * 100) / 100, current_amount: 0, category: 'Overall' });
              setGoalName('');
              setGoalTarget('');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.success }]}
          >
            <Text style={styles.saveText}>Add</Text>
          </Pressable>
        </View>
        {savingsGoals.map((sg) => (
          <View key={`sg-${sg.id}`} style={[styles.listRow, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>{sg.name}</Text>
              <Text style={{ fontSize: 11, color: palette.muted }}>
                {formatCurrency(sg.current_amount)} / {formatCurrency(sg.target_amount)}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                updateSavingsGoal({
                  ...sg,
                  current_amount: Math.round((sg.current_amount + 1000) * 100) / 100,
                })
              }
              style={[styles.miniBtn, { backgroundColor: 'rgba(13,158,106,0.16)' }]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: palette.success }}>+₹1k</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert('Delete Goal?', sg.name, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteSavingsGoal(sg.id) },
                ])
              }
            >
              <Trash2 size={15} color={palette.danger} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Recurring Bills & Subscriptions CRUD */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          Recurring Bills ({recurringTransactions.length})
        </Text>
        <TextInput
          placeholder="Bill Name (e.g. Rent, Netflix, Wi-Fi)"
          placeholderTextColor={palette.muted}
          value={recNotes}
          onChangeText={setRecNotes}
          style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
        />
        <View style={styles.rowGap}>
          <TextInput
            placeholder="Amount (₹)"
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={recAmount}
            onChangeText={setRecAmount}
            style={[styles.input, { flex: 1, backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
          />
          <Pressable
            onPress={async () => {
              const a = parseFloat(recAmount);
              if (!recNotes.trim() || isNaN(a) || a <= 0) return;
              const now = Date.now();
              await addRecurringTransaction({
                notes: recNotes.trim(),
                amount: Math.round(a * 100) / 100,
                type: 'PERSONAL_EXPENSE',
                source_wallet: 'EXPENSE_WALLET',
                category: 'Bills',
                interval_type: recInterval,
                last_applied_date: 0,
                next_due_date: now + 7 * 24 * 60 * 60 * 1000,
                is_active: true,
              });
              setRecNotes('');
              setRecAmount('');
            }}
            style={[styles.saveBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={styles.saveText}>Add</Text>
          </Pressable>
        </View>
        <View style={styles.rowGap}>
          {INTERVALS.map((iv) => (
            <Pressable
              key={iv}
              onPress={() => setRecInterval(iv)}
              style={[
                styles.chip,
                {
                  backgroundColor: recInterval === iv ? palette.primary : palette.card,
                  borderColor: recInterval === iv ? palette.primary : palette.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: recInterval === iv ? '#FFFFFF' : palette.text }}>
                {iv}
              </Text>
            </Pressable>
          ))}
        </View>
        {recurringTransactions.map((r) => (
          <View key={`rec-${r.id}`} style={[styles.listRow, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: r.is_active ? palette.text : palette.muted }}>
                {r.notes || r.category}
              </Text>
              <Text style={{ fontSize: 11, color: palette.muted }}>
                {formatCurrency(r.amount)} • {r.interval_type}
              </Text>
            </View>
            <Switch value={r.is_active} onValueChange={() => toggleRecurringTransaction(r)} />
            <Pressable onPress={() => deleteRecurringTransaction(r.id)}>
              <Trash2 size={15} color={palette.danger} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Legal */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Legal &amp; Support</Text>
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
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  borderTop: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hChipRow: { gap: 6 },
  chip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  tagChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  swatchRow: { flexDirection: 'row', gap: 10, paddingTop: 2 },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  linkRow: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  dangerBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
