import type { BudgetGoal, RecurringTransaction, Transaction, TransactionType, WalletType } from './types.ts';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getTransactionTypeLabel(type: TransactionType): string {
  switch (type) {
    case 'PERSONAL_EXPENSE':
      return 'Expense';
    case 'PERSONAL_INCOME':
      return 'Income';
    case 'FAMILY_TRANSFER':
      return 'Family Support';
    case 'WALLET_TRANSFER':
      return 'Wallet Transfer';
    case 'BORROW_LEND':
      return 'Borrow / Lend';
  }
}

export interface SafeToSpendForecast {
  overallBudgetLimit: number | null;
  overallSpentThisMonth: number;
  remainingMonthlyBudget: number | null;
  upcomingRecurringExpenses: {
    id: number;
    notes: string;
    category: string;
    amount: number;
    next_due_date: number;
    source_wallet: WalletType;
  }[];
  upcomingRecurringTotal30d: number;
  projectedExpenseBalance30d: number;
  safeToSpend: number;
  overdraftRisk: boolean;
}

/**
 * Computes "Safe to Spend" and next-30-day recurring bill overdraft forecast.
 */
export function calculateSafeToSpendForecast(
  expenseBalance: number,
  transactions: Transaction[],
  budgetGoals: BudgetGoal[],
  recurringTransactions: RecurringTransaction[],
  now: number = Date.now()
): SafeToSpendForecast {
  const thirtyDaysLater = now + 30 * 24 * 60 * 60 * 1000;
  const overallGoal = budgetGoals.find((g) => g.category?.toLowerCase() === 'overall');
  const overallBudgetLimit = overallGoal && overallGoal.limit_amount > 0 ? overallGoal.limit_amount : null;
  const overallSpentThisMonth = calculateBudgetSpent(transactions, 'Overall', now);
  const remainingMonthlyBudget =
    overallBudgetLimit !== null ? round2(overallBudgetLimit - overallSpentThisMonth) : null;

  const upcomingRecurringExpenses = recurringTransactions
    .filter(
      (r) =>
        r.is_active &&
        r.type === 'PERSONAL_EXPENSE' &&
        r.next_due_date >= now &&
        r.next_due_date <= thirtyDaysLater
    )
    .sort((a, b) => a.next_due_date - b.next_due_date)
    .map((r) => ({
      id: r.id,
      notes: r.notes || r.category,
      category: r.category,
      amount: round2(Math.abs(r.amount || 0)),
      next_due_date: r.next_due_date,
      source_wallet: r.source_wallet,
    }));

  const upcomingExpenseWalletTotal = upcomingRecurringExpenses
    .filter((r) => r.source_wallet === 'EXPENSE_WALLET')
    .reduce((sum, r) => sum + r.amount, 0);

  const upcomingRecurringTotal30d = round2(
    upcomingRecurringExpenses.reduce((sum, r) => sum + r.amount, 0)
  );
  const projectedExpenseBalance30d = round2(expenseBalance - upcomingExpenseWalletTotal);
  const safeToSpend =
    remainingMonthlyBudget !== null
      ? round2(remainingMonthlyBudget - upcomingRecurringTotal30d)
      : projectedExpenseBalance30d;

  return {
    overallBudgetLimit,
    overallSpentThisMonth,
    remainingMonthlyBudget,
    upcomingRecurringExpenses,
    upcomingRecurringTotal30d,
    projectedExpenseBalance30d,
    safeToSpend,
    overdraftRisk: projectedExpenseBalance30d < 0,
  };
}

