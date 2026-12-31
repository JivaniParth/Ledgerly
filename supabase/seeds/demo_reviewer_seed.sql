-- Ledgerly Demo Reviewer Account Seed Script (Phase 4)
-- Usage:
--   1. Create a dedicated demo user in Supabase Auth (Dashboard -> Authentication -> Users -> Add user).
--      (NEVER commit the demo email/password to git; share credentials only in Play Console & App Store Connect.)
--   2. Copy the created user's UUID and replace REPLACE_WITH_REVIEWER_USER_UUID below.
--   3. Run this script in the Supabase SQL Editor. It is safe to re-run (uses ON CONFLICT DO NOTHING).

do $$
declare
  v_user_id uuid := 'REPLACE_WITH_REVIEWER_USER_UUID'::uuid;
  v_now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  v_day_ms bigint := 86400000;
  v_fam_id bigint := 91000001;
  v_con_id bigint := 91000002;
  v_cc_id bigint := 91000003;
  v_cw_id bigint := 91000004;
begin
  -- Family Member (non-debt Family Support)
  insert into public.family_members (id, user_id, name, relationship)
  values (v_fam_id, v_user_id, 'Aarav Sharma', 'Parent')
  on conflict (id) do nothing;

  -- Contact (IOU / Split Bill) — live schema has created_at bigint NOT NULL
  insert into public.contacts (id, user_id, name, created_at)
  values (v_con_id, v_user_id, 'Priya Patel', v_now_ms)
  on conflict (id) do nothing;

  -- Credit Card
  insert into public.credit_cards (id, user_id, card_name, owner_name, credit_limit, color)
  values (v_cc_id, v_user_id, 'Sample Rewards Card', 'Demo User', 75000, '#0097A7')
  on conflict (id) do nothing;

  -- Sub-Wallet
  insert into public.custom_wallets (id, user_id, name, color)
  values (v_cw_id, v_user_id, 'Weekend Trip', '#F5A623')
  on conflict (id) do nothing;

  -- Categories (global table — live schema has only name, type with no user_id)
  insert into public.categories (name, type) values
    ('Groceries', 'expense'),
    ('Dining', 'expense'),
    ('Bills', 'expense'),
    ('Travel', 'expense'),
    ('Medical', 'expense'),
    ('Shopping', 'expense'),
    ('Salary', 'income'),
    ('Freelance', 'income')
  on conflict do nothing;

  -- Budgets
  insert into public.budget_goals (user_id, category, limit_amount) values
    (v_user_id, 'Overall', 40000),
    (v_user_id, 'Groceries', 8000),
    (v_user_id, 'Dining', 4500)
  on conflict do nothing;

  -- Savings Goals
  insert into public.savings_goals (id, user_id, name, target_amount, current_amount, category) values
    (91000011, v_user_id, 'Emergency Fund', 150000, 62000, 'Overall'),
    (91000012, v_user_id, 'Goa Vacation', 35000, 14500, 'Travel')
  on conflict (id) do nothing;

  -- Recurring Bills
  insert into public.recurring_transactions (id, user_id, amount, notes, type, source_wallet, category, interval_type, last_applied_date, next_due_date, is_active) values
    (91000021, v_user_id, 14000, 'Apartment Rent', 'PERSONAL_EXPENSE', 'EXPENSE_WALLET', 'Bills', 'Monthly', 0, v_now_ms + (5 * v_day_ms), true),
    (91000022, v_user_id, 999, 'Broadband Fiber', 'PERSONAL_EXPENSE', 'EXPENSE_WALLET', 'Bills', 'Monthly', 0, v_now_ms + (12 * v_day_ms), true),
    (91000023, v_user_id, 649, 'Streaming Bundle', 'PERSONAL_EXPENSE', 'CREDIT_CARD', 'Entertainment', 'Monthly', 0, v_now_ms + (18 * v_day_ms), true)
  on conflict (id) do nothing;

  -- Realistic INR Transactions (Personal Income, Expense, Family Support, Credit Card, Transfer, IOU)
  insert into public.transactions
    (id, user_id, amount, date, notes, type, source_wallet, destination_wallet, family_member_id, direction, category, credit_card_id, custom_wallet_id, contact_id)
  values
    (91000101, v_user_id, 85000, v_now_ms - (2 * v_day_ms), 'Monthly Salary', 'PERSONAL_INCOME', 'EXPENSE_WALLET', null, null, null, 'Salary', null, null, null),
    (91000102, v_user_id, 15000, v_now_ms - (2 * v_day_ms), 'Monthly Savings Transfer', 'WALLET_TRANSFER', 'EXPENSE_WALLET', 'SAVINGS_WALLET', null, null, 'Other', null, null, null),
    (91000103, v_user_id, 2450, v_now_ms - (1 * v_day_ms), 'Weekly Supermarket Run', 'PERSONAL_EXPENSE', 'EXPENSE_WALLET', null, null, null, 'Groceries', null, null, null),
    (91000104, v_user_id, 680, v_now_ms - (1 * v_day_ms), 'Lunch with Colleagues', 'PERSONAL_EXPENSE', 'EXPENSE_WALLET', null, null, null, 'Dining', null, null, null),
    (91000105, v_user_id, 5000, v_now_ms - (3 * v_day_ms), 'Monthly Parents Support', 'FAMILY_TRANSFER', 'EXPENSE_WALLET', null, v_fam_id, 'GIVEN_TO_THEM', 'Bills', null, null, null),
    (91000106, v_user_id, 3299, v_now_ms - (4 * v_day_ms), 'Running Shoes', 'PERSONAL_EXPENSE', 'CREDIT_CARD', null, null, null, 'Shopping', v_cc_id, null, null),
    (91000107, v_user_id, 1800, v_now_ms - (5 * v_day_ms), 'Pharmacy Checkup', 'FAMILY_TRANSFER', 'CREDIT_CARD', null, v_fam_id, 'GIVEN_TO_THEM', 'Medical', v_cc_id, null, null),
    (91000108, v_user_id, 2400, v_now_ms - (6 * v_day_ms), 'Dinner Split Advance', 'BORROW_LEND', 'EXPENSE_WALLET', null, null, 'LENT', 'Dining', null, null, v_con_id),
    (91000109, v_user_id, 12000, v_now_ms - (32 * v_day_ms), 'Freelance UI Design', 'PERSONAL_INCOME', 'SAVINGS_WALLET', null, null, null, 'Freelance', null, null, null),
    (91000110, v_user_id, 4200, v_now_ms - (35 * v_day_ms), 'Train Tickets', 'PERSONAL_EXPENSE', 'EXPENSE_WALLET', null, null, null, 'Travel', null, null, null),
    (91000111, v_user_id, 78000, v_now_ms - (33 * v_day_ms), 'Previous Month Salary', 'PERSONAL_INCOME', 'EXPENSE_WALLET', null, null, null, 'Salary', null, null, null),
    (91000112, v_user_id, 3500, v_now_ms - (64 * v_day_ms), 'Trip Hotel Deposit', 'PERSONAL_EXPENSE', 'TEMPORARY_WALLET', null, null, null, 'Travel', null, v_cw_id, null)
  on conflict (id) do nothing;
end $$;
