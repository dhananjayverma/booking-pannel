import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';

const RELATION_LABELS = { self: 'Self', spouse: 'Spouse', child: 'Child', parent: 'Parent', sibling: 'Sibling', other: 'Other' };
const RELATIONS = ['self', 'spouse', 'child', 'parent', 'sibling', 'other'];

export default function FamilyMembersScreen({ navigation }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [addName, setAddName] = useState('');
  const [addRelation, setAddRelation] = useState('other');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/family-members');
      setList(Array.isArray(data) ? data : []);
    } catch (_) {
      setList([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const saveNewMember = async () => {
    const name = (addName || '').trim();
    if (!name) {
      Alert.alert('Required', 'Enter name');
      return;
    }
    setSaving(true);
    try {
      await api.post('/family-members', { name, relation: addRelation });
      setAddModal(false);
      setAddName('');
      setAddRelation('other');
      load();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to add');
    } finally {
      setSaving(false);
    }
  };

  const deleteMember = (member) => {
    Alert.alert('Remove', `Remove ${member.name} from family?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/family-members/${member._id}`);
            load();
          } catch (e) {
            Alert.alert('Error', e.response?.data?.message || 'Failed to remove');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />}
    >
      <TouchableOpacity
        style={styles.addCard}
        onPress={() => setAddModal(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add-circle" size={28} color={theme.primary} />
        <Text style={styles.addText}>Add family member</Text>
      </TouchableOpacity>

      {list.length === 0 ? (
        <Text style={styles.empty}>No family members yet. Add one to book for them.</Text>
      ) : (
        list.map((m) => (
          <View key={m._id} style={styles.card}>
            <View style={styles.cardLeft}>
              <Text style={styles.name}>{m.name}</Text>
              <Text style={styles.relation}>{RELATION_LABELS[m.relation] || m.relation}</Text>
              {m.isDefault && <Text style={styles.defaultBadge}>Default</Text>}
            </View>
            <TouchableOpacity onPress={() => deleteMember(m)} style={styles.delBtn} hitSlop={12}>
              <Ionicons name="trash-outline" size={22} color={theme.error} />
            </TouchableOpacity>
          </View>
        ))
      )}

      <Modal visible={addModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Add family member</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Name"
              value={addName}
              onChangeText={setAddName}
              placeholderTextColor={theme.textSecondary}
            />
            <View style={styles.relationRow}>
              {RELATIONS.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.relationChip, addRelation === r && styles.relationChipActive]}
                  onPress={() => setAddRelation(r)}
                >
                  <Text style={[styles.relationChipText, addRelation === r && styles.relationChipTextActive]}>{RELATION_LABELS[r]}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setAddModal(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={saveNewMember} disabled={saving}>
                <Text style={styles.modalSaveText}>{saving ? 'Adding...' : 'Add'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 48 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  addCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: theme.primaryFaded,
    borderRadius: 14,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: theme.primary + '50',
    borderStyle: 'dashed',
    gap: 10,
  },
  addText: { fontSize: 16, fontWeight: '700', color: theme.primary },
  empty: { fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginTop: 20 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  cardLeft: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: theme.text },
  relation: { fontSize: 13, color: theme.textSecondary, marginTop: 4 },
  defaultBadge: { fontSize: 11, color: theme.primary, marginTop: 4, fontWeight: '600' },
  delBtn: { padding: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalBox: { backgroundColor: theme.surface, borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 16 },
  modalInput: { backgroundColor: theme.background, borderRadius: 10, padding: 14, fontSize: 16, color: theme.text, marginBottom: 12 },
  relationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  relationChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: theme.background },
  relationChipActive: { backgroundColor: theme.primary },
  relationChipText: { fontSize: 13, color: theme.text },
  relationChipTextActive: { color: '#fff', fontWeight: '600' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  modalCancel: { paddingVertical: 12, paddingHorizontal: 20 },
  modalCancelText: { fontSize: 16, color: theme.textSecondary },
  modalSave: { backgroundColor: theme.primary, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  modalSaveText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