export function calculateExpenseBalance(transactions: Transaction[]): number {
  let balance = 0.0;
  for (const t of transactions) {
    const amt = Math.abs(t.amount || 0);
    switch (t.type) {
      case 'PERSONAL_INCOME':
        if (t.source_wallet === 'EXPENSE_WALLET') {
          balance += amt;
        }
        break;
      case 'PERSONAL_EXPENSE':
        if (t.source_wallet === 'EXPENSE_WALLET') {
          balance -= amt;
        }
        break;
      case 'FAMILY_TRANSFER':
      case 'BORROW_LEND':
        if (t.source_wallet === 'EXPENSE_WALLET' || t.destination_wallet === 'EXPENSE_WALLET') {
          if (t.direction === 'RECEIVED_FROM_THEM' || t.direction === 'BORROWED') {
            balance += amt;
          } else if (t.direction === 'GIVEN_TO_THEM' || t.direction === 'LENT') {
            balance -= amt;
          }
        }
        break;
      case 'WALLET_TRANSFER':
        if (t.source_wallet === 'EXPENSE_WALLET') {
          balance -= amt;
        }
        if (t.destination_wallet === 'EXPENSE_WALLET') {
          balance += amt;
        }
        break;
    }
  }
  return round2(balance);
}

export function calculateSavingsBalance(transactions: Transaction[]): number {
  let balance = 0.0;
  for (const t of transactions) {
    const amt = Math.abs(t.amount || 0);
    switch (t.type) {
      case 'PERSONAL_INCOME':
        if (t.source_wallet === 'SAVINGS_WALLET') {
          balance += amt;
        }
        break;
      case 'PERSONAL_EXPENSE':
        if (t.source_wallet === 'SAVINGS_WALLET') {
          balance -= amt;
        }
        break;
      case 'FAMILY_TRANSFER':
      case 'BORROW_LEND':
        if (t.source_wallet === 'SAVINGS_WALLET' || t.destination_wallet === 'SAVINGS_WALLET') {
          if (t.direction === 'RECEIVED_FROM_THEM' || t.direction === 'BORROWED') {
            balance += amt;
          } else if (t.direction === 'GIVEN_TO_THEM' || t.direction === 'LENT') {
            balance -= amt;
          }
        }
        break;
      case 'WALLET_TRANSFER':
        if (t.source_wallet === 'SAVINGS_WALLET') {
          balance -= amt;
        }
        if (t.destination_wallet === 'SAVINGS_WALLET') {
          balance += amt;
        }
        break;
    }
  }
  return round2(balance);
}

export function calculateCustomWalletBalance(walletId: number, transactions: Transaction[]): number {
  let balance = 0.0;
  for (const t of transactions) {
    const amt = Math.abs(t.amount || 0);
    if (t.custom_wallet_id === walletId) {
      if (t.type === 'PERSONAL_INCOME') {
        balance += amt;
      } else if (t.type === 'PERSONAL_EXPENSE') {
        balance -= amt;
      } else if (t.type === 'FAMILY_TRANSFER' || t.type === 'BORROW_LEND') {
        if (t.direction === 'RECEIVED_FROM_THEM' || t.direction === 'BORROWED') {
          balance += amt;
        } else {
          balance -= amt;
        }
      } else if (t.type === 'WALLET_TRANSFER') {
        balance -= amt;
      }
    }
    if (t.destination_custom_wallet_id === walletId) {
      balance += amt;
    }
  }
  return round2(balance);
}

/**
 * Calculates current month's credit card usage / spend.
 * Resets to 0.00 at the start of each month regardless of bill repayments.
 */
export function calculateCreditCardSpend(
  cardId: number,
  transactions: Transaction[],
  monthOnly: boolean = true,
  now: number = Date.now()
): number {
  const ref = new Date(now);
  const currentMonthStart = new Date(ref.getFullYear(), ref.getMonth(), 1).getTime();

  let charges = 0.0;

  for (const t of transactions) {
    const txDate = typeof t.date === 'number' ? t.date : new Date(t.date).getTime();
    if (monthOnly && txDate < currentMonthStart) {
      continue;
    }

    const amt = Math.abs(t.amount || 0);
    if (t.credit_card_id === cardId && t.source_wallet === 'CREDIT_CARD') {
      if (
        t.type === 'PERSONAL_EXPENSE' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'GIVEN_TO_THEM') ||
        (t.type === 'BORROW_LEND' && t.direction === 'LENT')
      ) {
        charges += amt;
      }
    }
  }

  return round2(charges);
}

export function calculateCreditCardAllTimeSpend(
  cardId: number,
  transactions: Transaction[]
): number {
  return calculateCreditCardSpend(cardId, transactions, false);
}

