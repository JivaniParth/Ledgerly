import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { FileSpreadsheet, CheckCircle2 } from 'lucide-react-native';
import { useTheme } from '../src/context/ThemeContext';
import { useLedgerlyData } from '../src/context/LedgerlyDataContext';
import { pickSpreadsheetRows } from '../src/lib/excelUtils';
import type { Transaction, TransactionType, WalletType } from '../src/lib/core';
import { formatCurrency } from '../src/lib/core';

function parseDateMs(raw: unknown): number {
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date
    return Math.round((raw - 25569) * 86400 * 1000);
  }
  const s = String(raw ?? '').trim();
  if (!s) return Date.now();
  // Support DD/MM/YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    if (!isNaN(dt.getTime())) return dt.getTime();
  }
  const parsed = Date.parse(s);
  return isNaN(parsed) ? Date.now() : parsed;
}

function guessColumn(headers: string[], candidates: string[]): string | null {
  const lower = headers.map((h) => ({ raw: h, norm: h.toLowerCase().trim() }));
  for (const c of candidates) {
    const hit = lower.find((h) => h.norm === c || h.norm.includes(c));
    if (hit) return hit.raw;
  }
  return null;
}

export default function ImportScreen() {
  const { palette } = useTheme();
  const { importTransactionsBulk } = useLedgerlyData();

  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [amountCol, setAmountCol] = useState<string | null>(null);
  const [dateCol, setDateCol] = useState<string | null>(null);
  const [notesCol, setNotesCol] = useState<string | null>(null);
  const [catCol, setCatCol] = useState<string | null>(null);
  const [typeCol, setTypeCol] = useState<string | null>(null);
  const [defaultType, setDefaultType] = useState<'PERSONAL_EXPENSE' | 'PERSONAL_INCOME'>('PERSONAL_EXPENSE');
  const [importing, setImporting] = useState(false);

  const handlePick = async () => {
    try {
      const res = await pickSpreadsheetRows();
      if (!res) return;
      setFileName(res.name);
      setRows(res.rows);
      setHeaders(res.headers);
      setAmountCol(guessColumn(res.headers, ['amount', 'amt', 'value', 'debit', 'price', 'total']));
      setDateCol(guessColumn(res.headers, ['date', 'time', 'timestamp']));
      setNotesCol(guessColumn(res.headers, ['notes', 'note', 'description', 'desc', 'narration', 'merchant', 'title']));
      setCatCol(guessColumn(res.headers, ['category', 'cat', 'tag']));
      setTypeCol(guessColumn(res.headers, ['type', 'kind', 'flow']));
    } catch {
      Alert.alert('Read Failed', 'Could not parse the selected spreadsheet. Try .xlsx or .csv.');
    }
  };

  const handleCommit = async () => {
    if (!amountCol) {
      Alert.alert('Select Amount Column', 'Please map the Amount column before importing.');
      return;
    }

    const mapped: Omit<Transaction, 'id'>[] = [];
    for (const row of rows) {
      const rawAmt = String(row[amountCol] ?? '').replace(/[₹,\s]/g, '');
      const amt = parseFloat(rawAmt);
      if (isNaN(amt) || amt === 0 || !isFinite(amt)) continue;

      const rawType = typeCol ? String(row[typeCol] ?? '').toLowerCase() : '';
      let txType: TransactionType = defaultType;
      if (rawType.includes('income') || rawType.includes('credit') || rawType.includes('cr')) {
        txType = 'PERSONAL_INCOME';
      } else if (rawType.includes('expense') || rawType.includes('debit') || rawType.includes('dr')) {
        txType = 'PERSONAL_EXPENSE';
      } else if (rawType.includes('family')) {
        txType = 'FAMILY_TRANSFER';
      } else if (amt < 0) {
        txType = 'PERSONAL_EXPENSE';
      }

      const sourceWallet: WalletType = 'EXPENSE_WALLET';
      mapped.push({
        amount: Math.round(Math.abs(amt) * 100) / 100,
        date: dateCol ? parseDateMs(row[dateCol]) : Date.now(),
        notes: notesCol ? String(row[notesCol] ?? '').trim() : '',
        category: (catCol ? String(row[catCol] ?? '').trim() : '') || 'Other',
        type: txType,
        source_wallet: sourceWallet,
        direction: txType === 'FAMILY_TRANSFER' ? 'GIVEN_TO_THEM' : null,
      });
    }

    if (mapped.length === 0) {
      Alert.alert('Nothing to Import', 'No rows had a valid numeric amount.');
      return;
    }

    setImporting(true);
    try {
      const count = await importTransactionsBulk(mapped);
      Alert.alert('Import Complete', `${count} transactions added and queued for cloud sync.`, [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } finally {
      setImporting(false);
    }
  };

  const renderMapper = (
    label: string,
    selected: string | null,
    onSelect: (col: string | null) => void,
    optional = false
  ) => (
    <View style={styles.mapBlock}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: palette.muted }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {optional && (
          <Pressable
            onPress={() => onSelect(null)}
            style={[
              styles.chip,
              { backgroundColor: selected === null ? palette.card : palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={{ fontSize: 12, color: palette.muted, fontWeight: '600' }}>None</Text>
          </Pressable>
        )}
        {headers.map((h) => (
          <Pressable
            key={h}
            onPress={() => onSelect(h)}
            style={[
              styles.chip,
              {
                backgroundColor: selected === h ? palette.primary : palette.card,
                borderColor: selected === h ? palette.primary : palette.border,
              },
            ]}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: selected === h ? '#FFFFFF' : palette.text }}>
              {h}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scroll}
    >
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowGap}>
          <FileSpreadsheet size={20} color={palette.primary} />
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Excel / CSV Import</Text>
        </View>
        <Text style={{ fontSize: 12, color: palette.muted }}>
          All parsing runs locally on your device. Supports `.xlsx`, `.xls`, and `.csv` statements with DD/MM/YYYY dates.
        </Text>
        <Pressable onPress={handlePick} style={[styles.primaryBtn, { backgroundColor: palette.primary }]}>
          <Text style={styles.btnText}>{fileName ? 'Choose Another File' : 'Pick Spreadsheet'}</Text>
        </Pressable>
        {fileName && (
          <View style={styles.rowGap}>
            <CheckCircle2 size={16} color={palette.success} />
            <Text style={{ fontSize: 12, color: palette.text, fontWeight: '600', flex: 1 }} numberOfLines={1}>
              {fileName} ({rows.length} rows)
            </Text>
          </View>
        )}
      </View>

      {headers.length > 0 && (
        <>
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Map Columns</Text>
            {renderMapper('Amount *', amountCol, setAmountCol)}
            {renderMapper('Date', dateCol, setDateCol, true)}
            {renderMapper('Notes / Description', notesCol, setNotesCol, true)}
            {renderMapper('Category', catCol, setCatCol, true)}
            {renderMapper('Type (optional)', typeCol, setTypeCol, true)}

            {!typeCol && (
              <View style={styles.mapBlock}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: palette.muted }}>Default Type</Text>
                <View style={styles.rowGap}>
                  {(['PERSONAL_EXPENSE', 'PERSONAL_INCOME'] as const).map((t) => (
                    <Pressable
                      key={t}
                      onPress={() => setDefaultType(t)}
                      style={[
                        styles.flexChip,
                        {
                          backgroundColor: defaultType === t ? (t === 'PERSONAL_EXPENSE' ? palette.danger : palette.success) : palette.card,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: defaultType === t ? '#FFFFFF' : palette.text }}>
                        {t === 'PERSONAL_EXPENSE' ? 'Expense' : 'Income'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Preview (First 5 Rows)</Text>
            {rows.slice(0, 5).map((r, i) => {
              const amt = amountCol ? parseFloat(String(r[amountCol] ?? '').replace(/[₹,\s]/g, '')) : NaN;
              return (
                <View key={`prev-${i}`} style={[styles.previewRow, { borderTopColor: palette.border }]}>
                  <Text style={{ fontSize: 12, color: palette.text, flex: 1 }} numberOfLines={1}>
                    {notesCol ? String(r[notesCol] ?? '') || '(No note)' : `Row ${i + 1}`}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: palette.primary }}>
                    {!isNaN(amt) ? formatCurrency(Math.abs(amt)) : '—'}
                  </Text>
                </View>
              );
            })}
            <Pressable
              disabled={importing}
              onPress={handleCommit}
              style={[styles.primaryBtn, { backgroundColor: palette.success, opacity: importing ? 0.6 : 1, marginTop: 6 }]}
            >
              <Text style={styles.btnText}>
                {importing ? 'Importing...' : `Import ${rows.length} Rows`}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  primaryBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  mapBlock: { gap: 6 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, borderWidth: 1 },
  flexChip: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
});
