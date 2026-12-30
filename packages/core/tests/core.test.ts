import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateExpenseBalance,
  calculateSavingsBalance,
  calculateCustomWalletBalance,
  calculateCreditCardSpend,
  calculate90DayOutflows,
  calculateBudgetSpent,
  calculateSafeToSpendForecast,
  getTransactionTypeLabel,
  parseQuickTextEntry,
  calculateStreak,
  formatCurrency,
  formatIndianDate,
  formatIndianTime,
  formatIndianDateTime,
  formatIndianCurrency,
  convertAmountToWords,
  evaluateMathExpression,
} from '../src/index.ts';
import type { Transaction } from '../src/types.ts';

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 1,
    amount: 0,
    date: new Date('2026-10-10T10:00:00+05:30').getTime(),
    notes: '',
    type: 'PERSONAL_EXPENSE',
    source_wallet: 'EXPENSE_WALLET',
    category: 'Food',
    ...overrides,
  };
}

test('balances preserve 2-decimal precision and handle all 5 transaction types', () => {
  const txs: Transaction[] = [
    makeTx({ id: 1, type: 'PERSONAL_INCOME', amount: 1000.1, source_wallet: 'EXPENSE_WALLET' }),
    makeTx({ id: 2, type: 'PERSONAL_INCOME', amount: 0.2, source_wallet: 'EXPENSE_WALLET' }),
    makeTx({ id: 3, type: 'PERSONAL_EXPENSE', amount: 250.3, source_wallet: 'EXPENSE_WALLET' }),
    makeTx({
      id: 4,
      type: 'WALLET_TRANSFER',
      amount: 200,
      source_wallet: 'EXPENSE_WALLET',
      destination_wallet: 'SAVINGS_WALLET',
    }),
    makeTx({
      id: 5,
      type: 'FAMILY_TRANSFER',
      amount: 100,
      source_wallet: 'EXPENSE_WALLET',
      direction: 'GIVEN_TO_THEM',
    }),
    makeTx({
      id: 6,
      type: 'BORROW_LEND',
      amount: 50,
      source_wallet: 'EXPENSE_WALLET',
      direction: 'BORROWED',
    }),
  ];

  assert.equal(calculateExpenseBalance(txs), 500);
  assert.equal(calculateSavingsBalance(txs), 200);
});

test('custom wallet balance tracks inflows and outflows accurately', () => {
  const txs: Transaction[] = [
    makeTx({
      id: 1,
      type: 'WALLET_TRANSFER',
      amount: 5000,
      source_wallet: 'EXPENSE_WALLET',
      destination_wallet: 'TEMPORARY_WALLET',
      destination_custom_wallet_id: 99,
    }),
    makeTx({
      id: 2,
      type: 'PERSONAL_EXPENSE',
      amount: 1234.56,
      source_wallet: 'TEMPORARY_WALLET',
      custom_wallet_id: 99,
    }),
    makeTx({
      id: 3,
      type: 'FAMILY_TRANSFER',
      amount: 200.44,
      source_wallet: 'TEMPORARY_WALLET',
      custom_wallet_id: 99,
      direction: 'RECEIVED_FROM_THEM',
    }),
  ];

  assert.equal(calculateCustomWalletBalance(99, txs), 3965.88);
});

test('credit card monthly spend resets each month and ignores repayments', () => {
  const now = new Date('2026-10-15T12:00:00Z').getTime();
  const prevMonth = new Date('2026-09-28T12:00:00Z').getTime();
  const thisMonth = new Date('2026-10-05T12:00:00Z').getTime();

  const txs: Transaction[] = [
    makeTx({ id: 1, date: prevMonth, amount: 3000, source_wallet: 'CREDIT_CARD', credit_card_id: 7 }),
    makeTx({ id: 2, date: thisMonth, amount: 1500, source_wallet: 'CREDIT_CARD', credit_card_id: 7 }),
    makeTx({
      id: 3,
      date: thisMonth,
      type: 'FAMILY_TRANSFER',
      direction: 'GIVEN_TO_THEM',
      amount: 500,
      source_wallet: 'CREDIT_CARD',
      credit_card_id: 7,
    }),
    makeTx({
      id: 4,
      date: thisMonth,
      type: 'WALLET_TRANSFER',
      amount: 1000,
      source_wallet: 'EXPENSE_WALLET',
      destination_wallet: 'CREDIT_CARD',
      credit_card_id: 7,
    }),
  ];

  assert.equal(calculateCreditCardSpend(7, txs, true, now), 2000);
  assert.equal(calculateCreditCardSpend(7, txs, false, now), 5000);
});

