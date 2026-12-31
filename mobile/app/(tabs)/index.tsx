import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Eye, EyeOff, Plus, Settings, ShieldCheck, AlertTriangle, Flame, BarChart3 } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useLedgerlyData } from '../../src/context/LedgerlyDataContext';
import {
  calculateBudgetSpent,
  formatCurrency,
  formatIndianDate,
  getTransactionTypeLabel,
} from '../../src/lib/core';

export default function DashboardTab() {
  const { palette, expenseWalletColor } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    syncing,
    isOnline,
    pendingCount,
    transactions,
    budgetGoals,
    savingsGoals,
    expenseBalance,
    savingsBalance,
    monthlyProjection,
    streak,
    forecast,
    refreshData,
  } = useLedgerlyData();

  const [masked, setMasked] = useState(false);
  const displayAmt = (amt: number) => (masked ? '₹ ••••••' : formatCurrency(amt));

  const sortedBudgets = [...budgetGoals].sort((a, b) => {
    if (a.category.toLowerCase() === 'overall') return -1;
    if (b.category.toLowerCase() === 'overall') return 1;
    return a.category.localeCompare(b.category);
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.brand, { color: palette.text }]}>Ledgerly</Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.dot,
                { backgroundColor: isOnline ? palette.success : palette.warning },
              ]}
            />
            <Text style={{ fontSize: 11, color: palette.muted }}>
              {isOnline ? (pendingCount > 0 ? `Syncing ${pendingCount}` : 'Synced') : `Offline (${pendingCount} queued)`}
            </Text>
            {streak >= 2 && (
              <View style={[styles.streakChip, { backgroundColor: 'rgba(245,166,35,0.16)' }]}>
                <Flame size={12} color={palette.warning} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: palette.warning }}>
                  {streak}d
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/analytics')}
            style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <BarChart3 size={18} color={palette.text} />
          </Pressable>
          <Pressable
            onPress={() => setMasked((m) => !m)}
            style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            {masked ? <EyeOff size={18} color={palette.muted} /> : <Eye size={18} color={palette.muted} />}
          </Pressable>
          <Pressable
            onPress={() => router.push('/settings')}
            style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
          >
            <Settings size={18} color={palette.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={refreshData} tintColor={palette.primary} />}
      >
        {/* Dual Wallet Summary */}
        <View style={styles.walletRow}>
          <View style={[styles.walletCard, { backgroundColor: expenseWalletColor }]}>
            <Text style={styles.walletLabel}>EXPENSE WALLET</Text>
            <Text style={styles.walletAmt}>{displayAmt(expenseBalance)}</Text>
            <Text style={styles.walletSub}>Available funds</Text>
          </View>
          <View style={[styles.walletCard, { backgroundColor: palette.success }]}>
            <Text style={styles.walletLabel}>SAVINGS WALLET</Text>
            <Text style={styles.walletAmt}>{displayAmt(savingsBalance)}</Text>
            <Text style={styles.walletSub}>Reserved balance</Text>
          </View>
        </View>

        {/* Safe to Spend & 30-Day Bill Forecast */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: forecast.overdraftRisk ? palette.danger : palette.border,
            },
          ]}
        >
          <View style={styles.rowBetween}>
            <View style={styles.rowGap}>
              {forecast.overdraftRisk ? (
                <AlertTriangle size={18} color={palette.danger} />
              ) : (
                <ShieldCheck size={18} color={palette.success} />
              )}
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {forecast.overdraftRisk ? 'Overdraft Risk (30d)' : 'Safe to Spend'}
              </Text>
            </View>
            <Text
              style={{
                fontSize: 16,
                fontWeight: '800',
                color: forecast.safeToSpend >= 0 ? palette.success : palette.danger,
              }}
            >
              {displayAmt(forecast.safeToSpend)}
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: palette.muted, marginTop: 4 }}>
            90-day estimate: {displayAmt(monthlyProjection)}/mo • Upcoming bills (30d):{' '}
            {displayAmt(forecast.upcomingRecurringTotal30d)}
          </Text>
        </View>

        {/* Monthly Budgets */}
        {sortedBudgets.length > 0 && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Monthly Budgets</Text>
            {sortedBudgets.map((bg) => {
              const spent = calculateBudgetSpent(transactions, bg.category);
              const pct = bg.limit_amount > 0 ? Math.round((spent / bg.limit_amount) * 100) : 0;
              const barColor = pct > 100 ? palette.danger : pct >= 80 ? palette.warning : palette.success;
              return (
                <View key={bg.category} style={styles.goalItem}>
                  <View style={styles.rowBetween}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>{bg.category}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: barColor }}>{pct}%</Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: palette.card }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.min(100, pct)}%`, backgroundColor: barColor },
                      ]}
                    />
                  </View>
                  <Text style={{ fontSize: 11, color: palette.muted }}>
                    {displayAmt(spent)} of {displayAmt(bg.limit_amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Savings Goals */}
        {savingsGoals.length > 0 && (
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Savings Goals</Text>
            {savingsGoals.map((sg) => {
              const pct = sg.target_amount > 0 ? Math.min(100, Math.round((sg.current_amount / sg.target_amount) * 100)) : 0;
              return (
                <View key={sg.id} style={styles.goalItem}>
                  <View style={styles.rowBetween}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>{sg.name}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: palette.success }}>{pct}%</Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: palette.card }]}>
                    <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: palette.success }]} />
                  </View>
                  <Text style={{ fontSize: 11, color: palette.muted }}>
                    {displayAmt(sg.current_amount)} / {displayAmt(sg.target_amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Recent Activity */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Activity</Text>
          {transactions.length === 0 ? (
            <Text style={{ fontSize: 12, color: palette.muted }}>
              No transactions yet. Tap + below to log your first expense or income.
            </Text>
          ) : (
            transactions.slice(0, 6).map((tx) => {
              const isIn =
                tx.type === 'PERSONAL_INCOME' ||
                (tx.type === 'FAMILY_TRANSFER' && tx.direction === 'RECEIVED_FROM_THEM') ||
                (tx.type === 'BORROW_LEND' && tx.direction === 'BORROWED');
              return (
                <Pressable
                  key={tx.id}
                  onPress={() => router.push(`/entry?editId=${tx.id}`)}
                  style={[styles.txRow, { borderTopColor: palette.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }} numberOfLines={1}>
                      {tx.notes || tx.category}
                    </Text>
                    <Text style={{ fontSize: 11, color: palette.muted }}>
                      {formatIndianDate(tx.date)} • {getTransactionTypeLabel(tx.type)} • {tx.category}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: isIn ? palette.success : palette.danger }}>
                    {isIn ? '+' : '-'}
                    {displayAmt(tx.amount)}
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Floating Quick-Add Button */}
      <Pressable
        onPress={() => router.push('/entry')}
        style={[
          styles.fab,
          {
            backgroundColor: palette.primary,
            bottom: Math.max(insets.bottom, 12) + 86,
          },
        ]}
      >
        <Plus size={24} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  brand: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  streakChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, paddingBottom: 176, gap: 14 },
  walletRow: { flexDirection: 'row', gap: 12 },
  walletCard: { flex: 1, borderRadius: 18, padding: 16, minHeight: 112, justifyContent: 'space-between' },
  walletLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  walletAmt: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  walletSub: { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalItem: { gap: 4 },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  txRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  fab: { position: 'absolute', right: 20, bottom: 100, width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', elevation: 8, shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
});
