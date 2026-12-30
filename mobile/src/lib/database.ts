import * as SQLite from 'expo-sqlite';
import type {
  Transaction,
  FamilyMember,
  CreditCard,
  CustomWallet,
  SavingsGoal,
  BudgetGoal,
  RecurringTransaction,
  Category,
  Contact,
  TransactionSplit,
} from './core';

const DB_NAME = 'ledgerly_mobile.db';
const SCHEMA_VERSION = 1;

let dbInstance: SQLite.SQLiteDatabase | null = null;

export interface PendingSyncItem {
  id: number;
  table_name: string;
  action: 'upsert' | 'delete';
  payload: string;
  created_at: number;
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await runMigrations(db);
  dbInstance = db;
  return db;
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < 1) {
    // Explicit, non-destructive initial schema (version 1)
    await db.execAsync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY,
        amount REAL NOT NULL,
        date INTEGER NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL,
        source_wallet TEXT NOT NULL,
        destination_wallet TEXT,
        family_member_id INTEGER,
        direction TEXT,
        category TEXT NOT NULL DEFAULT 'Other',
        credit_card_id INTEGER,
        recurring_transaction_id INTEGER,
        custom_wallet_id INTEGER,
        destination_custom_wallet_id INTEGER,
        contact_id INTEGER
      );

      CREATE TABLE IF NOT EXISTS family_members (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        relationship TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS credit_cards (
        id INTEGER PRIMARY KEY,
        card_name TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        credit_limit REAL NOT NULL DEFAULT 0,
        color TEXT NOT NULL DEFAULT '#0097A7'
      );

      CREATE TABLE IF NOT EXISTS custom_wallets (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS savings_goals (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        target_amount REAL NOT NULL,
        current_amount REAL NOT NULL DEFAULT 0,
        category TEXT NOT NULL DEFAULT 'Overall'
      );

      CREATE TABLE IF NOT EXISTS budget_goals (
        category TEXT PRIMARY KEY,
        limit_amount REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recurring_transactions (
        id INTEGER PRIMARY KEY,
        amount REAL NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL,
        source_wallet TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Other',
        interval_type TEXT NOT NULL,
        last_applied_date INTEGER NOT NULL DEFAULT 0,
        next_due_date INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS categories (
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        PRIMARY KEY (name, type)
      );

      CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transaction_splits (
        id INTEGER PRIMARY KEY,
        transaction_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        contact_id INTEGER,
        family_member_id INTEGER,
        is_settled INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pending_sync (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        action TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      PRAGMA user_version = ${SCHEMA_VERSION};
    `);
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM transactions;
    DELETE FROM family_members;
    DELETE FROM credit_cards;
    DELETE FROM custom_wallets;
    DELETE FROM savings_goals;
    DELETE FROM budget_goals;
    DELETE FROM recurring_transactions;
    DELETE FROM categories;
    DELETE FROM contacts;
    DELETE FROM transaction_splits;
    DELETE FROM pending_sync;
    DELETE FROM app_settings;
  `);
}

export async function enqueueSync(
  tableName: string,
  action: 'upsert' | 'delete',
  payload: unknown
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO pending_sync (table_name, action, payload, created_at) VALUES (?, ?, ?, ?)',
    [tableName, action, JSON.stringify(payload), Date.now()]
  );
}

export async function getPendingSyncItems(): Promise<PendingSyncItem[]> {
  const db = await getDb();
  return await db.getAllAsync<PendingSyncItem>('SELECT * FROM pending_sync ORDER BY id ASC');
}

export async function removePendingSyncItem(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM pending_sync WHERE id = ?', [id]);
}

export interface LocalSnapshot {
  transactions: Transaction[];
  familyMembers: FamilyMember[];
  creditCards: CreditCard[];
  customWallets: CustomWallet[];
  savingsGoals: SavingsGoal[];
  budgetGoals: BudgetGoal[];
  recurringTransactions: RecurringTransaction[];
  categories: Category[];
  contacts: Contact[];
  splits: TransactionSplit[];
}

export async function loadLocalSnapshot(): Promise<LocalSnapshot> {
  const db = await getDb();
  const [
    transactions,
    familyMembers,
    creditCards,
    customWallets,
    savingsGoals,
    budgetGoals,
    rawRecurring,
    categories,
    contacts,
    rawSplits,
  ] = await Promise.all([
    db.getAllAsync<Transaction>('SELECT * FROM transactions ORDER BY date DESC, id DESC'),
    db.getAllAsync<FamilyMember>('SELECT * FROM family_members ORDER BY name ASC'),
    db.getAllAsync<CreditCard>('SELECT * FROM credit_cards ORDER BY card_name ASC'),
    db.getAllAsync<CustomWallet>('SELECT * FROM custom_wallets ORDER BY name ASC'),
    db.getAllAsync<SavingsGoal>('SELECT * FROM savings_goals ORDER BY name ASC'),
    db.getAllAsync<BudgetGoal>('SELECT * FROM budget_goals ORDER BY category ASC'),
    db.getAllAsync<Omit<RecurringTransaction, 'is_active'> & { is_active: number }>(
      'SELECT * FROM recurring_transactions ORDER BY id DESC'
    ),
    db.getAllAsync<Category>('SELECT * FROM categories ORDER BY name ASC'),
    db.getAllAsync<Contact>('SELECT * FROM contacts ORDER BY name ASC'),
    db.getAllAsync<Omit<TransactionSplit, 'is_settled'> & { is_settled: number }>(
      'SELECT * FROM transaction_splits'
    ),
  ]);

  return {
    transactions,
    familyMembers,
    creditCards,
    customWallets,
    savingsGoals,
    budgetGoals,
    recurringTransactions: rawRecurring.map((r) => ({ ...r, is_active: Boolean(r.is_active) })),
    categories,
    contacts,
    splits: rawSplits.map((s) => ({ ...s, is_settled: Boolean(s.is_settled) })),
  };
}

export async function saveLocalSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', [key, value]);
}

export async function getLocalSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ? LIMIT 1',
    [key]
  );
  return row?.value ?? null;
}
