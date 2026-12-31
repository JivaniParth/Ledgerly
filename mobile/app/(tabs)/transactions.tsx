import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Download, Search, Trash2, SlidersHorizontal } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useLedgerlyData } from '../../src/context/LedgerlyDataContext';
import type { WalletType } from '../../src/lib/core';
import {
  formatCurrency,
  formatIndianDate,
  formatIndianTime,
  getTransactionTypeLabel,
} from '../../src/lib/core';
import { exportTransactionsCsv } from '../../src/lib/excelUtils';

const WALLET_FILTERS: { key: WalletType; label: string }[] = [
  { key: 'EXPENSE_WALLET', label: 'Expense' },
  { key: 'SAVINGS_WALLET', label: 'Savings' },
  { key: 'CREDIT_CARD', label: 'Credit Card' },
  { key: 'TEMPORARY_WALLET', label: 'Sub-Wallet' },
];

export default function TransactionsTab() {
  const { palette } = useTheme();
  const { transactions, expenseCategories, incomeCategories, deleteTransaction } = useLedgerlyData();

  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [includedCats, setIncludedCats] = useState<string[]>([]);
  const [excludedCats, setExcludedCats] = useState<string[]>([]);
  const [selectedWallets, setSelectedWallets] = useState<WalletType[]>([]);

  const toggleWalletFilter = (w: WalletType) => {
    setSelectedWallets((prev) =>
      prev.includes(w) ? prev.filter((item) => item !== w) : [...prev, w]
    );
  };

  const allCats = useMemo(
    () => Array.from(new Set([...expenseCategories, ...incomeCategories])),
    [expenseCategories, incomeCategories]
  );

  const cycleCat = (cat: string) => {
    if (includedCats.includes(cat)) {
      setIncludedCats((p) => p.filter((c) => c !== cat));
      setExcludedCats((p) => [...p, cat]);
    } else if (excludedCats.includes(cat)) {
      setExcludedCats((p) => p.filter((c) => c !== cat));
    } else {
      setIncludedCats((p) => [...p, cat]);
    }
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (term) {
        const hit =
          (t.notes || '').toLowerCase().includes(term) ||
          (t.category || '').toLowerCase().includes(term) ||
          String(t.amount).includes(term);
        if (!hit) return false;
      }
      if (includedCats.length > 0 && !includedCats.includes(t.category)) return false;
      if (excludedCats.length > 0 && excludedCats.includes(t.category)) return false;
      if (selectedWallets.length > 0 && !selectedWallets.includes(t.source_wallet)) return false;
      return true;
    });
  }, [transactions, query, includedCats, excludedCats, selectedWallets]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>Transactions</Text>
        <Pressable
          onPress={() => {
            exportTransactionsCsv(filtered).catch(() =>
              Alert.alert('Export failed', 'Could not export CSV file.')
            );
          }}
          style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <Download size={16} color={palette.primary} />
        </Pressable>
      </View>

      <View style={styles.toolbar}>
        <View style={[styles.searchBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Search size={16} color={palette.muted} />
          <TextInput
            placeholder="Search notes, category, amount..."
            placeholderTextColor={palette.muted}
            value={query}
            onChangeText={setQuery}
            style={[styles.searchInput, { color: palette.text }]}
          />
          <Pressable onPress={() => setShowFilters((s) => !s)}>
            <SlidersHorizontal
              size={16}
              color={includedCats.length + excludedCats.length + selectedWallets.length > 0 ? palette.primary : palette.muted}
            />
          </Pressable>
        </View>

        {showFilters && (
          <View style={{ gap: 6 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {WALLET_FILTERS.map((wf) => {
                const active = selectedWallets.includes(wf.key);
                return (
                  <Pressable
                    key={wf.key}
                    onPress={() => toggleWalletFilter(wf.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? palette.primary : palette.surface,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? '#FFFFFF' : palette.text }}>
                      {wf.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {allCats.map((cat) => {
                const inc = includedCats.includes(cat);
                const exc = excludedCats.includes(cat);
                return (
                  <Pressable
                    key={cat}
                    onPress={() => cycleCat(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: inc
                          ? 'rgba(13,158,106,0.18)'
                          : exc
                          ? 'rgba(222,32,39,0.18)'
                          : palette.surface,
                        borderColor: inc ? palette.success : exc ? palette.danger : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: inc ? palette.success : exc ? palette.danger : palette.text,
                        textDecorationLine: exc ? 'line-through' : 'none',
                      }}
                    >
                      {inc ? `+ ${cat}` : exc ? `− ${cat}` : cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: palette.muted, marginTop: 40, fontSize: 13 }}>
            No matching transactions.
          </Text>
        }
        renderItem={({ item }) => {
          const isIn =
            item.type === 'PERSONAL_INCOME' ||
            (item.type === 'FAMILY_TRANSFER' && item.direction === 'RECEIVED_FROM_THEM') ||
            (item.type === 'BORROW_LEND' && item.direction === 'BORROWED');
          return (
            <Pressable
              onPress={() => router.push(`/entry?editId=${item.id}`)}
              style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: palette.text }} numberOfLines={1}>
                  {item.notes || item.category}
                </Text>
                <Text style={{ fontSize: 11, color: palette.muted }}>
                  {formatIndianDate(item.date)} • {formatIndianTime(item.date)}
                </Text>
                <Text style={{ fontSize: 11, color: palette.muted }}>
                  {getTransactionTypeLabel(item.type)} • {item.category}
                </Text>
              </View>
              <View style={styles.rightCol}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: isIn ? palette.success : palette.danger }}>
                  {isIn ? '+' : '-'}
                  {formatCurrency(item.amount)}
                </Text>
                <Pressable
                  onPress={() =>
                    Alert.alert('Delete Transaction?', formatCurrency(item.amount), [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteTransaction(item.id) },
                    ])
                  }
                >
                  <Trash2 size={15} color={palette.muted} />
                </Pressable>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  toolbar: { paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 2 },
  chipRow: { gap: 8, paddingVertical: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  list: { padding: 16, gap: 10, paddingBottom: 120 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1, gap: 10 },
  rightCol: { alignItems: 'flex-end', gap: 6 },
});
