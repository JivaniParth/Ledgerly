/**
 * Offline deterministic Quick Text parser for fast expense/income pre-fill.
 * Example inputs: "250 lunch", "₹1,200 petrol card", "15000 salary savings"
 * Never calls external APIs or silently saves transactions.
 */
import type { WalletType } from './types.ts';

export interface QuickTextParseResult {
  amount: string;
  type: 'PERSONAL_EXPENSE' | 'PERSONAL_INCOME';
  walletHint?: WalletType;
  categoryHint?: string;
  notes: string;
  confidence: 'high' | 'medium' | 'low';
}

const INCOME_KEYWORDS = [
  'salary',
  'payroll',
  'freelance',
  'bonus',
  'dividend',
  'refund',
  'cashback',
  'interest',
  'income',
  'received',
  'stipend',
];

const CATEGORY_KEYWORDS: { categoryAliases: string[]; keywords: string[] }[] = [
  {
    categoryAliases: ['Food and drinks', 'Dining', 'Food'],
    keywords: ['lunch', 'dinner', 'breakfast', 'coffee', 'chai', 'tea', 'snack', 'pizza', 'burger', 'swiggy', 'zomato', 'restaurant', 'cafe', 'food', 'meal'],
  },
  {
    categoryAliases: ['Grocery', 'Groceries'],
    keywords: ['grocery', 'groceries', 'vegetables', 'veggies', 'milk', 'fruits', 'dmart', 'blinkit', 'zepto', 'bigbasket', 'instamart', 'ration'],
  },
  {
    categoryAliases: ['Travel', 'Transport', 'Fuel'],
    keywords: ['petrol', 'diesel', 'fuel', 'uber', 'ola', 'rapido', 'auto', 'cab', 'taxi', 'bus', 'metro', 'train', 'flight', 'toll', 'parking', 'travel'],
  },
  {
    categoryAliases: ['Medical', 'Health', 'Healthcare'],
    keywords: ['medical', 'doctor', 'medicine', 'pharmacy', 'hospital', 'clinic', 'checkup', 'tablet', 'health', 'apollo'],
  },
  {
    categoryAliases: ['Bills', 'Utilities'],
    keywords: ['bill', 'electricity', 'wifi', 'broadband', 'internet', 'recharge', 'mobile', 'rent', 'gas', 'water', 'emi', 'insurance'],
  },
  {
    categoryAliases: ['Entertainment'],
    keywords: ['movie', 'cinema', 'netflix', 'spotify', 'prime', 'hotstar', 'game', 'concert', 'outing'],
  },
  {
    categoryAliases: ['Shopping', 'Personal'],
    keywords: ['amazon', 'flipkart', 'myntra', 'shoes', 'clothes', 'shirt', 'shopping', 'salon', 'haircut'],
  },
  {
    categoryAliases: ['Education'],
    keywords: ['course', 'udemy', 'book', 'books', 'fees', 'tuition', 'exam', 'education'],
  },
  {
    categoryAliases: ['Electronics'],
    keywords: ['laptop', 'phone', 'charger', 'cable', 'headphones', 'earbuds', 'electronics', 'gadget'],
  },
  {
    categoryAliases: ['Salary'],
    keywords: ['salary', 'payroll', 'stipend'],
  },
  {
    categoryAliases: ['Freelance', 'Business'],
    keywords: ['freelance', 'client', 'invoice', 'business'],
  },
  {
    categoryAliases: ['Investment'],
    keywords: ['dividend', 'interest', 'mutual fund', 'sip', 'stock'],
  },
];

function matchUserCategory(
  textLower: string,
  categories: string[]
): string | undefined {
  // 1. Direct match against user's category names
  for (const cat of categories) {
    const c = cat.trim().toLowerCase();
    if (c && new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(textLower)) {
      return cat;
    }
  }

  // 2. Match via keyword aliases
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.keywords.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(textLower))) {
      const matched = categories.find((cat) =>
        entry.categoryAliases.some((alias) => alias.toLowerCase() === cat.toLowerCase())
      );
      if (matched) return matched;
    }
  }

  return undefined;
}

export function parseQuickTextEntry(
  rawInput: string,
  expenseCategories: string[] = [],
  incomeCategories: string[] = []
): QuickTextParseResult | null {
  const input = (rawInput || '').trim();
  if (!input) return null;

  // Match first currency/numeric amount (supports ₹, Rs, Indian comma grouping, plain multi-digit ints, decimals)
  const amountMatch = input.match(/(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  if (!amountMatch) return null;

  const cleanNumStr = amountMatch[1].replace(/,/g, '');
  const amountNum = parseFloat(cleanNumStr);
  if (isNaN(amountNum) || amountNum <= 0 || !isFinite(amountNum)) return null;

  const remainder = input.replace(amountMatch[0], ' ').replace(/\s+/g, ' ').trim();
  const lower = remainder.toLowerCase();

  // Detect type
  const isIncome = INCOME_KEYWORDS.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(lower));
  const type: 'PERSONAL_EXPENSE' | 'PERSONAL_INCOME' = isIncome ? 'PERSONAL_INCOME' : 'PERSONAL_EXPENSE';

  // Detect wallet hint
  let walletHint: WalletType | undefined;
  if (/\b(credit card|card|cc)\b/i.test(lower)) {
    walletHint = 'CREDIT_CARD';
  } else if (/\b(savings?|saving)\b/i.test(lower)) {
    walletHint = 'SAVINGS_WALLET';
  } else if (/\b(expense|cash|upi|bank)\b/i.test(lower)) {
    walletHint = 'EXPENSE_WALLET';
  }

  // Note: credit card hint only applies cleanly to expenses
  if (type === 'PERSONAL_INCOME' && walletHint === 'CREDIT_CARD') {
    walletHint = 'EXPENSE_WALLET';
  }

  // Strip trailing wallet keywords to make cleaner notes
  const cleanedNotes = remainder
    .replace(/\b(via|on|from|using|with|paid|spent|credit card|card|cc|savings?|expense)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const categoryList = type === 'PERSONAL_INCOME' ? incomeCategories : expenseCategories;
  const categoryHint = matchUserCategory(lower, categoryList);

  const notes = cleanedNotes
    ? cleanedNotes.charAt(0).toUpperCase() + cleanedNotes.slice(1)
    : categoryHint || '';

  const confidence: 'high' | 'medium' | 'low' =
    categoryHint && walletHint ? 'high' : categoryHint || notes ? 'medium' : 'low';

  return {
    amount: (Math.round(amountNum * 100) / 100).toString(),
    type,
    walletHint,
    categoryHint,
    notes,
    confidence,
  };
}
