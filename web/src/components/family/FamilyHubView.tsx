import React, { useState } from 'react';
import { Plus, Edit2, Trash2, ArrowRightLeft, History, Users, HandCoins } from 'lucide-react';
import {
  FamilyMember,
  Transaction,
  Contact,
  LedgerEntity,
  WalletType,
} from '../../lib/types';
import { formatCurrency } from '../../lib/calculations';

interface FamilyHubViewProps {
  familyMembers: FamilyMember[];
  transactions: Transaction[];
  contacts: Contact[];
  ledgerEntities: LedgerEntity[];
  onAddFamilyMember: (name: string, relationship: string) => Promise<any>;
  onUpdateFamilyMember: (member: FamilyMember) => Promise<any>;
  onDeleteFamilyMember: (id: number) => Promise<any>;
  onAddContact: (name: string) => Promise<any>;
  onUpdateContact: (contact: Contact) => Promise<any>;
  onDeleteContact: (id: number) => Promise<any>;
  onSettleUpEntity: (
    entity: LedgerEntity,
    walletType: WalletType,
    customWalletId?: number | null
  ) => Promise<any>;
  onNavigateToFilteredTransactions: (isFamily: boolean, id: number) => void;
  onOpenTransferModalWithMember?: (memberId: number) => void;
}

