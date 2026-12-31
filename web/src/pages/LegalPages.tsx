import React, { useState } from 'react';
import { Shield, FileText, HelpCircle, Trash2, ArrowLeft, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

export type LegalRoute = '/privacy' | '/terms' | '/support' | '/delete-account';

const SUPPORT_EMAIL = 'parthjivani1504@gmail.com';

interface LegalPageProps {
  route: LegalRoute;
  onNavigate: (path: string) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ route, onNavigate }) => {
  const { user, logout } = useAuth();
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm permanent account deletion.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.functions.invoke('delete_account');
      if (error) {
        throw new Error(
          error.message ||
            'Account deletion service is unavailable right now. Please contact support to complete deletion.'
        );
      }
      setDeleteSuccess(true);
      await logout();
    } catch (err: any) {
      setDeleteError(
        err?.message ||
          `Unable to delete account automatically. Please email ${SUPPORT_EMAIL} from your registered address.`
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-lightBg dark:bg-darkBg text-lightText dark:text-darkText py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-finance-blue hover:underline"
          >
            <ArrowLeft size={14} />
            <span>Back to Ledgerly</span>
          </button>
          <div className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="Ledgerly Logo"
              className="w-8 h-8 rounded-xl object-cover shadow ring-1 ring-emerald-500/20"
            />
            <span className="font-bold text-sm tracking-tight">Ledgerly</span>
          </div>
        </div>

        <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder shadow-sm space-y-6">
          {route === '/privacy' && (
            <>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-finance-blue">
                  <Shield size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Privacy Policy</h1>
                  <p className="text-xs text-gray-500 dark:text-darkMuted">Last updated: December 30, 2026</p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  Ledgerly (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;the app&rdquo;) is a personal finance tracking
                  application designed for privacy, offline reliability, and zero advertising.
                </p>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">1. Information We Collect</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Account information</strong>: Your email address and optional display name used for authentication.</li>
                  <li><strong>Financial records you enter</strong>: Transactions, categories, budgets, savings goals, wallets, credit card metadata (name, owner, limit, color — never card numbers, CVVs, or bank logins), recurring plans, family members, contacts, and split notes.</li>
                  <li><strong>Preferences</strong>: Theme mode and wallet/card display color choices.</li>
                </ul>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">2. What We Do NOT Collect</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>We do <strong>not</strong> collect bank credentials, UPI PINs, full credit card numbers, or CVVs.</li>
                  <li>We do <strong>not</strong> read SMS messages (<code className="px-1 py-0.5 rounded bg-gray-100 dark:bg-darkCard text-xs">READ_SMS</code>).</li>
                  <li>We do <strong>not</strong> sell your data, show third-party ads, or run lending/BNPL promotions.</li>
                </ul>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">3. How Data Is Stored &amp; Secured</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Cloud data is stored in <strong>Supabase (PostgreSQL)</strong> protected by HTTPS/TLS and strict Row-Level Security (RLS), so each account can access only its own records.</li>
                  <li>On Android, local offline data resides in SQLite, and authentication tokens are encrypted with Android KeyStore AES-GCM (256-bit).</li>
                  <li>Excel/CSV imports are parsed client-side on your device.</li>
                </ul>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">4. Data Deletion &amp; Control</h2>
                <p>
                  You can export your transactions anytime as CSV/XLSX and permanently delete your account and all
                  associated cloud data from{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/delete-account')}
                    className="text-finance-blue font-semibold hover:underline"
                  >
                    ledgerly.parthjivani.com/delete-account
                  </button>{' '}
                  or inside Profile settings. Logging out on mobile also clears local device data.
                </p>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">5. Contact</h2>
                <p>
                  For privacy questions or data requests, email{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-finance-blue hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </>
          )}

          {route === '/terms' && (
            <>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-finance-blue">
                  <FileText size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Terms of Service</h1>
                  <p className="text-xs text-gray-500 dark:text-darkMuted">Last updated: December 30, 2026</p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                <h2 className="font-bold text-gray-900 dark:text-white">1. Personal Tracking Only (No Financial Advice)</h2>
                <p>
                  Ledgerly is a personal expense-logging and budgeting tool. Calculations, 90-day cost projections,
                  and budget summaries are provided for informational convenience only and do <strong>not</strong>{' '}
                  constitute financial, tax, legal, or investment advice.
                </p>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">2. Your Account &amp; Data Accuracy</h2>
                <p>
                  You are responsible for keeping your login credentials secure and verifying the accuracy of manually
                  entered or imported spreadsheet records.
                </p>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">3. Availability &amp; Backups</h2>
                <p>
                  Ledgerly is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability. We recommend
                  periodically exporting a CSV/XLSX backup of your transaction history.
                </p>

                <h2 className="font-bold text-gray-900 dark:text-white pt-2">4. Termination</h2>
                <p>
                  You may delete your account at any time via{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/delete-account')}
                    className="text-finance-blue font-semibold hover:underline"
                  >
                    Account Deletion
                  </button>
                  .
                </p>
              </div>
            </>
          )}

          {route === '/support' && (
            <>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-finance-green">
                  <HelpCircle size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Help &amp; Support</h1>
                  <p className="text-xs text-gray-500 dark:text-darkMuted">Ledgerly Personal Finance</p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  Need help with syncing, Excel imports, password recovery, or account deletion? Reach us at{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-finance-blue font-semibold hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>

                <div className="space-y-2 pt-2">
                  <h2 className="font-bold text-gray-900 dark:text-white">Common Questions</h2>
                  <p><strong>Forgot password?</strong> Use the Forgot Password link on the login screen to receive a reset link by email.</p>
                  <p><strong>How do I export my records?</strong> Open Transactions History and click Export CSV or Export Excel.</p>
                  <p><strong>How do I permanently delete my account?</strong> Visit the{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('/delete-account')}
                      className="text-finance-blue font-semibold hover:underline"
                    >
                      Delete Account
                    </button>{' '}
                    page while signed in, or use Delete Account in Profile.
                  </p>
                </div>
              </div>
            </>
          )}

          {route === '/delete-account' && (
            <>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-finance-red">
                  <Trash2 size={22} />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-finance-red">Delete Your Ledgerly Account</h1>
                  <p className="text-xs text-gray-500 dark:text-darkMuted">Permanent account &amp; data removal</p>
                </div>
              </div>

              <div className="space-y-4 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                <p>
                  Deleting your account permanently removes your Ledgerly login profile and all associated cloud data:
                  transactions, categories, budgets, savings goals, credit card entries, custom wallets, recurring
                  schedules, family members, contacts, splits, and saved preferences. <strong>This cannot be undone.</strong>
                </p>

                {deleteSuccess ? (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-2 text-xs font-medium">
                    <CheckCircle2 size={18} />
                    <span>Your account and cloud data have been permanently deleted.</span>
                  </div>
                ) : user ? (
                  <form onSubmit={handleDeleteAccount} className="p-4 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-400">
                      <AlertTriangle size={16} />
                      <span>Signed in as {user.email}</span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-darkMuted">
                      Export any data you wish to keep before proceeding. Type <strong>DELETE</strong> below to confirm:
                    </p>
                    {deleteError && (
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">{deleteError}</p>
                    )}
                    <input
                      type="text"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="Type DELETE"
                      className="w-full px-3 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-white dark:bg-darkCard text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={deleting}
                      className="px-4 py-2 rounded-xl bg-finance-red hover:bg-finance-redDark text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      {deleting && <RefreshCw size={14} className="animate-spin" />}
                      <span>{deleting ? 'Deleting Account...' : 'Permanently Delete My Account'}</span>
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-darkCard border border-lightBorder dark:border-darkBorder space-y-3 text-xs">
                    <p>
                      To delete your account immediately, please{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('/')}
                        className="text-finance-blue font-semibold hover:underline"
                      >
                        sign in to Ledgerly
                      </button>{' '}
                      and revisit this page or open <strong>Profile → Delete Account</strong>.
                    </p>
                    <p className="text-gray-500 dark:text-darkMuted">
                      Unable to access your account? Email{' '}
                      <a href={`mailto:${SUPPORT_EMAIL}?subject=Ledgerly%20Account%20Deletion%20Request`} className="text-finance-blue hover:underline">
                        {SUPPORT_EMAIL}
                      </a>{' '}
                      from your registered email address and we will verify and remove all records within 7 days.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-gray-500 dark:text-darkMuted pb-6">
          <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-finance-blue">
            Privacy Policy
          </button>
          <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-finance-blue">
            Terms of Service
          </button>
          <button type="button" onClick={() => onNavigate('/support')} className="hover:text-finance-blue">
            Support
          </button>
          <button type="button" onClick={() => onNavigate('/delete-account')} className="hover:text-finance-red">
            Delete Account
          </button>
        </footer>
      </div>
    </div>
  );
};