/**
 * Calculates 90-day outflows and monthly cost projection.
 * Includes both PERSONAL_EXPENSE and FAMILY_TRANSFER (GIVEN_TO_THEM)
 * from EXPENSE_WALLET or CREDIT_CARD.
 */
export function calculate90DayOutflows(transactions: Transaction[], now: number = Date.now()): {
  totalSpending90Days: number;
  totalCreditCardSpending: number;
  monthlyProjection: number;
} {
  const ninetyDaysAgo = now - 90 * 24 * 60 * 60 * 1000;

  const isEligibleWallet = (t: Transaction) =>
    t.source_wallet === 'EXPENSE_WALLET' || t.source_wallet === 'CREDIT_CARD';

  const expenseOutflows = transactions.filter((t) => {
    return (
      t.date >= ninetyDaysAgo &&
      isEligibleWallet(t) &&
      (t.type === 'PERSONAL_EXPENSE' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'GIVEN_TO_THEM'))
    );
  });

  const creditCardOutflows = transactions.filter((t) => {
    return t.date >= ninetyDaysAgo && t.source_wallet === 'CREDIT_CARD';
  });

  const totalSpending90Days = round2(
    expenseOutflows.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0)
  );
  const totalCreditCardSpending = round2(
    creditCardOutflows.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0)
  );
  const monthlyProjection = round2(totalSpending90Days / 3.0);

  return {
    totalSpending90Days,
    totalCreditCardSpending,
    monthlyProjection,
  };
}

/**
 * Computes current-month spend for a budget goal category.
 * "Overall" aggregates all non-TEMPORARY_WALLET outflows (PERSONAL_EXPENSE + FAMILY_TRANSFER GIVEN_TO_THEM).
 */
export function calculateBudgetSpent(
  transactions: Transaction[],
  category: string,
  now: number = Date.now()
): number {
  const ref = new Date(now);
  const startOfMonth = new Date(ref.getFullYear(), ref.getMonth(), 1).getTime();
  const isOverall = category.toLowerCase() === 'overall';

  const total = transactions
    .filter((t) => {
      const txDate = typeof t.date === 'number' ? t.date : new Date(t.date).getTime();
      if (txDate < startOfMonth) return false;
      if (t.source_wallet === 'TEMPORARY_WALLET') return false;

      const matchesCategory =
        isOverall || (t.category && t.category.toLowerCase() === category.toLowerCase());
      if (!matchesCategory) return false;

      return (
        t.type === 'PERSONAL_EXPENSE' ||
        (t.type === 'FAMILY_TRANSFER' && t.direction === 'GIVEN_TO_THEM')
      );
    })
    .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

  return round2(total);
}

export function calculateStreak(transactions: Transaction[], now: number = Date.now()): number {
  if (!transactions.length) return 0;

  const formatKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const loggedDays = new Set<string>();
  for (const tx of transactions) {
    loggedDays.add(formatKey(new Date(tx.date)));
  }

  const refDate = new Date(now);
  const todayKey = formatKey(refDate);
  const yesterday = new Date(refDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatKey(yesterday);

  let checkDate = new Date(refDate);
  if (loggedDays.has(todayKey)) {
    // start from today
  } else if (loggedDays.has(yesterdayKey)) {
    checkDate = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (true) {
    const key = formatKey(checkDate);
    if (!loggedDays.has(key)) break;
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

export function formatCurrency(amount: number, currencySymbol: string = '₹'): string {
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}${currencySymbol}${formatted}`;
}

/**
 * Formats epoch timestamp or Date to Indian date format DD/MM/YYYY (e.g. 08/10/2026)
 */
export function formatIndianDate(date: number | string | Date): string {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Formats epoch timestamp or Date to 12-hour Indian time format (e.g. 01:15 PM)
 */
export function formatIndianTime(date: number | string | Date): string {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Formats epoch timestamp or Date to Indian date & time (e.g. 08/10/2026, 01:15 PM)
 */
export function formatIndianDateTime(date: number | string | Date): string {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return `${formatIndianDate(d)}, ${formatIndianTime(d)}`;
}