test('90-day outflows include FAMILY_TRANSFER GIVEN_TO_THEM from both EXPENSE_WALLET and CREDIT_CARD', () => {
  const now = new Date('2026-10-30T12:00:00Z').getTime();
  const tenDaysAgo = now - 10 * 24 * 60 * 60 * 1000;
  const hundredDaysAgo = now - 100 * 24 * 60 * 60 * 1000;

  const txs: Transaction[] = [
    makeTx({ id: 1, date: tenDaysAgo, amount: 3000, type: 'PERSONAL_EXPENSE', source_wallet: 'EXPENSE_WALLET' }),
    makeTx({
      id: 2,
      date: tenDaysAgo,
      amount: 1200,
      type: 'FAMILY_TRANSFER',
      direction: 'GIVEN_TO_THEM',
      source_wallet: 'EXPENSE_WALLET',
    }),
    makeTx({
      id: 3,
      date: tenDaysAgo,
      amount: 1800,
      type: 'FAMILY_TRANSFER',
      direction: 'GIVEN_TO_THEM',
      source_wallet: 'CREDIT_CARD',
    }),
    makeTx({
      id: 4,
      date: tenDaysAgo,
      amount: 900,
      type: 'FAMILY_TRANSFER',
      direction: 'RECEIVED_FROM_THEM',
      source_wallet: 'EXPENSE_WALLET',
    }),
    makeTx({ id: 5, date: hundredDaysAgo, amount: 5000, type: 'PERSONAL_EXPENSE', source_wallet: 'EXPENSE_WALLET' }),
  ];

  const result = calculate90DayOutflows(txs, now);
  assert.equal(result.totalSpending90Days, 6000);
  assert.equal(result.totalCreditCardSpending, 1800);
  assert.equal(result.monthlyProjection, 2000);
});

test('Overall budget aggregates non-TEMPORARY_WALLET outflows and preserves category filtering', () => {
  const now = new Date('2026-10-20T12:00:00Z').getTime();
  const inMonth = new Date('2026-10-08T12:00:00Z').getTime();
  const lastMonth = new Date('2026-09-20T12:00:00Z').getTime();

  const txs: Transaction[] = [
    makeTx({ id: 1, date: inMonth, amount: 500, category: 'Medical', source_wallet: 'EXPENSE_WALLET' }),
    makeTx({
      id: 2,
      date: inMonth,
      amount: 1500,
      type: 'FAMILY_TRANSFER',
      direction: 'GIVEN_TO_THEM',
      category: 'Medical',
      source_wallet: 'CREDIT_CARD',
    }),
    makeTx({
      id: 3,
      date: inMonth,
      amount: 999,
      category: 'Medical',
      source_wallet: 'TEMPORARY_WALLET',
    }),
    makeTx({ id: 4, date: inMonth, amount: 400, category: 'Groceries', source_wallet: 'EXPENSE_WALLET' }),
    makeTx({ id: 5, date: lastMonth, amount: 800, category: 'Groceries', source_wallet: 'EXPENSE_WALLET' }),
  ];

  assert.equal(calculateBudgetSpent(txs, 'Overall', now), 2400);
  assert.equal(calculateBudgetSpent(txs, 'medical', now), 2000);
  assert.equal(calculateBudgetSpent(txs, 'Groceries', now), 400);
});

test('calculateStreak counts consecutive days ending today or yesterday', () => {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date('2026-10-15T12:00:00').getTime();
  const txs: Transaction[] = [
    makeTx({ id: 1, date: now - day }),
    makeTx({ id: 2, date: now - 2 * day }),
    makeTx({ id: 3, date: now - 3 * day }),
    makeTx({ id: 4, date: now - 5 * day }),
  ];

  assert.equal(calculateStreak(txs, now), 3);
  assert.equal(calculateStreak([makeTx({ id: 5, date: now - 2 * day })], now), 0);
});