export const FamilyHubView: React.FC<FamilyHubViewProps> = ({
  familyMembers,
  transactions,
  ledgerEntities,
  onAddFamilyMember,
  onUpdateFamilyMember,
  onDeleteFamilyMember,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onSettleUpEntity,
  onNavigateToFilteredTransactions,
  onOpenTransferModalWithMember,
}) => {
  // Unified "People" view: 2 sub-tabs (Family = non-debt support, IOUs & Splits = debt ledger)
  const [subTab, setSubTab] = useState<'family' | 'ious'>('family');

  // Family Member modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('Parent');

  // Contact & Settle Up modal state
  const [showAddContact, setShowAddContact] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [contactName, setContactName] = useState('');
  const [settlingEntity, setSettlingEntity] = useState<LedgerEntity | null>(null);
  const [settleWallet, setSettleWallet] = useState<WalletType>('EXPENSE_WALLET');

  const relationshipOptions = ['Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Other'];

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingMember) {
      await onUpdateFamilyMember({
        ...editingMember,
        name: name.trim(),
        relationship,
      });
    } else {
      await onAddFamilyMember(name.trim(), relationship);
    }

    setShowAddModal(false);
    setEditingMember(null);
    setName('');
  };

  const handleSettleUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingEntity) return;
    await onSettleUpEntity(settlingEntity, settleWallet);
    setSettlingEntity(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">People</h2>
          <p className="text-xs text-gray-500 dark:text-darkMuted mt-0.5">
            Track non-debt Family Support totals and manage Borrow / Lend IOUs &amp; bill splits in one place.
          </p>
        </div>

        {subTab === 'family' ? (
          <button
            type="button"
            onClick={() => {
              setName('');
              setRelationship('Parent');
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark transition-all self-start"
          >
            <Plus size={16} />
            <span>Add Family Member</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setContactName('');
              setShowAddContact(true);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark transition-all self-start"
          >
            <Plus size={16} />
            <span>Add Contact</span>
          </button>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder rounded-2xl p-1.5 shadow-sm max-w-md">
        <button
          type="button"
          onClick={() => setSubTab('family')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
            subTab === 'family'
              ? 'bg-finance-blue text-white shadow-sm'
              : 'text-gray-600 dark:text-darkMuted hover:text-gray-900 dark:hover:text-darkText'
          }`}
        >
          <Users size={15} />
          <span>Family ({familyMembers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ious')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
            subTab === 'ious'
              ? 'bg-finance-blue text-white shadow-sm'
              : 'text-gray-600 dark:text-darkMuted hover:text-gray-900 dark:hover:text-darkText'
          }`}
        >
          <HandCoins size={15} />
          <span>IOUs &amp; Splits ({ledgerEntities.length})</span>
        </button>
      </div>

      {/* SUB-TAB 1: FAMILY SUPPORT (NON-DEBT) */}
      {subTab === 'family' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {familyMembers.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-gray-500 dark:text-darkMuted border border-dashed border-lightBorder dark:border-darkBorder rounded-2xl">
              No family members added yet. Add parents, spouse, or siblings to track non-debt Family Support given or received.
            </div>
          ) : (
            familyMembers.map((member) => {
              const memberFamilyTxs = transactions.filter(
                (t) => t.family_member_id === member.id && t.type === 'FAMILY_TRANSFER'
              );
              const totalGiven = memberFamilyTxs
                .filter((t) => t.direction === 'GIVEN_TO_THEM')
                .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

              const totalReceived = memberFamilyTxs
                .filter((t) => t.direction === 'RECEIVED_FROM_THEM')
                .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

              return (
                <div
                  key={member.id}
                  className="p-5 rounded-2xl bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-finance-blue/10 dark:bg-finance-blue/20 text-finance-blue font-bold flex items-center justify-center text-base">
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-base text-gray-900 dark:text-white">
                          {member.name}
                        </h4>
                        <span className="inline-block px-2 py-0.5 mt-0.5 rounded-full text-[10px] font-semibold bg-gray-100 dark:bg-darkCard text-gray-700 dark:text-gray-300">
                          {member.relationship} • Non-debt
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMember(member);
                          setName(member.name);
                          setRelationship(member.relationship);
                        }}
                        className="p-1 rounded text-gray-400 hover:text-finance-blue"
                        title="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFamilyMember(member.id)}
                        className="p-1 rounded text-gray-400 hover:text-red-500"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-lightBorder dark:border-darkBorder/60">
                    <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-darkCard/50">
                      <p className="text-[10px] text-gray-500 dark:text-darkMuted uppercase font-semibold">
                        Support Given
                      </p>
                      <p className="text-xs font-bold text-finance-red">
                        {formatCurrency(totalGiven)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-darkCard/50">
                      <p className="text-[10px] text-gray-500 dark:text-darkMuted uppercase font-semibold">
                        Received
                      </p>
                      <p className="text-xs font-bold text-finance-green">
                        {formatCurrency(totalReceived)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateToFilteredTransactions(true, member.id)}
                      className="flex-1 py-1.5 px-3 rounded-lg border border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted text-xs font-semibold hover:bg-gray-50 dark:hover:bg-darkCard flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <History size={13} />
                      <span>History</span>
                    </button>
                    {onOpenTransferModalWithMember && (
                      <button
                        type="button"
                        onClick={() => onOpenTransferModalWithMember(member.id)}
                        className="py-1.5 px-3 rounded-lg bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark transition-all flex items-center gap-1"
                      >
                        <ArrowRightLeft size={13} />
                        <span>Log Support</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 2: IOUs & SPLITS (DEBT LEDGER) */}
      {subTab === 'ious' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ledgerEntities.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-gray-500 dark:text-darkMuted border border-dashed border-lightBorder dark:border-darkBorder rounded-2xl">
              No contacts or unsettled IOUs yet. Click &ldquo;+ Add Contact&rdquo; or use Borrow / Lend &amp; Split Bill when logging an expense.
            </div>
          ) : (
            ledgerEntities.map((entity) => {
              const owesYou = entity.balance > 0;
              const youOwe = entity.balance < 0;

              return (
                <div
                  key={`${entity.isFamilyMember ? 'F' : 'C'}_${entity.id}`}
                  className="p-4 rounded-2xl bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full font-bold flex items-center justify-center text-sm ${
                          entity.isFamilyMember
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
                            : 'bg-finance-blue/10 text-finance-blue dark:bg-finance-blue/20'
                        }`}
                      >
                        {entity.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                          {entity.name}
                        </h4>
                        <span className="text-[11px] text-gray-500 dark:text-darkMuted">
                          {entity.isFamilyMember
                            ? `Family (${entity.relationship || 'Member'})`
                            : 'Contact'}
                        </span>
                      </div>
                    </div>

                    {!entity.isFamilyMember && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingContact(entity.contactObj || null);
                            setContactName(entity.name);
                          }}
                          className="p-1 rounded text-gray-400 hover:text-finance-blue"
                          title="Edit"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteContact(entity.id)}
                          className="p-1 rounded text-gray-400 hover:text-red-500"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="py-2 px-3 rounded-xl bg-gray-50 dark:bg-darkCard/50 border border-lightBorder dark:border-darkBorder/60 flex items-center justify-between">
                    <span className="text-xs text-gray-600 dark:text-darkMuted">IOU Balance</span>
                    <span
                      className={`text-xs font-bold ${
                        owesYou
                          ? 'text-finance-green'
                          : youOwe
                          ? 'text-finance-red'
                          : 'text-gray-500 dark:text-darkMuted'
                      }`}
                    >
                      {owesYou
                        ? `Owes you ${formatCurrency(entity.balance)}`
                        : youOwe
                        ? `You owe ${formatCurrency(Math.abs(entity.balance))}`
                        : 'Settled up'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateToFilteredTransactions(entity.isFamilyMember, entity.id)
                      }
                      className="flex-1 py-1.5 px-3 rounded-lg border border-lightBorder dark:border-darkBorder text-gray-700 dark:text-darkMuted text-xs font-semibold hover:bg-gray-50 dark:hover:bg-darkCard flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <History size={13} />
                      <span>History</span>
                    </button>

                    {entity.balance !== 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettlingEntity(entity);
                          setSettleWallet('EXPENSE_WALLET');
                        }}
                        className="py-1.5 px-3 rounded-lg bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark transition-all"
                      >
                        Settle Up
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Add / Edit Family Member Modal */}
      {(showAddModal || editingMember) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-gray-900 dark:text-white">
              {editingMember ? 'Edit Family Member' : 'Add Family Member'}
            </h3>
            <form onSubmit={handleSubmitMember} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Priya Jivani"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Relationship
                </label>
                <select
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
                >
                  {relationshipOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingMember(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-lightBorder dark:border-darkBorder text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Contact Modal */}
      {(showAddContact || editingContact) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-gray-900 dark:text-white">
              {editingContact ? 'Edit Contact' : 'Add New Contact'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Contact Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Alex, Rahul"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddContact(false);
                  setEditingContact(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-lightBorder dark:border-darkBorder text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!contactName.trim()) return;
                  if (editingContact) {
                    await onUpdateContact({ ...editingContact, name: contactName.trim() });
                  } else {
                    await onAddContact(contactName.trim());
                  }
                  setShowAddContact(false);
                  setEditingContact(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-finance-blue text-white text-xs font-bold shadow"
              >
                Save Contact
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settle Up Modal */}
      {settlingEntity && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-darkSurface border border-lightBorder dark:border-darkBorder rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-gray-900 dark:text-white">
              Settle Debt with {settlingEntity.name}
            </h3>
            <p className="text-xs text-gray-500 dark:text-darkMuted">
              {settlingEntity.balance > 0
                ? `${settlingEntity.name} owes you ${formatCurrency(settlingEntity.balance)}. Settle to mark this debt as collected.`
                : `You owe ${settlingEntity.name} ${formatCurrency(Math.abs(settlingEntity.balance))}. Settle to record your repayment.`}
            </p>

            <form onSubmit={handleSettleUp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  {settlingEntity.balance > 0 ? 'Receive Funds Into' : 'Pay From Wallet'}
                </label>
                <select
                  value={settleWallet}
                  onChange={(e) => setSettleWallet(e.target.value as WalletType)}
                  className="w-full px-3 py-2 rounded-xl border border-lightBorder dark:border-darkBorder bg-gray-50 dark:bg-darkCard text-xs font-semibold"
                >
                  <option value="EXPENSE_WALLET">Expense Wallet</option>
                  <option value="SAVINGS_WALLET">Savings Wallet</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettlingEntity(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-lightBorder dark:border-darkBorder text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-finance-blue text-white text-xs font-bold shadow hover:bg-finance-blueDark"
                >
                  Confirm Settlement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
