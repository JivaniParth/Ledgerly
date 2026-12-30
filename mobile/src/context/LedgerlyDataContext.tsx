import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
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
  LedgerEntity,
  WalletType,
} from '../lib/core';
import {
  calculateExpenseBalance,
  calculateSavingsBalance,
  calculate90DayOutflows,
  calculateSafeToSpendForecast,
  calculateStreak,
} from '../lib/core';
import {
  getDb,
  loadLocalSnapshot,
  enqueueSync,
  getPendingSyncItems,
  removePendingSyncItem,
  saveLocalSetting,
  getLocalSetting,
  clearAllLocalData,
} from '../lib/database';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const DEFAULT_EXPENSE_CATS = ['Groceries', 'Entertainment', 'Bills', 'Travel', 'Medical', 'Shopping', 'Dining', 'Other'];
const DEFAULT_INCOME_CATS = ['Salary', 'Business', 'Investment', 'Freelance', 'Gift', 'Other'];

interface LedgerlyDataContextType {
  loading: boolean;
  syncing: boolean;
  isOnline: boolean;
  pendingCount: number;
  transactions: Transaction[];
  familyMembers: FamilyMember[];
  creditCards: CreditCard[];
  customWallets: CustomWallet[];
  savingsGoals: SavingsGoal[];
  budgetGoals: BudgetGoal[];
  recurringTransactions: RecurringTransaction[];
  categories: Category[];
  expenseCategories: string[];
  incomeCategories: string[];
  contacts: Contact[];
  splits: TransactionSplit[];
  ledgerEntities: LedgerEntity[];
  expenseBalance: number;
  savingsBalance: number;
  streak: number;
  totalSpending90Days: number;
  totalCreditCardSpending: number;
  monthlyProjection: number;
  forecast: ReturnType<typeof calculateSafeToSpendForecast>;
  forceShowPeopleTab: boolean;
  hasPeopleData: boolean;
  showPeopleTab: boolean;
  toggleShowPeopleTab: (val: boolean) => Promise<void>;
  refreshData: () => Promise<void>;
  addTransaction: (
    tx: Omit<Transaction, 'id'>,
    splitsData?: Omit<TransactionSplit, 'id' | 'transaction_id'>[]
  ) => Promise<{ success: boolean; error?: string }>;
  updateTransaction: (tx: Transaction) => Promise<{ success: boolean; error?: string }>;
  deleteTransaction: (id: number) => Promise<void>;
  addFamilyMember: (name: string, relationship: string) => Promise<FamilyMember>;
  deleteFamilyMember: (id: number) => Promise<void>;
  addContact: (name: string) => Promise<Contact>;
  deleteContact: (id: number) => Promise<void>;
  settleUpEntity: (entity: LedgerEntity, wallet?: WalletType) => Promise<void>;
  addCategory: (name: string, type: 'expense' | 'income') => Promise<void>;
  deleteCategory: (name: string, type: 'expense' | 'income') => Promise<void>;
  upsertBudgetGoal: (category: string, limitAmount: number) => Promise<void>;
  deleteBudgetGoal: (category: string) => Promise<void>;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => Promise<void>;
  updateSavingsGoal: (goal: SavingsGoal) => Promise<void>;
  deleteSavingsGoal: (id: number) => Promise<void>;
  addCreditCard: (card: Omit<CreditCard, 'id'>) => Promise<void>;
  deleteCreditCard: (id: number) => Promise<void>;
  addCustomWallet: (wallet: Omit<CustomWallet, 'id'>) => Promise<void>;
  deleteCustomWallet: (id: number) => Promise<void>;
  addRecurringTransaction: (rec: Omit<RecurringTransaction, 'id'>) => Promise<void>;
  toggleRecurringTransaction: (rec: RecurringTransaction) => Promise<void>;
  deleteRecurringTransaction: (id: number) => Promise<void>;
  importTransactionsBulk: (rows: Omit<Transaction, 'id'>[]) => Promise<number>;
  wipeAllData: () => Promise<void>;
}

const LedgerlyDataContext = createContext<LedgerlyDataContextType | undefined>(undefined);