test('Indian locale currency, date, time, and words formatting work accurately', () => {
  assert.equal(formatCurrency(125000), '₹1,25,000.00');
  assert.equal(formatCurrency(-1250.5), '-₹1,250.50');
  assert.equal(formatIndianCurrency('12345678.90'), '1,23,45,678.90');
  assert.equal(convertAmountToWords(5250.5), 'Five Thousand Two Hundred Fifty Rupees and Fifty Paise');
  assert.equal(convertAmountToWords(100000), 'One Lakh Rupees');
  assert.equal(convertAmountToWords(10000000), 'One Crore Rupees');

  const sampleDate = new Date(2026, 9, 8, 13, 15, 0); // 08 Oct 2026, 1:15 PM local
  assert.equal(formatIndianDate(sampleDate), '08/10/2026');
  assert.match(formatIndianTime(sampleDate), /01:15\s?pm/i);
  assert.match(formatIndianDateTime(sampleDate), /^08\/10\/2026,\s+01:15\s?pm$/i);
});

test('evaluateMathExpression respects precedence, strips commas, and guards division by zero', () => {
  assert.equal(evaluateMathExpression('1,000+250*2'), '1500');
  assert.equal(evaluateMathExpression('100/3'), '33.33');
  assert.equal(evaluateMathExpression('50/0'), '');
  assert.equal(evaluateMathExpression('10+'), '10');
  assert.equal(evaluateMathExpression('-5+12.5'), '7.5');
});

test('getTransactionTypeLabel renames FAMILY_TRANSFER to Family Support', () => {
  assert.equal(getTransactionTypeLabel('FAMILY_TRANSFER'), 'Family Support');
  assert.equal(getTransactionTypeLabel('PERSONAL_EXPENSE'), 'Expense');
  assert.equal(getTransactionTypeLabel('WALLET_TRANSFER'), 'Wallet Transfer');
});

test('calculateSafeToSpendForecast computes remaining budget and 30-day overdraft risk', () => {
  const now = new Date('2026-10-10T12:00:00Z').getTime();
  const day = 24 * 60 * 60 * 1000;
  const txs: Transaction[] = [
    makeTx({ id: 1, date: now - day, amount: 4000, source_wallet: 'EXPENSE_WALLET' }),
  ];
  const forecast = calculateSafeToSpendForecast(
    2500,
    txs,
    [{ category: 'Overall', limit_amount: 10000 }],
    [
      {
        id: 1,
        amount: 3000,
        notes: 'Rent',
        type: 'PERSONAL_EXPENSE',
        source_wallet: 'EXPENSE_WALLET',
        category: 'Bills',
        interval_type: 'Monthly',
        last_applied_date: now - 25 * day,
        next_due_date: now + 5 * day,
        is_active: true,
      },
      {
        id: 2,
        amount: 500,
        notes: 'Old Inactive',
        type: 'PERSONAL_EXPENSE',
        source_wallet: 'EXPENSE_WALLET',
        category: 'Bills',
        interval_type: 'Monthly',
        last_applied_date: now - 25 * day,
        next_due_date: now + 10 * day,
        is_active: false,
      },
    ],
    now
  );

  assert.equal(forecast.remainingMonthlyBudget, 6000);
  assert.equal(forecast.upcomingRecurringTotal30d, 3000);
  assert.equal(forecast.safeToSpend, 3000);
  assert.equal(forecast.projectedExpenseBalance30d, -500);
  assert.equal(forecast.overdraftRisk, true);
});

test('parseQuickTextEntry parses Indian amounts, wallet hints, and categories offline', () => {
  const expCats = ['Food and drinks', 'Grocery', 'Travel', 'Medical', 'Bills'];
  const incCats = ['Salary', 'Freelance', 'Other'];

  const r1 = parseQuickTextEntry('₹1,200 petrol card', expCats, incCats);
  assert.ok(r1);
  assert.equal(r1.amount, '1200');
  assert.equal(r1.type, 'PERSONAL_EXPENSE');
  assert.equal(r1.walletHint, 'CREDIT_CARD');
  assert.equal(r1.categoryHint, 'Travel');
  assert.equal(r1.confidence, 'high');

  const r2 = parseQuickTextEntry('15000 salary savings', expCats, incCats);
  assert.ok(r2);
  assert.equal(r2.amount, '15000');
  assert.equal(r2.type, 'PERSONAL_INCOME');
  assert.equal(r2.walletHint, 'SAVINGS_WALLET');
  assert.equal(r2.categoryHint, 'Salary');

  const r3 = parseQuickTextEntry('₹1,25,000.50 rent', expCats, incCats);
  assert.ok(r3);
  assert.equal(r3.amount, '125000.5');
  assert.equal(r3.categoryHint, 'Bills');

  assert.equal(parseQuickTextEntry('no numbers here', expCats, incCats), null);
});
