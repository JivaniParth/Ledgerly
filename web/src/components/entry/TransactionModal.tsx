import React, { useState, useEffect } from 'react';
import { X, Divide, AlertCircle, ChevronDown, Sparkles, UserPlus } from 'lucide-react';
import {
  Transaction,
  WalletType,
  TransactionDirection,
  FamilyMember,
  CreditCard,
  CustomWallet,
  Contact,
  TransactionSplit,
} from '../../lib/types';
import { AmountInputField } from '../common/AmountInputField';
import { evaluateMathExpression, formatIndianCurrency } from '../../lib/amountUtils';
import { parseQuickTextEntry } from '../../lib/quickTextParser';

type EntryMode = 'expense' | 'income' | 'wallet_transfer' | 'borrow_lend';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    txData: Omit<Transaction, 'id'>,
    splitsData?: Omit<TransactionSplit, 'id' | 'transaction_id'>[]
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdate?: (tx: Transaction) => Promise<{ success: boolean; error?: string }>;
  onAddFamilyMember?: (name: string, relationship: string) => Promise<{ success: boolean; error?: string; member?: FamilyMember } | any>;
  editingTransaction?: Transaction | null;
  familyMembers: FamilyMember[];
  creditCards: CreditCard[];
  customWallets: CustomWallet[];
  contacts: Contact[];
  expenseCategories: string[];
  incomeCategories: string[];
  expenseBalance?: number;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  onUpdate,
  onAddFamilyMember,
  editingTransaction,
  familyMembers,
  creditCards,
  customWallets,
  contacts,
  expenseCategories,
  incomeCategories,
  expenseBalance = 0,
}) => {
  const [mode, setMode] = useState<EntryMode>('expense');
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Quick Text offline pre-fill
  const [quickText, setQuickText] = useState('');
  const [quickTextMsg, setQuickTextMsg] = useState<string | null>(null);

  // Common Fields
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 16));
  const [category, setCategory] = useState<string>('Groceries');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Expense / Income State
  const [expenseWalletType, setExpenseWalletType] = useState<WalletType>('EXPENSE_WALLET');
  const [incomeWalletType, setIncomeWalletType] = useState<WalletType>('EXPENSE_WALLET');
  const [selectedCreditCardId, setSelectedCreditCardId] = useState<number | null>(null);
  const [selectedCustomWalletId, setSelectedCustomWalletId] = useState<number | null>(null);

  // Optional Family Support selector (saves as FAMILY_TRANSFER with selected category)
  const [forFamilyMemberId, setForFamilyMemberId] = useState<number | null>(null);
  const [showQuickAddPerson, setShowQuickAddPerson] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRel, setNewPersonRel] = useState('Parent');
  const [addingPerson, setAddingPerson] = useState(false);

  // Split Engine (mutually exclusive with For: Family Member)
  const [isSplitting, setIsSplitting] = useState<boolean>(false);
  const [isEqualSplit, setIsEqualSplit] = useState<boolean>(true);
  const [selectedSplitEntities, setSelectedSplitEntities] = useState<Record<string, boolean>>({});
  const [customSplitAmounts, setCustomSplitAmounts] = useState<Record<string, string>>({});

  // Wallet Transfer State
  const [transferSourceWallet, setTransferSourceWallet] = useState<WalletType>('EXPENSE_WALLET');
  const [transferDestWallet, setTransferDestWallet] = useState<WalletType>('SAVINGS_WALLET');
  const [transferSourceCustomId, setTransferSourceCustomId] = useState<number | null>(null);
  const [transferDestCustomId, setTransferDestCustomId] = useState<number | null>(null);
  const [transferRepayCardId, setTransferRepayCardId] = useState<number | null>(null);

  // Borrow / Lend State
  const [borrowLendTargetKey, setBorrowLendTargetKey] = useState<string>('');
  const [borrowLendDirection, setBorrowLendDirection] = useState<TransactionDirection>('LENT');
  const [borrowLendWallet, setBorrowLendWallet] = useState<WalletType>('EXPENSE_WALLET');
  const [borrowLendCustomId, setBorrowLendCustomId] = useState<number | null>(null);
  const [borrowLendCardId, setBorrowLendCardId] = useState<number | null>(null);

  useEffect(() => {
    setShowMoreMenu(false);
    setQuickText('');
    setQuickTextMsg(null);
    setShowQuickAddPerson(false);
    setNewPersonName('');

    if (editingTransaction) {
      setAmount(String(editingTransaction.amount));
      setNotes(editingTransaction.notes || '');
      const d = new Date(editingTransaction.date);
      setDate(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
      setCategory(editingTransaction.category || 'Other');
      setIsSplitting(false);
      setSelectedSplitEntities({});
      setCustomSplitAmounts({});

      switch (editingTransaction.type) {
        case 'PERSONAL_EXPENSE':
          setMode('expense');
          setForFamilyMemberId(null);
          setExpenseWalletType(editingTransaction.source_wallet);
          setSelectedCreditCardId(editingTransaction.credit_card_id || null);
          setSelectedCustomWalletId(editingTransaction.custom_wallet_id || null);
          break;
        case 'PERSONAL_INCOME':
          setMode('income');
          setForFamilyMemberId(null);
          setIncomeWalletType(editingTransaction.source_wallet);
          setSelectedCustomWalletId(editingTransaction.custom_wallet_id || null);
          break;
        case 'FAMILY_TRANSFER':
          if (editingTransaction.direction === 'RECEIVED_FROM_THEM') {
            setMode('income');
            setIncomeWalletType(editingTransaction.source_wallet);
          } else {
            setMode('expense');
            setExpenseWalletType(editingTransaction.source_wallet);
          }
          setForFamilyMemberId(editingTransaction.family_member_id || null);
          setSelectedCreditCardId(editingTransaction.credit_card_id || null);
          setSelectedCustomWalletId(editingTransaction.custom_wallet_id || null);
          break;
        case 'WALLET_TRANSFER':
          setMode('wallet_transfer');
          setForFamilyMemberId(null);
          setTransferSourceWallet(editingTransaction.source_wallet);
          setTransferDestWallet(editingTransaction.destination_wallet || 'SAVINGS_WALLET');
          setTransferSourceCustomId(editingTransaction.custom_wallet_id || null);
          setTransferDestCustomId(editingTransaction.destination_custom_wallet_id || null);
          setTransferRepayCardId(editingTransaction.credit_card_id || null);
          break;
        case 'BORROW_LEND':
          setMode('borrow_lend');
          setForFamilyMemberId(null);
          if (editingTransaction.contact_id) {
            setBorrowLendTargetKey(`C_${editingTransaction.contact_id}`);
          } else if (editingTransaction.family_member_id) {
            setBorrowLendTargetKey(`F_${editingTransaction.family_member_id}`);
          }
          setBorrowLendDirection(editingTransaction.direction || 'LENT');
          setBorrowLendWallet(editingTransaction.source_wallet);
          setBorrowLendCardId(editingTransaction.credit_card_id || null);
          setBorrowLendCustomId(editingTransaction.custom_wallet_id || null);
          break;
      }
    } else {
      const now = new Date();
      setMode('expense');
      setAmount('');
      setNotes('');
      setDate(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
      setCategory(expenseCategories[0] || 'Groceries');
      setExpenseWalletType('EXPENSE_WALLET');
      setIncomeWalletType('EXPENSE_WALLET');
      setForFamilyMemberId(null);
      setIsSplitting(false);
      setSelectedSplitEntities({});
      setCustomSplitAmounts({});
      if (creditCards.length > 0) setSelectedCreditCardId(creditCards[0].id);
      if (customWallets.length > 0) setSelectedCustomWalletId(customWallets[0].id);
      if (contacts.length > 0) setBorrowLendTargetKey(`C_${contacts[0].id}`);
      else if (familyMembers.length > 0) setBorrowLendTargetKey(`F_${familyMembers[0].id}`);
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingTransaction, isOpen]);

  if (!isOpen) return null;

  const handleApplyQuickText = () => {
    const parsed = parseQuickTextEntry(quickText, expenseCategories, incomeCategories);
    if (!parsed) {
      setQuickTextMsg('Include an amount like "250 lunch" or "1200 petrol card".');
      return;
    }
    setAmount(parsed.amount);
    setMode(parsed.type === 'PERSONAL_INCOME' ? 'income' : 'expense');
    if (parsed.categoryHint) {
      setCategory(parsed.categoryHint);
    } else if (parsed.type === 'PERSONAL_INCOME') {
      setCategory(incomeCategories[0] || 'Salary');
    }
    if (parsed.walletHint) {
      if (parsed.type === 'PERSONAL_INCOME') {
        setIncomeWalletType(parsed.walletHint === 'CREDIT_CARD' ? 'EXPENSE_WALLET' : parsed.walletHint);
      } else {
        setExpenseWalletType(parsed.walletHint);
        if (parsed.walletHint === 'CREDIT_CARD' && creditCards.length > 0 && !selectedCreditCardId) {
          setSelectedCreditCardId(creditCards[0].id);
        }
      }
    }
    if (parsed.notes) setNotes(parsed.notes);
    setQuickTextMsg(`Pre-filled ${parsed.type === 'PERSONAL_INCOME' ? 'Income' : 'Expense'} (${parsed.confidence} match). Review & save.`);
    setError(null);
  };

  const handleSelectFamilyMember = (val: string) => {
    if (!val) {
      setForFamilyMemberId(null);
      return;
    }
    const id = Number(val);
    setForFamilyMemberId(id);
    // Mutual exclusivity: Family Support is non-debt; Split Bill tracks debt
    if (isSplitting) {
      setIsSplitting(false);
      setSelectedSplitEntities({});
      setCustomSplitAmounts({});
    }
  };

  const handleToggleSplit = (checked: boolean) => {
    setIsSplitting(checked);
    // Mutual exclusivity: clear Family Support if splitting
    if (checked && forFamilyMemberId !== null) {
      setForFamilyMemberId(null);
    }
  };

  const handleQuickAddPerson = async () => {
    if (!onAddFamilyMember || !newPersonName.trim()) return;
    setAddingPerson(true);
    const res = await onAddFamilyMember(newPersonName.trim(), newPersonRel);
    setAddingPerson(false);
    if (res?.success) {
      if (res.member?.id) {
        setForFamilyMemberId(res.member.id);
        setIsSplitting(false);
      }
      setNewPersonName('');
      setShowQuickAddPerson(false);
    } else {
      setError(res?.error || 'Could not add person.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = (amount || '').toString().replace(/,/g, '').trim();
    const evaluated = evaluateMathExpression(rawAmount) || rawAmount;
    const numAmount = parseFloat(evaluated);
    if (isNaN(numAmount) || numAmount <= 0 || !isFinite(numAmount)) {
      setError('Please enter a valid positive number.');
      return;
    }
    const cleanAmount = Math.round(numAmount * 100) / 100;

    setSubmitting(true);
    setError(null);

    const timestamp = new Date(date).getTime() || Date.now();

    try {
      if (editingTransaction && onUpdate) {
        let updated: Transaction;
        if (mode === 'expense') {
          updated = {
            ...editingTransaction,
            amount: cleanAmount,
            notes,
            date: timestamp,
            category,
            type: forFamilyMemberId ? 'FAMILY_TRANSFER' : 'PERSONAL_EXPENSE',
            direction: forFamilyMemberId ? 'GIVEN_TO_THEM' : null,
            family_member_id: forFamilyMemberId || null,
            source_wallet: expenseWalletType,
            credit_card_id: expenseWalletType === 'CREDIT_CARD' ? selectedCreditCardId : null,
            custom_wallet_id: expenseWalletType === 'TEMPORARY_WALLET' ? selectedCustomWalletId : null,
          };
        } else if (mode === 'income') {
          updated = {
            ...editingTransaction,
            amount: cleanAmount,
            notes,
            date: timestamp,
            category,
            type: forFamilyMemberId ? 'FAMILY_TRANSFER' : 'PERSONAL_INCOME',
            direction: forFamilyMemberId ? 'RECEIVED_FROM_THEM' : null,
            family_member_id: forFamilyMemberId || null,
            source_wallet: incomeWalletType,
            credit_card_id: null,
            custom_wallet_id: incomeWalletType === 'TEMPORARY_WALLET' ? selectedCustomWalletId : null,
          };
        } else {
          updated = {
            ...editingTransaction,
            amount: cleanAmount,
            notes,
            date: timestamp,
            category: 'Other',
          };
        }

        const res = await onUpdate(updated);
        if (!res.success) {
          setError(res.error || 'Failed to update transaction.');
          setSubmitting(false);
          return;
        }
      } else {
        let txData: Omit<Transaction, 'id'>;
        let splitsData: Omit<TransactionSplit, 'id' | 'transaction_id'>[] = [];

        if (mode === 'expense') {
          if (expenseWalletType === 'CREDIT_CARD' && !selectedCreditCardId) {
            setError('Please select a credit card.');
            setSubmitting(false);
            return;
          }
          if (expenseWalletType === 'TEMPORARY_WALLET' && !selectedCustomWalletId) {
            setError('Please select a custom wallet.');
            setSubmitting(false);
            return;
          }

          txData = {
            amount: cleanAmount,
            notes,
            date: timestamp,
            type: forFamilyMemberId ? 'FAMILY_TRANSFER' : 'PERSONAL_EXPENSE',
            source_wallet: expenseWalletType,
            direction: forFamilyMemberId ? 'GIVEN_TO_THEM' : null,
            family_member_id: forFamilyMemberId || null,
            category,
            credit_card_id: expenseWalletType === 'CREDIT_CARD' ? selectedCreditCardId : null,
            custom_wallet_id: expenseWalletType === 'TEMPORARY_WALLET' ? selectedCustomWalletId : null,
          };

          if (isSplitting && !forFamilyMemberId) {
            const activeEntityKeys = Object.keys(selectedSplitEntities).filter(
              (k) => selectedSplitEntities[k]
            );
            if (activeEntityKeys.length > 0) {
              const totalPeople = activeEntityKeys.length + 1;
              const equalShare = cleanAmount / totalPeople;

              splitsData = activeEntityKeys.map((key) => {
                const isContact = key.startsWith('C_');
                const entityId = parseInt(key.slice(2), 10);
                const splitAmt = isEqualSplit
                  ? equalShare
                  : parseFloat(customSplitAmounts[key] || '0') || equalShare;

                return {
                  amount: Math.round(splitAmt * 100) / 100,
                  contact_id: isContact ? entityId : null,
                  family_member_id: !isContact ? entityId : null,
                  is_settled: false,
                };
              });
            }
          }
        } else if (mode === 'income') {
          if (incomeWalletType === 'TEMPORARY_WALLET' && !selectedCustomWalletId) {
            setError('Please select a custom wallet.');
            setSubmitting(false);
            return;
          }
          txData = {
            amount: cleanAmount,
            notes,
            date: timestamp,
            type: forFamilyMemberId ? 'FAMILY_TRANSFER' : 'PERSONAL_INCOME',
            source_wallet: incomeWalletType,
            direction: forFamilyMemberId ? 'RECEIVED_FROM_THEM' : null,
            family_member_id: forFamilyMemberId || null,
            category,
            custom_wallet_id: incomeWalletType === 'TEMPORARY_WALLET' ? selectedCustomWalletId : null,
          };
        } else if (mode === 'wallet_transfer') {
          if (
            transferSourceWallet === transferDestWallet &&
            (transferSourceWallet !== 'TEMPORARY_WALLET' || transferSourceCustomId === transferDestCustomId)
          ) {
            setError('Source and destination wallets must be different.');
            setSubmitting(false);
            return;
          }
          if (transferSourceWallet === 'TEMPORARY_WALLET' && !transferSourceCustomId) {
            setError('Please select the source custom wallet.');
            setSubmitting(false);
            return;
          }
          if (transferDestWallet === 'TEMPORARY_WALLET' && !transferDestCustomId) {
            setError('Please select the destination custom wallet.');
            setSubmitting(false);
            return;
          }
          if (transferDestWallet === 'CREDIT_CARD' && !transferRepayCardId) {
            setError('Please select the credit card to repay.');
            setSubmitting(false);
            return;
          }
          txData = {
            amount: cleanAmount,
            notes,
            date: timestamp,
            type: 'WALLET_TRANSFER',
            source_wallet: transferSourceWallet,
            destination_wallet: transferDestWallet,
            category: 'Other',
            custom_wallet_id:
              transferSourceWallet === 'TEMPORARY_WALLET' ? transferSourceCustomId : null,
            destination_custom_wallet_id:
              transferDestWallet === 'TEMPORARY_WALLET' ? transferDestCustomId : null,
            credit_card_id:
              transferDestWallet === 'CREDIT_CARD' ? transferRepayCardId : null,
          };
        } else {
          if (!borrowLendTargetKey) {
            setError('Please select a person.');
            setSubmitting(false);
            return;
          }
          const isContact = borrowLendTargetKey.startsWith('C_');
          const personId = parseInt(borrowLendTargetKey.slice(2), 10);

          txData = {
            amount: cleanAmount,
            notes,
            date: timestamp,
            type: 'BORROW_LEND',
            source_wallet: borrowLendWallet,
            direction: borrowLendDirection,
            category: 'Other',
            contact_id: isContact ? personId : null,
            family_member_id: !isContact ? personId : null,
            credit_card_id: borrowLendWallet === 'CREDIT_CARD' ? borrowLendCardId : null,
            custom_wallet_id:
              borrowLendWallet === 'TEMPORARY_WALLET' ? borrowLendCustomId : null,
          };
        }

        const res = await onSubmit(txData, splitsData);
        if (!res.success) {
          setError(res.error || 'Failed to save transaction.');
          setSubmitting(false);
          return;
        }
      }

      onClose();
    } catch (err: any) {
      setError(err.message || 'Error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const isMoreActive = mode === 'wallet_transfer' || mode === 'borrow_lend';
  const moreLabel =
    mode === 'wallet_transfer'
      ? 'Wallet Transfer'
      : mode === 'borrow_lend'
      ? 'Borrow / Lend'
      : 'More';

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-lightBorder dark:border-darkBorder">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {editingTransaction ? 'Edit Transaction' : 'Log New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-darkCard transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Simplified 2-Tab Navigation + Compact "More" Menu */}
        {!editingTransaction && (
          <div className="flex items-center border-b border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard/40 px-3 relative">
            <button
              type="button"
              onClick={() => {
                setMode('expense');
                setCategory(expenseCategories[0] || 'Groceries');
                setShowMoreMenu(false);
              }}
              className={`flex-1 py-3 text-xs font-semibold transition-colors border-b-2 ${
                mode === 'expense'
                  ? 'border-finance-red text-finance-red bg-white dark:bg-darkSurface'
                  : 'border-transparent text-gray-600 dark:text-darkMuted hover:text-gray-900 dark:hover:text-darkText'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('income');
                setCategory(incomeCategories[0] || 'Salary');
                setIsSplitting(false);
                setShowMoreMenu(false);
              }}
              className={`flex-1 py-3 text-xs font-semibold transition-colors border-b-2 ${
                mode === 'income'
                  ? 'border-finance-green text-finance-green bg-white dark:bg-darkSurface'
                  : 'border-transparent text-gray-600 dark:text-darkMuted hover:text-gray-900 dark:hover:text-darkText'
              }`}
            >
              Income
            </button>
            <div className="relative flex-1">
              <button
                type="button"
                onClick={() => setShowMoreMenu((prev) => !prev)}
                className={`w-full py-3 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors border-b-2 ${
                  isMoreActive
                    ? 'border-finance-blue text-finance-blue dark:text-finance-blueLight bg-white dark:bg-darkSurface'
                    : 'border-transparent text-gray-600 dark:text-darkMuted hover:text-gray-900 dark:hover:text-darkText'
                }`}
              >
                <span>{moreLabel}</span>
                <ChevronDown size={14} />
              </button>
              {showMoreMenu && (
                <div className="absolute right-0 top-full mt-1 w-48 rounded-xl bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder shadow-xl z-20 py-1 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('wallet_transfer');
                      setShowMoreMenu(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-darkCard"
                  >
                    Wallet Transfer / CC Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('borrow_lend');
                      setShowMoreMenu(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-darkCard"
                  >
                    Borrow / Lend (IOU)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Offline Deterministic Quick Text Bar */}
          {!editingTransaction && (mode === 'expense' || mode === 'income') && (
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/40 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-finance-blue shrink-0" />
                <input
                  type="text"
                  placeholder='Quick text: e.g. "250 lunch" or "1200 petrol card"'
                  value={quickText}
                  onChange={(e) => {
                    setQuickText(e.target.value);
                    if (quickTextMsg) setQuickTextMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyQuickText();
                    }
                  }}
                  className="flex-1 bg-transparent text-xs text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyQuickText}
                  className="px-2.5 py-1 rounded-lg bg-finance-blue text-white text-[11px] font-bold hover:bg-finance-blueDark shrink-0"
                >
                  Fill
                </button>
              </div>
              {quickTextMsg && (
                <p className="text-[11px] text-finance-blue dark:text-finance-blueLight font-medium">
                  {quickTextMsg}
                </p>
              )}
            </div>
          )}

          {/* Amount & Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <AmountInputField
              value={amount}
              onChange={(val) => {
                setAmount(val);
                if (error) setError(null);
              }}
              label="Amount"
              required
            />
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                Date & Time
              </label>
              <input
                type="datetime-local"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-finance-blue"
              />
            </div>
          </div>

          {mode === 'expense' &&
            expenseWalletType === 'EXPENSE_WALLET' &&
            (parseFloat(amount) || 0) > expenseBalance && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-amber-500" />
                <span>
                  Overdraft Warning: Amount exceeds available Expense balance (₹
                  {formatIndianCurrency(String(expenseBalance))}). Balance will go negative.
                </span>
              </div>
            )}

          {/* EXPENSE & INCOME SHARED: CATEGORY + OPTIONAL FAMILY SUPPORT */}
          {(mode === 'expense' || mode === 'income') && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    {mode === 'income' ? 'Income Category' : 'Category'}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-finance-blue"
                  >
                    {(mode === 'income' ? incomeCategories : expenseCategories).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Optional Family Support Selector */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      {mode === 'expense' ? 'For (Family Support)' : 'From (Family Support)'}
                    </label>
                    {onAddFamilyMember && (
                      <button
                        type="button"
                        onClick={() => setShowQuickAddPerson((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-finance-blue hover:underline"
                      >
                        <UserPlus size={12} />
                        <span>+ Add Person</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={forFamilyMemberId || ''}
                    onChange={(e) => handleSelectFamilyMember(e.target.value)}
                    disabled={mode === 'expense' && isSplitting}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-finance-blue"
                  >
                    <option value="">Personal (no family tag)</option>
                    {familyMembers.map((fm) => (
                      <option key={fm.id} value={fm.id}>
                        {fm.name} ({fm.relationship})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {showQuickAddPerson && onAddFamilyMember && (
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-darkCard/60 border border-lightBorder dark:border-darkBorder flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Name (e.g. Mom)"
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-1.5 rounded-lg border border-lightBorder dark:border-darkBorder bg-white dark:bg-darkSurface text-xs"
                  />
                  <select
                    value={newPersonRel}
                    onChange={(e) => setNewPersonRel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-lightBorder dark:border-darkBorder bg-white dark:bg-darkSurface text-xs"
                  >
                    {['Parent', 'Spouse', 'Sibling', 'Child', 'Relative', 'Other'].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={addingPerson || !newPersonName.trim()}
                    onClick={handleQuickAddPerson}
                    className="px-3 py-1.5 rounded-lg bg-finance-blue text-white text-xs font-bold disabled:opacity-50"
                  >
                    {addingPerson ? 'Adding...' : 'Add'}
                  </button>
                </div>
              )}

              {forFamilyMemberId && (
                <p className="text-[11px] text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/40 rounded-lg px-3 py-1.5">
                  Saved as <strong>Family Support</strong> (non-debt) under category{' '}
                  <strong>{category}</strong>. Counts toward monthly &amp; Overall budgets.
                </p>
              )}

              {/* Wallet Source */}
              {mode === 'expense' ? (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Paid From Wallet
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setExpenseWalletType('EXPENSE_WALLET')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        expenseWalletType === 'EXPENSE_WALLET'
                          ? 'bg-finance-blue/10 border-finance-blue text-finance-blue'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Expense Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpenseWalletType('CREDIT_CARD')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        expenseWalletType === 'CREDIT_CARD'
                          ? 'bg-finance-teal/10 border-finance-teal text-finance-teal'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Credit Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpenseWalletType('TEMPORARY_WALLET')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        expenseWalletType === 'TEMPORARY_WALLET'
                          ? 'bg-finance-gold/10 border-finance-gold text-finance-gold'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Sub-Wallet
                    </button>
                  </div>

                  {expenseWalletType === 'CREDIT_CARD' && (
                    <div className="mt-3">
                      <select
                        value={selectedCreditCardId || ''}
                        onChange={(e) => setSelectedCreditCardId(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                      >
                        {creditCards.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.card_name} ({c.owner_name})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {expenseWalletType === 'TEMPORARY_WALLET' && (
                    <div className="mt-3">
                      <select
                        value={selectedCustomWalletId || ''}
                        onChange={(e) => setSelectedCustomWalletId(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                      >
                        {customWallets.map((cw) => (
                          <option key={cw.id} value={cw.id}>
                            {cw.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Deposit Into Wallet
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setIncomeWalletType('EXPENSE_WALLET')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        incomeWalletType === 'EXPENSE_WALLET'
                          ? 'bg-finance-blue/10 border-finance-blue text-finance-blue'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Expense Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncomeWalletType('SAVINGS_WALLET')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        incomeWalletType === 'SAVINGS_WALLET'
                          ? 'bg-finance-green/10 border-finance-green text-finance-green'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Savings Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncomeWalletType('TEMPORARY_WALLET')}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        incomeWalletType === 'TEMPORARY_WALLET'
                          ? 'bg-finance-gold/10 border-finance-gold text-finance-gold'
                          : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                      }`}
                    >
                      Sub-Wallet
                    </button>
                  </div>

                  {incomeWalletType === 'TEMPORARY_WALLET' && (
                    <div className="mt-3">
                      <select
                        value={selectedCustomWalletId || ''}
                        onChange={(e) => setSelectedCustomWalletId(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                      >
                        {customWallets.map((cw) => (
                          <option key={cw.id} value={cw.id}>
                            {cw.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Split Bill (only on Expense, mutually exclusive with For: Family Member) */}
              {mode === 'expense' && !editingTransaction && (
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-darkCard/50 border border-lightBorder dark:border-darkBorder space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Divide size={16} className="text-finance-blue" />
                      <div>
                        <span className="text-xs font-bold text-gray-900 dark:text-white block">
                          Split this expense
                        </span>
                        <span className="text-[10px] text-gray-500 dark:text-darkMuted">
                          {forFamilyMemberId
                            ? 'Disabled while Family Support is selected (Family Support is non-debt).'
                            : 'Tracks money owed back in People → IOUs & Splits.'}
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSplitting}
                      disabled={Boolean(forFamilyMemberId)}
                      onChange={(e) => handleToggleSplit(e.target.checked)}
                      className="w-4 h-4 rounded text-finance-blue focus:ring-finance-blue disabled:opacity-40"
                    />
                  </div>

                  {isSplitting && !forFamilyMemberId && (
                    <div className="space-y-3 pt-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEqualSplit(true)}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${
                            isEqualSplit
                              ? 'bg-finance-blue text-white border-finance-blue'
                              : 'border-lightBorder dark:border-darkBorder text-gray-600 dark:text-darkMuted'
                          }`}
                        >
                          Split Equally
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEqualSplit(false)}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border ${
                            !isEqualSplit
                              ? 'bg-finance-blue text-white border-finance-blue'
                              : 'border-lightBorder dark:border-darkBorder text-gray-600 dark:text-darkMuted'
                          }`}
                        >
                          Custom Amounts
                        </button>
                      </div>

                      <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                        {contacts.map((c) => {
                          const key = `C_${c.id}`;
                          const isChecked = !!selectedSplitEntities[key];
                          return (
                            <div
                              key={key}
                              className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder text-xs"
                            >
                              <label className="flex items-center gap-2 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    setSelectedSplitEntities({
                                      ...selectedSplitEntities,
                                      [key]: e.target.checked,
                                    })
                                  }
                                  className="w-3.5 h-3.5 rounded text-finance-blue"
                                />
                                <span className="font-medium text-gray-800 dark:text-gray-200">
                                  {c.name} (Contact)
                                </span>
                              </label>
                              {isChecked && !isEqualSplit && (
                                <input
                                  type="number"
                                  placeholder="Amount"
                                  value={customSplitAmounts[key] || ''}
                                  onChange={(e) =>
                                    setCustomSplitAmounts({
                                      ...customSplitAmounts,
                                      [key]: e.target.value,
                                    })
                                  }
                                  className="w-24 px-2 py-1 rounded border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
                                />
                              )}
                            </div>
                          );
                        })}

                        {familyMembers.map((fm) => {
                          const key = `F_${fm.id}`;
                          const isChecked = !!selectedSplitEntities[key];
                          return (
                            <div
                              key={key}
                              className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder text-xs"
                            >
                              <label className="flex items-center gap-2 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    setSelectedSplitEntities({
                                      ...selectedSplitEntities,
                                      [key]: e.target.checked,
                                    })
                                  }
                                  className="w-3.5 h-3.5 rounded text-finance-blue"
                                />
                                <span className="font-medium text-gray-800 dark:text-gray-200">
                                  {fm.name} ({fm.relationship})
                                </span>
                              </label>
                              {isChecked && !isEqualSplit && (
                                <input
                                  type="number"
                                  placeholder="Amount"
                                  value={customSplitAmounts[key] || ''}
                                  onChange={(e) =>
                                    setCustomSplitAmounts({
                                      ...customSplitAmounts,
                                      [key]: e.target.value,
                                    })
                                  }
                                  className="w-24 px-2 py-1 rounded border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* WALLET TRANSFER */}
          {mode === 'wallet_transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Source Wallet (From)
                </label>
                <select
                  value={transferSourceWallet}
                  onChange={(e) => setTransferSourceWallet(e.target.value as WalletType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                >
                  <option value="EXPENSE_WALLET">Expense Wallet</option>
                  <option value="SAVINGS_WALLET">Savings Wallet</option>
                  <option value="TEMPORARY_WALLET">Sub-Wallet</option>
                </select>
                {transferSourceWallet === 'TEMPORARY_WALLET' && (
                  <select
                    value={transferSourceCustomId || ''}
                    onChange={(e) => setTransferSourceCustomId(Number(e.target.value))}
                    className="w-full mt-2 px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs"
                  >
                    {customWallets.map((cw) => (
                      <option key={cw.id} value={cw.id}>
                        {cw.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Destination Wallet (To)
                </label>
                <select
                  value={transferDestWallet}
                  onChange={(e) => setTransferDestWallet(e.target.value as WalletType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                >
                  <option value="EXPENSE_WALLET">Expense Wallet</option>
                  <option value="SAVINGS_WALLET">Savings Wallet</option>
                  <option value="CREDIT_CARD">Credit Card (Repayment)</option>
                  <option value="TEMPORARY_WALLET">Sub-Wallet</option>
                </select>

                {transferDestWallet === 'CREDIT_CARD' && (
                  <select
                    value={transferRepayCardId || ''}
                    onChange={(e) => setTransferRepayCardId(Number(e.target.value))}
                    className="w-full mt-2 px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs"
                  >
                    {creditCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.card_name} ({c.owner_name})
                      </option>
                    ))}
                  </select>
                )}

                {transferDestWallet === 'TEMPORARY_WALLET' && (
                  <select
                    value={transferDestCustomId || ''}
                    onChange={(e) => setTransferDestCustomId(Number(e.target.value))}
                    className="w-full mt-2 px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs"
                  >
                    {customWallets.map((cw) => (
                      <option key={cw.id} value={cw.id}>
                        {cw.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {/* BORROW / LEND */}
          {mode === 'borrow_lend' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Person (Contact or Family)
                </label>
                <select
                  value={borrowLendTargetKey}
                  onChange={(e) => setBorrowLendTargetKey(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                >
                  <optgroup label="Contacts">
                    {contacts.map((c) => (
                      <option key={`C_${c.id}`} value={`C_${c.id}`}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Family Members">
                    {familyMembers.map((fm) => (
                      <option key={`F_${fm.id}`} value={`F_${fm.id}`}>
                        {fm.name} ({fm.relationship})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Direction
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBorrowLendDirection('LENT')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                      borrowLendDirection === 'LENT'
                        ? 'bg-finance-red/10 border-finance-red text-finance-red'
                        : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                    }`}
                  >
                    I Lent (Given to them)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBorrowLendDirection('BORROWED')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                      borrowLendDirection === 'BORROWED'
                        ? 'bg-finance-green/10 border-finance-green text-finance-green'
                        : 'border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted'
                    }`}
                  >
                    I Borrowed (Received from them)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Wallet Used
                </label>
                <select
                  value={borrowLendWallet}
                  onChange={(e) => setBorrowLendWallet(e.target.value as WalletType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs"
                >
                  <option value="EXPENSE_WALLET">Expense Wallet</option>
                  <option value="SAVINGS_WALLET">Savings Wallet</option>
                  <option value="CREDIT_CARD">Credit Card</option>
                  <option value="TEMPORARY_WALLET">Sub-Wallet</option>
                </select>

                {borrowLendWallet === 'CREDIT_CARD' && (
                  <select
                    value={borrowLendCardId || ''}
                    onChange={(e) => setBorrowLendCardId(Number(e.target.value))}
                    className="w-full mt-2 px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs"
                  >
                    {creditCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.card_name} ({c.owner_name})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {/* Notes / Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              Notes / Description
            </label>
            <input
              type="text"
              placeholder="e.g. Dinner with team, Grocery shopping"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-finance-blue"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-lightBorder dark:border-darkBorder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted text-xs font-semibold hover:bg-gray-100 dark:hover:bg-darkCard transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-finance-blue hover:bg-finance-blueDark text-white text-xs font-bold shadow-md transition-all disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingTransaction
                ? 'Update Transaction'
                : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
