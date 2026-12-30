import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../src/context/ThemeContext';
import { useLedgerlyData } from '../src/context/LedgerlyDataContext';
import { formatCurrency } from '../src/lib/core';

interface MonthBucket {
  label: string;
  year: number;
  month: number;
  income: number;
  expense: number;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function AnalyticsScreen() {
  const { palette } = useTheme();
  const {
    transactions,
    totalSpending90Days,
    totalCreditCardSpending,
    monthlyProjection,
    forecast,
  } = useLedgerlyData();

  const monthlyData = useMemo<MonthBucket[]>(() => {
    const now = new Date();
    const buckets: MonthBucket[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        label: MONTH_LABELS[d.getMonth()],
        year: d.getFullYear(),
        month: d.getMonth(),
        income: 0,
        expense: 0,
      });
    }

    for (const t of transactions) {
      const dt = new Date(t.date);
      const bucket = buckets.find((b) => b.year === dt.getFullYear() && b.month === dt.getMonth());
      if (!bucket) continue;

      if (
        t.type === 'PERSONAL_INCOME' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'RECEIVED_FROM_THEM')
      ) {
        bucket.income += Math.abs(t.amount);
      } else if (
        t.type === 'PERSONAL_EXPENSE' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'GIVEN_TO_THEM')
      ) {
        bucket.expense += Math.abs(t.amount);
      }
    }

    return buckets.map((b) => ({
      ...b,
      income: Math.round(b.income * 100) / 100,
      expense: Math.round(b.expense * 100) / 100,
    }));
  }, [transactions]);

  const categoryBreakdown = useMemo(() => {
    const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const totals: Record<string, number> = {};
    for (const t of transactions) {
      if (t.date < ninetyDaysAgo) continue;
      if (
        t.type === 'PERSONAL_EXPENSE' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'GIVEN_TO_THEM')
      ) {
        const key = t.category || 'Other';
        totals[key] = (totals[key] || 0) + Math.abs(t.amount);
      }
    }
    const entries = Object.entries(totals)
      .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => b.amount - a.amount);
    const maxVal = entries[0]?.amount || 1;
    const grandTotal = entries.reduce((s, e) => s + e.amount, 0) || 1;
    return entries.map((e) => ({
      ...e,
      pctOfMax: Math.max(4, Math.round((e.amount / maxVal) * 100)),
      sharePct: Math.round((e.amount / grandTotal) * 100),
    }));
  }, [transactions]);

  const chartMax = useMemo(() => {
    let m = 1;
    for (const b of monthlyData) {
      if (b.income > m) m = b.income;
      if (b.expense > m) m = b.expense;
    }
    return m;
  }, [monthlyData]);

  const chartHeight = 148;
  const chartWidth = 312;
  const groupW = chartWidth / 6;
  const barW = 14;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scroll}
    >
      {/* KPI Summary Grid */}
      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>MONTHLY EST.</Text>
          <Text style={[styles.kpiValue, { color: palette.primary }]}>
            {formatCurrency(monthlyProjection)}
          </Text>
          <Text style={[styles.kpiSub, { color: palette.muted }]}>Based on last 90d</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>90-DAY OUTFLOW</Text>
          <Text style={[styles.kpiValue, { color: palette.danger }]}>
            {formatCurrency(totalSpending90Days)}
          </Text>
          <Text style={[styles.kpiSub, { color: palette.muted }]}>
            CC: {formatCurrency(totalCreditCardSpending)}
          </Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Safe-to-Spend Outlook</Text>
          <Text
            style={{
              fontSize: 13,
              fontWeight: '700',
              color: forecast.overdraftRisk ? palette.danger : palette.success,
            }}
          >
            {forecast.overdraftRisk ? 'Overdraft Risk' : 'Healthy'}
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: palette.muted }}>
          Safe to spend: <Text style={{ color: palette.text, fontWeight: '700' }}>{formatCurrency(forecast.safeToSpend)}</Text>
          {'  •  '}Bills due (30d): {formatCurrency(forecast.upcomingRecurringTotal30d)}
        </Text>
      </View>

      {/* 6-Month Income vs Expense SVG Bar Chart */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>6-Month Cash Flow</Text>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: palette.success }]} />
              <Text style={{ fontSize: 11, color: palette.muted }}>In</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: palette.danger }]} />
              <Text style={{ fontSize: 11, color: palette.muted }}>Out</Text>
            </View>
          </View>
        </View>

        <View style={styles.svgWrap}>
          <Svg width="100%" height={chartHeight + 28} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
            {monthlyData.map((b, idx) => {
              const cx = idx * groupW + groupW / 2;
              const incH = Math.max(2, (b.income / chartMax) * chartHeight);
              const expH = Math.max(2, (b.expense / chartMax) * chartHeight);
              return (
                <React.Fragment key={`${b.year}-${b.month}`}>
                  <Rect
                    x={cx - barW - 2}
                    y={chartHeight - incH}
                    width={barW}
                    height={incH}
                    rx={4}
                    fill={palette.success}
                  />
                  <Rect
                    x={cx + 2}
                    y={chartHeight - expH}
                    width={barW}
                    height={expH}
                    rx={4}
                    fill={palette.danger}
                  />
                  <SvgText
                    x={cx}
                    y={chartHeight + 18}
                    fontSize={10}
                    fontWeight="600"
                    fill={palette.muted}
                    textAnchor="middle"
                  >
                    {b.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </View>

        <View style={styles.tableWrap}>
          {monthlyData.slice(-3).reverse().map((b) => (
            <View key={`row-${b.year}-${b.month}`} style={[styles.tableRow, { borderTopColor: palette.border }]}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: palette.text, width: 42 }}>{b.label}</Text>
              <Text style={{ fontSize: 12, color: palette.success, flex: 1 }}>+{formatCurrency(b.income)}</Text>
              <Text style={{ fontSize: 12, color: palette.danger, textAlign: 'right' }}>-{formatCurrency(b.expense)}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 90-Day Category Breakdown */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Category Breakdown (90d)</Text>
        {categoryBreakdown.length === 0 ? (
          <Text style={{ fontSize: 12, color: palette.muted }}>
            No expenses recorded in the last 90 days.
          </Text>
        ) : (
          categoryBreakdown.slice(0, 10).map((item) => (
            <View key={item.category} style={styles.catItem}>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>
                  {item.category}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.text }}>
                  {formatCurrency(item.amount)}{' '}
                  <Text style={{ color: palette.muted, fontWeight: '500' }}>({item.sharePct}%)</Text>
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: palette.card }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${item.pctOfMax}%`, backgroundColor: palette.primary },
                  ]}
                />
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  kpiGrid: { flexDirection: 'row', gap: 12 },
  kpiCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 4 },
  kpiLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  kpiValue: { fontSize: 17, fontWeight: '800' },
  kpiSub: { fontSize: 11 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  legendRow: { flexDirection: 'row', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  svgWrap: { width: '100%', paddingTop: 4 },
  tableWrap: { marginTop: 4 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  catItem: { gap: 4 },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
