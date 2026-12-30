import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import type { Transaction } from './core';
import { formatIndianDateTime, getTransactionTypeLabel } from './core';

export async function exportTransactionsCsv(transactions: Transaction[]): Promise<void> {
  const rows = transactions.map((t) => ({
    ID: t.id,
    Date: formatIndianDateTime(t.date),
    Type: getTransactionTypeLabel(t.type),
    Category: t.category,
    Amount: t.amount,
    Wallet: t.source_wallet,
    Notes: t.notes || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const fileName = `Ledgerly_Transactions_${new Date().toISOString().slice(0, 10)}.csv`;
  const file = new File(Paths.cache, fileName);

  file.create({ overwrite: true });
  await file.write(csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export Ledgerly CSV' });
  }
}

export async function pickSpreadsheetRows(): Promise<{
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
} | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
    ],
    copyToCacheDirectory: true,
  });

  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const file = new File(asset.uri);
  const base64 = await file.base64();
  const wb = XLSX.read(base64, { type: 'base64' });
  const firstSheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  return {
    name: asset.name,
    headers,
    rows,
  };
}

export async function pickSpreadsheetForPreview(): Promise<{
  name: string;
  rowCount: number;
  previewRows: Record<string, unknown>[];
} | null> {
  const res = await pickSpreadsheetRows();
  if (!res) return null;
  return {
    name: res.name,
    rowCount: res.rows.length,
    previewRows: res.rows.slice(0, 5),
  };
}