function nextId(): number {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

function advanceDueDate(dueMs: number, interval: RecurringTransaction['interval_type']): number {
  const d = new Date(dueMs);
  if (interval === 'Daily') d.setDate(d.getDate() + 1);
  else if (interval === 'Weekly') d.setDate(d.getDate() + 7);
  else if (interval === 'Monthly') d.setMonth(d.getMonth() + 1);
  else if (interval === 'Yearly') d.setFullYear(d.getFullYear() + 1);
  return d.getTime();
}

export const LedgerlyDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [forceShowPeopleTab, setForceShowPeopleTab] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCard[]>([]);
  const [customWallets, setCustomWallets] = useState<CustomWallet[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [budgetGoals, setBudgetGoals] = useState<BudgetGoal[]>([]);
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [splits, setSplits] = useState<TransactionSplit[]>([]);

  const reloadLocal = useCallback(async () => {
    const snap = await loadLocalSnapshot();
    setTransactions(snap.transactions);
    setFamilyMembers(snap.familyMembers);
    setCreditCards(snap.creditCards);
    setCustomWallets(snap.customWallets);
    setSavingsGoals(snap.savingsGoals);
    setBudgetGoals(snap.budgetGoals);
    setRecurringTransactions(snap.recurringTransactions);
    setCategories(snap.categories);
    setContacts(snap.contacts);
    setSplits(snap.splits);
    const pending = await getPendingSyncItems();
    setPendingCount(pending.length);
    const showPeople = await getLocalSetting('show_people_tab');
    setForceShowPeopleTab(showPeople === 'true');
  }, []);

  const flushPendingSync = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;
    const pending = await getPendingSyncItems();
    for (const item of pending) {
      try {
        const parsed = JSON.parse(item.payload);
        if (item.action === 'upsert') {
          const { error } = await supabase.from(item.table_name).upsert([parsed]);
          if (error) continue;
        } else {
          const keyField =
            item.table_name === 'budget_goals'
              ? 'category'
              : item.table_name === 'categories'
              ? 'name'
              : 'id';
          const query =
            item.table_name === 'categories'
              ? supabase.from(item.table_name).delete().match(parsed)
              : supabase.from(item.table_name).delete().eq(keyField, parsed[keyField]);
          const { error } = await query;
          if (error) continue;
        }
        await removePendingSyncItem(item.id);
      } catch {
        // Retry next sync cycle
      }
    }
    const remaining = await getPendingSyncItems();
    setPendingCount(remaining.length);
  }, [user]);

  const refreshData = useCallback(async () => {
    setSyncing(true);
    try {
      await reloadLocal();
      if (!user || !isSupabaseConfigured) return;

      await flushPendingSync();

      const db = await getDb();
      const [
        txRes,
        famRes,
        ccRes,
        cwRes,
        sgRes,
        bgRes,
        recRes,
        catRes,
        conRes,
        splRes,
      ] = await Promise.all([
        supabase.from('transactions').select('*').order('date', { ascending: false }),
        supabase.from('family_members').select('*'),
        supabase.from('credit_cards').select('*'),
        supabase.from('custom_wallets').select('*'),
        supabase.from('savings_goals').select('*'),
        supabase.from('budget_goals').select('*'),
        supabase.from('recurring_transactions').select('*'),
        supabase.from('categories').select('*'),
        supabase.from('contacts').select('*'),
        supabase.from('transaction_splits').select('*'),
      ]);

      await db.withTransactionAsync(async () => {
        if (txRes.data) {
          await db.runAsync('DELETE FROM transactions');
          for (const t of txRes.data as Transaction[]) {
            await db.runAsync(
              `INSERT OR REPLACE INTO transactions
                (id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, recurring_transaction_id, custom_wallet_id, destination_custom_wallet_id, contact_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                t.id,
                Math.abs(t.amount || 0),
                t.date,
                t.notes || '',
                t.type,
                t.source_wallet,
                t.destination_wallet ?? null,
                t.family_member_id ?? null,
                t.direction ?? null,
                t.category || 'Other',
                t.credit_card_id ?? null,
                t.recurring_transaction_id ?? null,
                t.custom_wallet_id ?? null,
                t.destination_custom_wallet_id ?? null,
                t.contact_id ?? null,
              ]
            );
          }
        }
        if (famRes.data) {
          await db.runAsync('DELETE FROM family_members');
          for (const m of famRes.data as FamilyMember[]) {
            await db.runAsync('INSERT OR REPLACE INTO family_members (id, name, relationship) VALUES (?, ?, ?)', [
              m.id,
              m.name,
              m.relationship,
            ]);
          }
        }
        if (ccRes.data) {
          await db.runAsync('DELETE FROM credit_cards');
          for (const c of ccRes.data as CreditCard[]) {
            await db.runAsync(
              'INSERT OR REPLACE INTO credit_cards (id, card_name, owner_name, credit_limit, color) VALUES (?, ?, ?, ?, ?)',
              [c.id, c.card_name, c.owner_name, c.credit_limit || 0, c.color || '#0097A7']
            );
          }
        }
        if (cwRes.data) {
          await db.runAsync('DELETE FROM custom_wallets');
          for (const w of cwRes.data as CustomWallet[]) {
            await db.runAsync('INSERT OR REPLACE INTO custom_wallets (id, name, color) VALUES (?, ?, ?)', [
              w.id,
              w.name,
              w.color || '#F5A623',
            ]);
          }
        }
        if (sgRes.data) {
          await db.runAsync('DELETE FROM savings_goals');
          for (const g of sgRes.data as SavingsGoal[]) {
            await db.runAsync(
              'INSERT OR REPLACE INTO savings_goals (id, name, target_amount, current_amount, category) VALUES (?, ?, ?, ?, ?)',
              [g.id, g.name, g.target_amount, g.current_amount || 0, g.category || 'Overall']
            );
          }
        }
        if (bgRes.data) {
          await db.runAsync('DELETE FROM budget_goals');
          for (const g of bgRes.data as BudgetGoal[]) {
            await db.runAsync('INSERT OR REPLACE INTO budget_goals (category, limit_amount) VALUES (?, ?)', [
              g.category,
              g.limit_amount,
            ]);
          }
        }
        if (recRes.data) {
          await db.runAsync('DELETE FROM recurring_transactions');
          for (const r of recRes.data as RecurringTransaction[]) {
            await db.runAsync(
              `INSERT OR REPLACE INTO recurring_transactions
                (id, amount, notes, type, source_wallet, category, interval_type, last_applied_date, next_due_date, is_active)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                r.id,
                Math.abs(r.amount || 0),
                r.notes || '',
                r.type,
                r.source_wallet,
                r.category || 'Other',
                r.interval_type,
                r.last_applied_date || 0,
                r.next_due_date || 0,
                r.is_active ? 1 : 0,
              ]
            );
          }
        }
        if (catRes.data) {
          await db.runAsync('DELETE FROM categories');
          for (const cat of catRes.data as Category[]) {
            await db.runAsync('INSERT OR REPLACE INTO categories (name, type) VALUES (?, ?)', [cat.name, cat.type]);
          }
        }
        if (conRes.data && !conRes.error) {
          await db.runAsync('DELETE FROM contacts');
          for (const c of conRes.data as Contact[]) {
            await db.runAsync('INSERT OR REPLACE INTO contacts (id, name) VALUES (?, ?)', [c.id, c.name]);
          }
        }
        if (splRes.data && !splRes.error) {
          await db.runAsync('DELETE FROM transaction_splits');
          for (const s of splRes.data as TransactionSplit[]) {
            await db.runAsync(
              'INSERT OR REPLACE INTO transaction_splits (id, transaction_id, amount, contact_id, family_member_id, is_settled) VALUES (?, ?, ?, ?, ?, ?)',
              [s.id, s.transaction_id, s.amount, s.contact_id ?? null, s.family_member_id ?? null, s.is_settled ? 1 : 0]
            );
          }
        }
      });

      await reloadLocal();

      // Auto-apply any active due recurring transactions (guard against duplicates via next_due_date advancement)
      const now = Date.now();
      const dueRows = await db.getAllAsync<Omit<RecurringTransaction, 'is_active'> & { is_active: number }>(
        'SELECT * FROM recurring_transactions WHERE is_active = 1 AND next_due_date > 0 AND next_due_date <= ?',
        [now]
      );
      if (dueRows.length > 0) {
        let appliedAny = false;
        for (const r of dueRows) {
          let due = r.next_due_date;
          let safety = 0;
          while (due <= now && safety < 12) {
            const txId = nextId();
            const newTx: Transaction = {
              id: txId,
              amount: Math.abs(r.amount || 0),
              date: due,
              notes: r.notes ? `${r.notes} (Auto)` : `${r.category} (Auto)`,
              type: r.type,
              source_wallet: r.source_wallet,
              category: r.category || 'Bills',
              recurring_transaction_id: r.id,
            };
            await db.runAsync(
              `INSERT OR REPLACE INTO transactions
                (id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, recurring_transaction_id, custom_wallet_id, destination_custom_wallet_id, contact_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [newTx.id, newTx.amount, newTx.date, newTx.notes, newTx.type, newTx.source_wallet, null, null, null, newTx.category, null, newTx.recurring_transaction_id ?? null, null, null, null]
            );
            await enqueueSync('transactions', 'upsert', newTx);
            const prevDue = due;
            due = advanceDueDate(due, r.interval_type);
            await db.runAsync(
              'UPDATE recurring_transactions SET last_applied_date = ?, next_due_date = ? WHERE id = ?',
              [prevDue, due, r.id]
            );
            await enqueueSync('recurring_transactions', 'upsert', {
              ...r,
              is_active: true,
              last_applied_date: prevDue,
              next_due_date: due,
            });
            appliedAny = true;
            safety++;
          }
        }
        if (appliedAny) {
          await reloadLocal();
          if (user && isSupabaseConfigured) flushPendingSync().catch(() => {});
        }
      }
    } catch {
      // Offline mode keeps local snapshot active
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, [user, reloadLocal, flushPendingSync]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(online);
      if (online && user) {
        flushPendingSync().catch(() => {});
      }
    });
    return () => unsub();
  }, [user, flushPendingSync]);

  const expenseCategories = useMemo(() => {
    const list = categories.filter((c) => c.type === 'expense').map((c) => c.name);
    return list.length ? list : DEFAULT_EXPENSE_CATS;
  }, [categories]);

  const incomeCategories = useMemo(() => {
    const list = categories.filter((c) => c.type === 'income').map((c) => c.name);
    return list.length ? list : DEFAULT_INCOME_CATS;
  }, [categories]);

  const expenseBalance = useMemo(() => calculateExpenseBalance(transactions), [transactions]);
  const savingsBalance = useMemo(() => calculateSavingsBalance(transactions), [transactions]);
  const streak = useMemo(() => calculateStreak(transactions), [transactions]);
  const { totalSpending90Days, totalCreditCardSpending, monthlyProjection } = useMemo(
    () => calculate90DayOutflows(transactions),
    [transactions]
  );
  const forecast = useMemo(
    () => calculateSafeToSpendForecast(expenseBalance, transactions, budgetGoals, recurringTransactions),
    [expenseBalance, transactions, budgetGoals, recurringTransactions]
  );

  // Unified debt ledger (Borrow/Lend + unsettled splits only; never FAMILY_TRANSFER)
  const ledgerEntities = useMemo<LedgerEntity[]>(() => {
    const entities: LedgerEntity[] = [];

    for (const fm of familyMembers) {
      let balance = 0;
      for (const t of transactions) {
        if (t.type === 'BORROW_LEND' && t.family_member_id === fm.id) {
          balance += t.direction === 'LENT' ? Math.abs(t.amount) : -Math.abs(t.amount);
        }
      }
      for (const s of splits) {
        if (s.family_member_id === fm.id && !s.is_settled) balance += s.amount;
      }
      if (balance !== 0 || transactions.some((t) => t.type === 'BORROW_LEND' && t.family_member_id === fm.id)) {
        entities.push({
          id: fm.id,
          name: fm.name,
          isFamilyMember: true,
          relationship: fm.relationship,
          balance: Math.round(balance * 100) / 100,
          memberObj: fm,
        });
      }
    }

    for (const c of contacts) {
      let balance = 0;
      for (const t of transactions) {
        if (t.type === 'BORROW_LEND' && t.contact_id === c.id) {
          balance += t.direction === 'LENT' ? Math.abs(t.amount) : -Math.abs(t.amount);
        }
      }
      for (const s of splits) {
        if (s.contact_id === c.id && !s.is_settled) balance += s.amount;
      }
      entities.push({
        id: c.id,
        name: c.name,
        isFamilyMember: false,
        balance: Math.round(balance * 100) / 100,
        contactObj: c,
      });
    }

    return entities.sort((a, b) => a.name.localeCompare(b.name));
  }, [familyMembers, contacts, transactions, splits]);

  const hasPeopleData =
    familyMembers.length > 0 || contacts.length > 0 || ledgerEntities.length > 0 || splits.length > 0;
  const showPeopleTab = forceShowPeopleTab || hasPeopleData;

  const toggleShowPeopleTab = async (val: boolean) => {
    setForceShowPeopleTab(val);
    await saveLocalSetting('show_people_tab', String(val));
  };

  // Offline-first CRUD mutations
  const addTransaction = async (
    txData: Omit<Transaction, 'id'>,
    splitsData?: Omit<TransactionSplit, 'id' | 'transaction_id'>[]
  ) => {
    const id = nextId();
    const newTx: Transaction = { ...txData, id };
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO transactions
        (id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, recurring_transaction_id, custom_wallet_id, destination_custom_wallet_id, contact_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newTx.id,
        newTx.amount,
        newTx.date,
        newTx.notes || '',
        newTx.type,
        newTx.source_wallet,
        newTx.destination_wallet ?? null,
        newTx.family_member_id ?? null,
        newTx.direction ?? null,
        newTx.category || 'Other',
        newTx.credit_card_id ?? null,
        newTx.recurring_transaction_id ?? null,
        newTx.custom_wallet_id ?? null,
        newTx.destination_custom_wallet_id ?? null,
        newTx.contact_id ?? null,
      ]
    );
    await enqueueSync('transactions', 'upsert', newTx);

    if (splitsData && splitsData.length > 0) {
      for (const s of splitsData) {
        const splitRow: TransactionSplit = { ...s, id: nextId(), transaction_id: id };
        await db.runAsync(
          'INSERT OR REPLACE INTO transaction_splits (id, transaction_id, amount, contact_id, family_member_id, is_settled) VALUES (?, ?, ?, ?, ?, ?)',
          [splitRow.id, splitRow.transaction_id, splitRow.amount, splitRow.contact_id ?? null, splitRow.family_member_id ?? null, splitRow.is_settled ? 1 : 0]
        );
        await enqueueSync('transaction_splits', 'upsert', splitRow);
      }
    }

    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
    return { success: true };
  };

  const updateTransaction = async (tx: Transaction) => {
    const cleanTx: Transaction = {
      ...tx,
      amount: Math.round(Math.abs(tx.amount) * 100) / 100,
    };
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO transactions
        (id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, recurring_transaction_id, custom_wallet_id, destination_custom_wallet_id, contact_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanTx.id,
        cleanTx.amount,
        cleanTx.date,
        cleanTx.notes || '',
        cleanTx.type,
        cleanTx.source_wallet,
        cleanTx.destination_wallet ?? null,
        cleanTx.family_member_id ?? null,
        cleanTx.direction ?? null,
        cleanTx.category || 'Other',
        cleanTx.credit_card_id ?? null,
        cleanTx.recurring_transaction_id ?? null,
        cleanTx.custom_wallet_id ?? null,
        cleanTx.destination_custom_wallet_id ?? null,
        cleanTx.contact_id ?? null,
      ]
    );
    await enqueueSync('transactions', 'upsert', cleanTx);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
    return { success: true };
  };

  const deleteTransaction = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
    await enqueueSync('transactions', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addFamilyMember = async (name: string, relationship: string): Promise<FamilyMember> => {
    const member: FamilyMember = { id: nextId(), name: name.trim(), relationship };
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO family_members (id, name, relationship) VALUES (?, ?, ?)', [
      member.id,
      member.name,
      member.relationship,
    ]);
    await enqueueSync('family_members', 'upsert', member);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
    return member;
  };

  const deleteFamilyMember = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM family_members WHERE id = ?', [id]);
    await enqueueSync('family_members', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addContact = async (name: string): Promise<Contact> => {
    const contact: Contact = { id: nextId(), name: name.trim() };
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO contacts (id, name) VALUES (?, ?)', [contact.id, contact.name]);
    await enqueueSync('contacts', 'upsert', contact);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
    return contact;
  };

  const deleteContact = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM contacts WHERE id = ?', [id]);
    await enqueueSync('contacts', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const settleUpEntity = async (entity: LedgerEntity, wallet: WalletType = 'EXPENSE_WALLET') => {
    const amt = Math.round(Math.abs(entity.balance) * 100) / 100;
    if (amt <= 0) return;

    await addTransaction({
      amount: amt,
      date: Date.now(),
      notes: `Settled balance with ${entity.name}`,
      type: 'BORROW_LEND',
      source_wallet: wallet,
      direction: entity.balance > 0 ? 'BORROWED' : 'LENT',
      category: 'Other',
      contact_id: entity.isFamilyMember ? null : entity.id,
      family_member_id: entity.isFamilyMember ? entity.id : null,
    });

    const db = await getDb();
    const affectedSplits = splits.filter((s) =>
      entity.isFamilyMember
        ? s.family_member_id === entity.id && !s.is_settled
        : s.contact_id === entity.id && !s.is_settled
    );
    if (entity.isFamilyMember) {
      await db.runAsync('UPDATE transaction_splits SET is_settled = 1 WHERE family_member_id = ?', [entity.id]);
    } else {
      await db.runAsync('UPDATE transaction_splits SET is_settled = 1 WHERE contact_id = ?', [entity.id]);
    }
    for (const s of affectedSplits) {
      await enqueueSync('transaction_splits', 'upsert', { ...s, is_settled: true });
    }
    await reloadLocal();
    if (isOnline && affectedSplits.length > 0) flushPendingSync().catch(() => {});
  };

  const addCategory = async (name: string, type: 'expense' | 'income') => {
    const cat: Category = { name: name.trim(), type };
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO categories (name, type) VALUES (?, ?)', [cat.name, cat.type]);
    await enqueueSync('categories', 'upsert', cat);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteCategory = async (name: string, type: 'expense' | 'income') => {
    const db = await getDb();
    await db.runAsync('DELETE FROM categories WHERE name = ? AND type = ?', [name, type]);
    await enqueueSync('categories', 'delete', { name, type });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const upsertBudgetGoal = async (category: string, limitAmount: number) => {
    const goal: BudgetGoal = { category, limit_amount: limitAmount };
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO budget_goals (category, limit_amount) VALUES (?, ?)', [
      goal.category,
      goal.limit_amount,
    ]);
    await enqueueSync('budget_goals', 'upsert', goal);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteBudgetGoal = async (category: string) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM budget_goals WHERE category = ?', [category]);
    await enqueueSync('budget_goals', 'delete', { category });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addSavingsGoal = async (goalData: Omit<SavingsGoal, 'id'>) => {
    const goal: SavingsGoal = { ...goalData, id: nextId() };
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO savings_goals (id, name, target_amount, current_amount, category) VALUES (?, ?, ?, ?, ?)',
      [goal.id, goal.name, goal.target_amount, goal.current_amount, goal.category]
    );
    await enqueueSync('savings_goals', 'upsert', goal);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const updateSavingsGoal = async (goal: SavingsGoal) => {
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO savings_goals (id, name, target_amount, current_amount, category) VALUES (?, ?, ?, ?, ?)',
      [goal.id, goal.name, goal.target_amount, goal.current_amount, goal.category]
    );
    await enqueueSync('savings_goals', 'upsert', goal);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteSavingsGoal = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM savings_goals WHERE id = ?', [id]);
    await enqueueSync('savings_goals', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addCreditCard = async (cardData: Omit<CreditCard, 'id'>) => {
    const card: CreditCard = { ...cardData, id: nextId() };
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO credit_cards (id, card_name, owner_name, credit_limit, color) VALUES (?, ?, ?, ?, ?)',
      [card.id, card.card_name, card.owner_name, card.credit_limit, card.color]
    );
    await enqueueSync('credit_cards', 'upsert', card);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteCreditCard = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM credit_cards WHERE id = ?', [id]);
    await enqueueSync('credit_cards', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addCustomWallet = async (walletData: Omit<CustomWallet, 'id'>) => {
    const wallet: CustomWallet = { ...walletData, id: nextId() };
    const db = await getDb();
    await db.runAsync('INSERT OR REPLACE INTO custom_wallets (id, name, color) VALUES (?, ?, ?)', [
      wallet.id,
      wallet.name,
      wallet.color,
    ]);
    await enqueueSync('custom_wallets', 'upsert', wallet);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteCustomWallet = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM custom_wallets WHERE id = ?', [id]);
    await enqueueSync('custom_wallets', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const addRecurringTransaction = async (recData: Omit<RecurringTransaction, 'id'>) => {
    const rec: RecurringTransaction = { ...recData, id: nextId() };
    const db = await getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO recurring_transactions
        (id, amount, notes, type, source_wallet, category, interval_type, last_applied_date, next_due_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rec.id,
        Math.abs(rec.amount),
        rec.notes || '',
        rec.type,
        rec.source_wallet,
        rec.category || 'Other',
        rec.interval_type,
        rec.last_applied_date || 0,
        rec.next_due_date || 0,
        rec.is_active ? 1 : 0,
      ]
    );
    await enqueueSync('recurring_transactions', 'upsert', rec);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const toggleRecurringTransaction = async (rec: RecurringTransaction) => {
    const updated: RecurringTransaction = { ...rec, is_active: !rec.is_active };
    const db = await getDb();
    await db.runAsync('UPDATE recurring_transactions SET is_active = ? WHERE id = ?', [
      updated.is_active ? 1 : 0,
      updated.id,
    ]);
    await enqueueSync('recurring_transactions', 'upsert', updated);
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const deleteRecurringTransaction = async (id: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM recurring_transactions WHERE id = ?', [id]);
    await enqueueSync('recurring_transactions', 'delete', { id });
    await reloadLocal();
    if (isOnline) flushPendingSync().catch(() => {});
  };

  const importTransactionsBulk = async (rows: Omit<Transaction, 'id'>[]): Promise<number> => {
    if (rows.length === 0) return 0;
    const db = await getDb();
    const base = Date.now() * 1000;
    let count = 0;
    await db.withTransactionAsync(async () => {
      for (const r of rows) {
        const cleanAmt = Math.round(Math.abs(r.amount) * 100) / 100;
        if (!cleanAmt || !isFinite(cleanAmt)) continue;
        const newTx: Transaction = { ...r, id: base + count, amount: cleanAmt };
        await db.runAsync(
          `INSERT OR REPLACE INTO transactions
            (id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, recurring_transaction_id, custom_wallet_id, destination_custom_wallet_id, contact_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newTx.id,
            newTx.amount,
            newTx.date,
            newTx.notes || '',
            newTx.type,
            newTx.source_wallet,
            newTx.destination_wallet ?? null,
            newTx.family_member_id ?? null,
            newTx.direction ?? null,
            newTx.category || 'Other',
            newTx.credit_card_id ?? null,
            newTx.recurring_transaction_id ?? null,
            newTx.custom_wallet_id ?? null,
            newTx.destination_custom_wallet_id ?? null,
            newTx.contact_id ?? null,
          ]
        );
        await db.runAsync(
          'INSERT INTO pending_sync (table_name, action, payload, created_at) VALUES (?, ?, ?, ?)',
          ['transactions', 'upsert', JSON.stringify(newTx), Date.now()]
        );
        count++;
      }
    });
    await reloadLocal();
    if (isOnline && count > 0) flushPendingSync().catch(() => {});
    return count;
  };

  const wipeAllData = async () => {
    await clearAllLocalData();
    await reloadLocal();
  };

  return (
    <LedgerlyDataContext.Provider
      value={{
        loading,
        syncing,
        isOnline,
        pendingCount,
        transactions,
        familyMembers,
        creditCards,
        customWallets,
        savingsGoals,
        budgetGoals,
        recurringTransactions,
        categories,
        expenseCategories,
        incomeCategories,
        contacts,
        splits,
        ledgerEntities,
        expenseBalance,
        savingsBalance,
        streak,
        totalSpending90Days,
        totalCreditCardSpending,
        monthlyProjection,
        forecast,
        forceShowPeopleTab,
        hasPeopleData,
        showPeopleTab,
        toggleShowPeopleTab,
        refreshData,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addFamilyMember,
        deleteFamilyMember,
        addContact,
        deleteContact,
        settleUpEntity,
        addCategory,
        deleteCategory,
        upsertBudgetGoal,
        deleteBudgetGoal,
        addSavingsGoal,
        updateSavingsGoal,
        deleteSavingsGoal,
        addCreditCard,
        deleteCreditCard,
        addCustomWallet,
        deleteCustomWallet,
        addRecurringTransaction,
        toggleRecurringTransaction,
        deleteRecurringTransaction,
        importTransactionsBulk,
        wipeAllData,
      }}
    >
      {children}
    </LedgerlyDataContext.Provider>
  );
};

export function useLedgerlyData(): LedgerlyDataContextType {
  const ctx = useContext(LedgerlyDataContext);
  if (!ctx) throw new Error('useLedgerlyData must be used within LedgerlyDataProvider');
  return ctx;
}
