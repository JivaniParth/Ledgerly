import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { useLedgerlyData } from '../../src/context/LedgerlyDataContext';
import { formatCurrency } from '../../src/lib/core';

export default function PeopleTab() {
  const { palette } = useTheme();
  const {
    familyMembers,
    transactions,
    ledgerEntities,
    addFamilyMember,
    deleteFamilyMember,
    addContact,
    deleteContact,
    settleUpEntity,
  } = useLedgerlyData();

  const [subTab, setSubTab] = useState<'family' | 'ious'>('family');
  const [showAdd, setShowAdd] = useState(false);
  const [personName, setPersonName] = useState('');
  const [relationship, setRelationship] = useState('Parent');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>People</Text>
        <Pressable onPress={() => setShowAdd(true)} style={[styles.addBtn, { backgroundColor: palette.primary }]}>
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.addBtnText}>{subTab === 'family' ? 'Family' : 'Contact'}</Text>
        </Pressable>
      </View>

      <View style={[styles.segWrap, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Pressable
          onPress={() => setSubTab('family')}
          style={[styles.segBtn, subTab === 'family' && { backgroundColor: palette.primary }]}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: subTab === 'family' ? '#FFFFFF' : palette.muted }}>
            Family ({familyMembers.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('ious')}
          style={[styles.segBtn, subTab === 'ious' && { backgroundColor: palette.primary }]}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: subTab === 'ious' ? '#FFFFFF' : palette.muted }}>
            IOUs &amp; Splits ({ledgerEntities.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {subTab === 'family' ? (
          familyMembers.length === 0 ? (
            <Text style={{ color: palette.muted, fontSize: 13, textAlign: 'center', marginTop: 28 }}>
              No family members added yet. Family Support tracks non-debt giving and receiving.
            </Text>
          ) : (
            familyMembers.map((fm) => {
              const famTxs = transactions.filter((t) => t.type === 'FAMILY_TRANSFER' && t.family_member_id === fm.id);
              const given = famTxs.filter((t) => t.direction === 'GIVEN_TO_THEM').reduce((s, t) => s + t.amount, 0);
              const received = famTxs.filter((t) => t.direction === 'RECEIVED_FROM_THEM').reduce((s, t) => s + t.amount, 0);
              return (
                <View key={fm.id} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text }}>{fm.name}</Text>
                      <Text style={{ fontSize: 11, color: palette.muted }}>{fm.relationship} • Non-debt</Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Remove Member?', fm.name, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteFamilyMember(fm.id) },
                        ])
                      }
                    >
                      <Trash2 size={16} color={palette.danger} />
                    </Pressable>
                  </View>
                  <View style={styles.kpiRow}>
                    <View style={[styles.kpiBox, { backgroundColor: palette.card }]}>
                      <Text style={{ fontSize: 10, color: palette.muted, fontWeight: '700' }}>SUPPORT GIVEN</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: palette.danger }}>{formatCurrency(given)}</Text>
                    </View>
                    <View style={[styles.kpiBox, { backgroundColor: palette.card }]}>
                      <Text style={{ fontSize: 10, color: palette.muted, fontWeight: '700' }}>RECEIVED</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: palette.success }}>{formatCurrency(received)}</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )
        ) : ledgerEntities.length === 0 ? (
          <Text style={{ color: palette.muted, fontSize: 13, textAlign: 'center', marginTop: 28 }}>
            No contacts or pending IOUs yet.
          </Text>
        ) : (
          ledgerEntities.map((entity) => {
            const owesYou = entity.balance > 0;
            const youOwe = entity.balance < 0;
            return (
              <View
                key={`${entity.isFamilyMember ? 'F' : 'C'}_${entity.id}`}
                style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}
              >
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text }}>{entity.name}</Text>
                    <Text style={{ fontSize: 11, color: palette.muted }}>
                      {entity.isFamilyMember ? `Family (${entity.relationship || 'Member'})` : 'Contact'}
                    </Text>
                  </View>
                  {!entity.isFamilyMember && (
                    <Pressable
                      onPress={() =>
                        Alert.alert('Remove Contact?', entity.name, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteContact(entity.id) },
                        ])
                      }
                    >
                      <Trash2 size={16} color={palette.danger} />
                    </Pressable>
                  )}
                </View>
                <View style={styles.rowBetween}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: owesYou ? palette.success : youOwe ? palette.danger : palette.muted,
                    }}
                  >
                    {owesYou
                      ? `Owes you ${formatCurrency(entity.balance)}`
                      : youOwe
                      ? `You owe ${formatCurrency(Math.abs(entity.balance))}`
                      : 'Settled up'}
                  </Text>
                  {entity.balance !== 0 && (
                    <Pressable
                      onPress={() =>
                        Alert.alert('Settle Up?', `Record settlement of ${formatCurrency(Math.abs(entity.balance))} with ${entity.name}?`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Settle', onPress: () => settleUpEntity(entity) },
                        ])
                      }
                      style={[styles.settleBtn, { backgroundColor: palette.primary }]}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Settle Up</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={showAdd} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              {subTab === 'family' ? 'Add Family Member' : 'Add Contact'}
            </Text>
            <TextInput
              placeholder="Full Name"
              placeholderTextColor={palette.muted}
              value={personName}
              onChangeText={setPersonName}
              style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
            />
            {subTab === 'family' && (
              <TextInput
                placeholder="Relationship (Parent, Spouse, Sibling...)"
                placeholderTextColor={palette.muted}
                value={relationship}
                onChangeText={setRelationship}
                style={[styles.input, { backgroundColor: palette.card, borderColor: palette.border, color: palette.text }]}
              />
            )}
            <View style={styles.modalActions}>
              <Pressable onPress={() => setShowAdd(false)}>
                <Text style={{ color: palette.muted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!personName.trim()) return;
                  if (subTab === 'family') {
                    await addFamilyMember(personName.trim(), relationship.trim() || 'Family');
                  } else {
                    await addContact(personName.trim());
                  }
                  setPersonName('');
                  setShowAdd(false);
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  segWrap: { flexDirection: 'row', marginHorizontal: 16, borderRadius: 14, borderWidth: 1, padding: 4, gap: 4 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  scroll: { padding: 16, gap: 12, paddingBottom: 120 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiBox: { flex: 1, borderRadius: 10, padding: 10, gap: 2 },
  settleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16, marginTop: 6 },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10 },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
