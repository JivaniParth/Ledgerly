import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useLedgerlyData } from '../../src/context/LedgerlyDataContext';
import { ColorSwatches } from '../../src/theme/colors';
import {
  calculateCreditCardSpend,
  calculateCustomWalletBalance,
  formatCurrency,
} from '../../src/lib/core';

export default function WalletsTab() {
  const { palette, expenseWalletColor, creditCardColor } = useTheme();
  const {
    expenseBalance,
    savingsBalance,
    transactions,
    creditCards,
    customWallets,
    addCreditCard,
    deleteCreditCard,
    addCustomWallet,
    deleteCustomWallet,
  } = useLedgerlyData();

  const [showCardModal, setShowCardModal] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardOwner, setCardOwner] = useState('Self');
  const [cardLimit, setCardLimit] = useState('');
  const [cardColor, setCardColor] = useState(creditCardColor);

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletColor, setWalletColor] = useState(ColorSwatches[3]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>Wallets &amp; Cards</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Primary Wallets */}
        <View style={[styles.primaryCard, { backgroundColor: expenseWalletColor }]}>
          <Text style={styles.lblLight}>EXPENSE WALLET</Text>
          <Text style={styles.amtLight}>{formatCurrency(expenseBalance)}</Text>
        </View>
        <View style={[styles.primaryCard, { backgroundColor: palette.success }]}>
          <Text style={styles.lblLight}>SAVINGS WALLET</Text>
          <Text style={styles.amtLight}>{formatCurrency(savingsBalance)}</Text>
        </View>

        {/* Sub-Wallets */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Sub-Wallets</Text>
          <Pressable
            onPress={() => setShowWalletModal(true)}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
        {customWallets.length === 0 ? (
          <Text style={{ fontSize: 12, color: palette.muted }}>
            Create a Sub-Wallet for trips, events, or dedicated cash envelopes.
          </Text>
        ) : (
          customWallets.map((cw) => (
            <View
              key={cw.id}
              style={[styles.itemCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={[styles.colorDot, { backgroundColor: cw.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: palette.text }}>{cw.name}</Text>
                <Text style={{ fontSize: 12, color: palette.muted }}>
                  Balance: {formatCurrency(calculateCustomWalletBalance(cw.id, transactions))}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert('Delete Sub-Wallet?', cw.name, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteCustomWallet(cw.id) },
                  ])
                }
              >
                <Trash2 size={16} color={palette.danger} />
              </Pressable>
            </View>
          ))
        )}

        {/* Credit Cards */}
        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Credit Cards</Text>
          <Pressable
            onPress={() => setShowCardModal(true)}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
        {creditCards.length === 0 ? (
          <Text style={{ fontSize: 12, color: palette.muted }}>
            No credit cards added yet. Track monthly card usage and limits here.
          </Text>
        ) : (
          creditCards.map((cc) => {
            const usedThisMonth = calculateCreditCardSpend(cc.id, transactions, true);
            const pct = cc.credit_limit > 0 ? Math.min(100, Math.round((usedThisMonth / cc.credit_limit) * 100)) : 0;
            return (
              <View
                key={cc.id}
                style={[styles.cardTile, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowGap}>
                    <View style={[styles.colorDot, { backgroundColor: cc.color }]} />
                    <View>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: palette.text }}>{cc.card_name}</Text>
                      <Text style={{ fontSize: 11, color: palette.muted }}>{cc.owner_name}</Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() =>
                      Alert.alert('Delete Card?', cc.card_name, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deleteCreditCard(cc.id) },
                      ])
                    }
                  >
                    <Trash2 size={16} color={palette.danger} />
                  </Pressable>
                </View>
                <Text style={{ fontSize: 12, color: palette.muted }}>
                  Spent this month: <Text style={{ color: palette.text, fontWeight: '700' }}>{formatCurrency(usedThisMonth)}</Text> / Limit {formatCurrency(cc.credit_limit)} ({pct}%)
                </Text>
                <View style={[styles.barTrack, { backgroundColor: palette.card }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: pct > 85 ? palette.danger : cc.color || palette.secondary },
                    ]}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Add Sub-Wallet Modal */}
      <Modal visible={showWalletModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>New Sub-Wallet</Text>
            <TextInput
              placeholder="e.g. Goa Trip, Cash Envelope"
              placeholderTextColor={palette.muted}
              value={walletName}
              onChangeText={setWalletName}
              style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
            />
            <View style={styles.swatchRow}>
              {ColorSwatches.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setWalletColor(hex)}
                  style={[styles.swatch, { backgroundColor: hex, borderWidth: walletColor === hex ? 3 : 0, borderColor: palette.text }]}
                />
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setShowWalletModal(false)}>
                <Text style={{ color: palette.muted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!walletName.trim()) return;
                  await addCustomWallet({ name: walletName.trim(), color: walletColor });
                  setWalletName('');
                  setShowWalletModal(false);
                }}
                style={[styles.saveBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Credit Card Modal */}
      <Modal visible={showCardModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>Add Credit Card</Text>
            <TextInput
              placeholder="Card Name (e.g. HDFC Millennia)"
              placeholderTextColor={palette.muted}
              value={cardName}
              onChangeText={setCardName}
              style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
            />
            <TextInput
              placeholder="Owner Name"
              placeholderTextColor={palette.muted}
              value={cardOwner}
              onChangeText={setCardOwner}
              style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
            />
            <TextInput
              placeholder="Monthly Limit (₹)"
              placeholderTextColor={palette.muted}
              keyboardType="decimal-pad"
              value={cardLimit}
              onChangeText={setCardLimit}
              style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
            />
            <View style={styles.swatchRow}>
              {ColorSwatches.map((hex) => (
                <Pressable
                  key={hex}
                  onPress={() => setCardColor(hex)}
                  style={[styles.swatch, { backgroundColor: hex, borderWidth: cardColor === hex ? 3 : 0, borderColor: palette.text }]}
                />
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setShowCardModal(false)}>
                <Text style={{ color: palette.muted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  const lim = parseFloat(cardLimit) || 0;
                  if (!cardName.trim() || lim <= 0) return;
                  await addCreditCard({
                    card_name: cardName.trim(),
                    owner_name: cardOwner.trim() || 'Self',
                    credit_limit: lim,
                    color: cardColor,
                  });
                  setCardName('');
                  setCardLimit('');
                  setShowCardModal(false);
                }}
                style={[styles.saveBtn, { backgroundColor: palette.primary }]}
              >
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  scroll: { padding: 16, gap: 12, paddingBottom: 120 },
  primaryCard: { borderRadius: 18, padding: 18, gap: 6 },
  lblLight: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  amtLight: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  cardTile: { padding: 14, borderRadius: 14, borderWidth: 1, gap: 8 },
  colorDot: { width: 12, height: 12, borderRadius: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  swatchRow: { flexDirection: 'row', gap: 10, justifyContent: 'center', paddingVertical: 4 },
  swatch: { width: 28, height: 28, borderRadius: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16, marginTop: 6 },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10 },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
