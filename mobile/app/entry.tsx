import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useTheme } from '../src/context/ThemeContext';
import { useLedgerlyData } from '../src/context/LedgerlyDataContext';
import {
  convertAmountToWords,
  evaluateMathExpression,
  parseQuickTextEntry,
} from '../src/lib/core';
import type { TransactionDirection, WalletType } from '../src/lib/core';

type EntryMode = 'expense' | 'income' | 'wallet_transfer' | 'borrow_lend';

export default function EntryModal() {
  const { palette } = useTheme();
  const {
    expenseCategories,
    incomeCategories,
    familyMembers,
    contacts,
    creditCards,
    customWallets,
    expenseBalance,
    addTransaction,
  } = useLedgerlyData();

  const [mode, setMode] = useState<EntryMode>('expense');
  const [quickText, setQuickText] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState(expenseCategories[0] || 'Groceries');
  const [wallet, setWallet] = useState<WalletType>('EXPENSE_WALLET');
  const [cardId, setCardId] = useState<number | null>(creditCards[0]?.id ?? null);
  const [customWalletId, setCustomWalletId] = useState<number | null>(customWallets[0]?.id ?? null);
  const [forFamilyId, setForFamilyId] = useState<number | null>(null);
  const [isSplit, setIsSplit] = useState(false);
  const [splitParticipantKeys, setSplitParticipantKeys] = useState<string[]>([]);
  const [blDirection, setBlDirection] = useState<TransactionDirection>('LENT');
  const [selectedContactId, setSelectedContactId] = useState<number | null>(contacts[0]?.id ?? null);
  const [saving, setSaving] = useState(false);

  const splitParticipants = [
    ...contacts.map((c) => ({ key: `C:${c.id}`, label: c.name, contactId: c.id, familyId: null as number | null })),
    ...familyMembers.map((fm) => ({ key: `F:${fm.id}`, label: `${fm.name} (${fm.relationship})`, contactId: null as number | null, familyId: fm.id })),
  ];

  const toggleSplitParticipant = (key: string) => {
    setSplitParticipantKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const evalStr = evaluateMathExpression(amountInput) || amountInput.replace(/,/g, '').trim();
  const numericAmt = parseFloat(evalStr);
  const isValidAmt = !isNaN(numericAmt) && numericAmt > 0 && isFinite(numericAmt);

  const applyQuickText = () => {
    const parsed = parseQuickTextEntry(quickText, expenseCategories, incomeCategories);
    if (!parsed) {
      Alert.alert('Quick Text', 'Include an amount, e.g. "250 lunch" or "1200 petrol card".');
      return;
    }
    setAmountInput(parsed.amount);
    setMode(parsed.type === 'PERSONAL_INCOME' ? 'income' : 'expense');
    if (parsed.categoryHint) setCategory(parsed.categoryHint);
    if (parsed.walletHint) setWallet(parsed.walletHint);
    if (parsed.notes) setNotes(parsed.notes);
  };

  const handleSave = async () => {
    if (!isValidAmt) {
      Alert.alert('Invalid Amount', 'Please enter a valid positive number or math expression.');
      return;
    }
    const cleanAmount = Math.round(numericAmt * 100) / 100;
    setSaving(true);
    try {
      if (mode === 'expense') {
        const selectedSplits = isSplit
          ? splitParticipants.filter((p) => splitParticipantKeys.includes(p.key))
          : [];
        if (isSplit && selectedSplits.length === 0) {
          Alert.alert('Split Participants', 'Select at least one person to split this expense with.');
          return;
        }
        const shareAmt =
          selectedSplits.length > 0
            ? Math.round((cleanAmount / (selectedSplits.length + 1)) * 100) / 100
            : 0;
        const splitsPayload = selectedSplits.map((p) => ({
          amount: shareAmt,
          contact_id: p.contactId,
          family_member_id: p.familyId,
          is_settled: false,
        }));

        await addTransaction(
          {
            amount: cleanAmount,
            date: Date.now(),
            notes: notes.trim(),
            type: forFamilyId ? 'FAMILY_TRANSFER' : 'PERSONAL_EXPENSE',
            source_wallet: wallet,
            direction: forFamilyId ? 'GIVEN_TO_THEM' : null,
            family_member_id: forFamilyId,
            category,
            credit_card_id: wallet === 'CREDIT_CARD' ? cardId : null,
            custom_wallet_id: wallet === 'TEMPORARY_WALLET' ? customWalletId : null,
          },
          splitsPayload.length > 0 ? splitsPayload : undefined
        );
      } else if (mode === 'income') {
        await addTransaction({
          amount: cleanAmount,
          date: Date.now(),
          notes: notes.trim(),
          type: forFamilyId ? 'FAMILY_TRANSFER' : 'PERSONAL_INCOME',
          source_wallet: wallet === 'CREDIT_CARD' ? 'EXPENSE_WALLET' : wallet,
          direction: forFamilyId ? 'RECEIVED_FROM_THEM' : null,
          family_member_id: forFamilyId,
          category,
          custom_wallet_id: wallet === 'TEMPORARY_WALLET' ? customWalletId : null,
        });
      } else if (mode === 'wallet_transfer') {
        await addTransaction({
          amount: cleanAmount,
          date: Date.now(),
          notes: notes.trim() || 'Transfer to Savings',
          type: 'WALLET_TRANSFER',
          source_wallet: 'EXPENSE_WALLET',
          destination_wallet: 'SAVINGS_WALLET',
          category: 'Other',
        });
      } else {
        await addTransaction({
          amount: cleanAmount,
          date: Date.now(),
          notes: notes.trim(),
          type: 'BORROW_LEND',
          source_wallet: wallet,
          direction: blDirection,
          contact_id: selectedContactId,
          category: 'Other',
        });
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  const activeCategories = mode === 'income' ? incomeCategories : expenseCategories;

  return (
    <KeyboardAvoidingView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* 2 Primary Tabs + Compact More */}
        <View style={[styles.modeBar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {[
            { id: 'expense' as EntryMode, label: 'Expense' },
            { id: 'income' as EntryMode, label: 'Income' },
            { id: 'wallet_transfer' as EntryMode, label: 'Transfer' },
            { id: 'borrow_lend' as EntryMode, label: 'IOU' },
          ].map((m) => (
            <Pressable
              key={m.id}
              onPress={() => {
                setMode(m.id);
                if (m.id === 'income') {
                  setCategory(incomeCategories[0] || 'Salary');
                  if (wallet === 'CREDIT_CARD') setWallet('EXPENSE_WALLET');
                  setIsSplit(false);
                }
                if (m.id === 'expense') {
                  setCategory(expenseCategories[0] || 'Groceries');
                  if (wallet === 'SAVINGS_WALLET') setWallet('EXPENSE_WALLET');
                }
              }}
              style={[
                styles.modeBtn,
                mode === m.id && {
                  backgroundColor:
                    m.id === 'expense'
                      ? palette.danger
                      : m.id === 'income'
                      ? palette.success
                      : palette.primary,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: mode === m.id ? '#FFFFFF' : palette.muted }}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Quick Text Bar */}
        {(mode === 'expense' || mode === 'income') && (
          <View style={[styles.quickBar, { backgroundColor: palette.surface, borderColor: palette.primary }]}>
            <Sparkles size={15} color={palette.primary} />
            <TextInput
              placeholder='Quick text: "250 lunch" or "1200 petrol card"'
              placeholderTextColor={palette.muted}
              value={quickText}
              onChangeText={setQuickText}
              onSubmitEditing={applyQuickText}
              style={[styles.quickInput, { color: palette.text }]}
            />
            <Pressable onPress={applyQuickText} style={[styles.fillBtn, { backgroundColor: palette.primary }]}>
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>Fill</Text>
            </Pressable>
          </View>
        )}

        {/* Amount + Live Math + Words */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.muted }]}>Amount (₹ or math like 120+45*2)</Text>
          <TextInput
            placeholder="0.00"
            placeholderTextColor={palette.muted}
            keyboardType="default"
            value={amountInput}
            onChangeText={setAmountInput}
            style={[styles.amountInput, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
          />
          {isValidAmt && (
            <Text style={{ fontSize: 11, color: palette.muted }}>
              = ₹{numericAmt.toFixed(2)} • {convertAmountToWords(numericAmt)}
            </Text>
          )}
          {mode === 'expense' && wallet === 'EXPENSE_WALLET' && isValidAmt && numericAmt > expenseBalance && (
            <Text style={{ fontSize: 11, color: palette.warning, fontWeight: '600' }}>
              Overdraft warning: exceeds Expense Wallet balance (₹{expenseBalance.toFixed(2)}).
            </Text>
          )}
        </View>

        {/* Categories */}
        {(mode === 'expense' || mode === 'income') && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.muted }]}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {activeCategories.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setCategory(c)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: category === c ? palette.primary : palette.surface,
                      borderColor: category === c ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: category === c ? '#FFFFFF' : palette.text }}>
                    {c}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Wallet Selector */}
        {mode !== 'wallet_transfer' && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.muted }]}>Wallet</Text>
            <View style={styles.rowGap}>
              {[
                { key: 'EXPENSE_WALLET' as WalletType, label: 'Expense' },
                ...(mode === 'expense'
                  ? [{ key: 'CREDIT_CARD' as WalletType, label: 'Credit Card' }]
                  : [{ key: 'SAVINGS_WALLET' as WalletType, label: 'Savings' }]),
                { key: 'TEMPORARY_WALLET' as WalletType, label: 'Sub-Wallet' },
              ].map((w) => (
                <Pressable
                  key={w.key}
                  onPress={() => setWallet(w.key)}
                  style={[
                    styles.flexChip,
                    {
                      backgroundColor: wallet === w.key ? palette.primary : palette.surface,
                      borderColor: wallet === w.key ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '600', color: wallet === w.key ? '#FFFFFF' : palette.text }}>
                    {w.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {wallet === 'CREDIT_CARD' && mode === 'expense' && creditCards.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { marginTop: 6 }]}>
                {creditCards.map((cc) => (
                  <Pressable
                    key={cc.id}
                    onPress={() => setCardId(cc.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: cardId === cc.id ? cc.color || palette.secondary : palette.surface,
                        borderColor: cardId === cc.id ? cc.color || palette.secondary : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: cardId === cc.id ? '#FFFFFF' : palette.text }}>
                      {cc.card_name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {wallet === 'TEMPORARY_WALLET' && customWallets.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { marginTop: 6 }]}>
                {customWallets.map((cw) => (
                  <Pressable
                    key={cw.id}
                    onPress={() => setCustomWalletId(cw.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: customWalletId === cw.id ? cw.color || palette.primary : palette.surface,
                        borderColor: customWalletId === cw.id ? cw.color || palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: customWalletId === cw.id ? '#FFFFFF' : palette.text }}>
                      {cw.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {/* Optional Family Support Selector (Mutual exclusivity with Split) */}
        {(mode === 'expense' || mode === 'income') && familyMembers.length > 0 && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.muted }]}>
              {mode === 'expense' ? 'For (Family Support — optional, non-debt)' : 'From (Family Support — optional)'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                onPress={() => setForFamilyId(null)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: forFamilyId === null ? palette.card : palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, color: palette.text, fontWeight: '600' }}>Personal</Text>
              </Pressable>
              {familyMembers.map((fm) => (
                <Pressable
                  key={fm.id}
                  onPress={() => {
                    setForFamilyId(fm.id);
                    if (isSplit) setIsSplit(false);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: forFamilyId === fm.id ? '#7C3AED' : palette.surface,
                      borderColor: forFamilyId === fm.id ? '#7C3AED' : palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, color: forFamilyId === fm.id ? '#FFFFFF' : palette.text, fontWeight: '600' }}>
                    {fm.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Split Bill Exclusivity Toggle */}
        {mode === 'expense' && (
          <View style={{ gap: 8 }}>
            <View style={[styles.toggleRow, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>Split this expense</Text>
                <Text style={{ fontSize: 11, color: palette.muted }}>
                  {forFamilyId
                    ? 'Disabled while Family Support is selected (non-debt).'
                    : splitParticipants.length === 0
                    ? 'Add a contact or family member in People first.'
                    : 'Mutually exclusive with Family Support (equal split).'}
                </Text>
              </View>
              <Switch
                value={isSplit}
                disabled={Boolean(forFamilyId) || splitParticipants.length === 0}
                onValueChange={(val) => {
                  setIsSplit(val);
                  if (val) setForFamilyId(null);
                  else setSplitParticipantKeys([]);
                }}
              />
            </View>
            {isSplit && splitParticipants.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {splitParticipants.map((p) => {
                  const selected = splitParticipantKeys.includes(p.key);
                  return (
                    <Pressable
                      key={p.key}
                      onPress={() => toggleSplitParticipant(p.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? palette.primary : palette.surface,
                          borderColor: selected ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '600', color: selected ? '#FFFFFF' : palette.text }}>
                        {selected ? `✓ ${p.label}` : p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            {isSplit && splitParticipantKeys.length > 0 && isValidAmt && (
              <Text style={{ fontSize: 11, color: palette.muted }}>
                Each person owes ₹{(Math.round((numericAmt / (splitParticipantKeys.length + 1)) * 100) / 100).toFixed(2)} (split equally among {splitParticipantKeys.length + 1} people including you).
              </Text>
            )}
          </View>
        )}

        {/* Borrow / Lend Direction */}
        {mode === 'borrow_lend' && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.muted }]}>Direction</Text>
            <View style={styles.rowGap}>
              {(['LENT', 'BORROWED'] as TransactionDirection[]).map((dir) => (
                <Pressable
                  key={dir}
                  onPress={() => setBlDirection(dir)}
                  style={[
                    styles.flexChip,
                    {
                      backgroundColor: blDirection === dir ? palette.primary : palette.surface,
                      borderColor: blDirection === dir ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: blDirection === dir ? '#FFFFFF' : palette.text }}>
                    {dir === 'LENT' ? 'I Lent' : 'I Borrowed'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {contacts.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chipRow, { marginTop: 8 }]}>
                {contacts.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedContactId(c.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selectedContactId === c.id ? palette.primary : palette.surface,
                        borderColor: selectedContactId === c.id ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, color: selectedContactId === c.id ? '#FFFFFF' : palette.text, fontWeight: '600' }}>
                      {c.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.muted }]}>Notes</Text>
          <TextInput
            placeholder="Optional description..."
            placeholderTextColor={palette.muted}
            value={notes}
            onChangeText={setNotes}
            style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
          />
        </View>

        <Pressable
          disabled={saving}
          onPress={handleSave}
          style={[styles.saveBtn, { backgroundColor: palette.primary, opacity: saving ? 0.6 : 1 }]}
        >
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Transaction'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  modeBar: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4 },
  modeBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  quickBar: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  quickInput: { flex: 1, fontSize: 13 },
  fillBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  field: { gap: 6 },
  label: { fontSize: 12, fontWeight: '600' },
  amountInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 22, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  rowGap: { flexDirection: 'row', gap: 8 },
  flexChip: { flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1, gap: 12 },
  saveBtn: { paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginTop: 6 },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
