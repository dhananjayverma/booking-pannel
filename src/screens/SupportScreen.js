import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import api from '../api';
import theme from '../constants/theme';

const STATUS_COLORS = { open: '#f59e0b', assigned: '#3b82f6', in_progress: '#8b5cf6', resolved: '#22c55e', closed: '#94a3b8' };

export default function SupportScreen({ navigation }) {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState({ open: false, subject: '', description: '', submitting: false });

  const load = async () => {
    try {
      const { data } = await api.get('/complaints/my');
      setList(Array.isArray(data) ? data : []);
    } catch (e) {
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

  const submitComplaint = async () => {
    const { subject, description } = modal;
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Required', 'Please enter subject and description');
      return;
    }
    setModal((m) => ({ ...m, submitting: true }));
    try {
      await api.post('/complaints', { subject: subject.trim(), description: description.trim() });
      setModal({ open: false, subject: '', description: '', submitting: false });
      load();
      Alert.alert('Submitted', 'Your complaint has been sent. We will get back to you.');
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to submit');
    } finally {
      setModal((m) => ({ ...m, submitting: false }));
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />}
    >
      <Text style={styles.title}>Support & Complaints</Text>
      <Text style={styles.sub}>Submit a ticket or view your previous complaints</Text>

      <TouchableOpacity style={styles.newBtn} onPress={() => setModal((m) => ({ ...m, open: true }))}>
        <Text style={styles.newBtnText}>+ New complaint</Text>
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      ) : list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No complaints yet</Text>
          <Text style={styles.emptySub}>Tap "New complaint" to contact support</Text>
        </View>
      ) : (
        list.map((c) => (
          <View key={c._id} style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={styles.cardSubject} numberOfLines={1}>{c.subject}</Text>
              <View style={[styles.badge, { backgroundColor: STATUS_COLORS[c.status] || '#94a3b8' }]}>
                <Text style={styles.badgeText}>{c.status}</Text>
              </View>
            </View>
            <Text style={styles.cardDesc} numberOfLines={2}>{c.description}</Text>
            <Text style={styles.cardDate}>{c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-IN') : ''}</Text>
          </View>
        ))
      )}

      <Modal visible={modal.open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New complaint</Text>
            <Text style={styles.label}>Subject</Text>
            <TextInput
              style={styles.input}
              placeholder="Brief subject"
              value={modal.subject}
              onChangeText={(t) => setModal((m) => ({ ...m, subject: t }))}
              placeholderTextColor={theme.textMuted}
            />
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe your issue..."
              value={modal.description}
              onChangeText={(t) => setModal((m) => ({ ...m, description: t }))}
              placeholderTextColor={theme.textMuted}
              multiline
            />
            <View style={styles.modalRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModal({ open: false, subject: '', description: '', submitting: false })}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={submitComplaint} disabled={modal.submitting}>
                {modal.submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitBtnText}>Submit</Text>}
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
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', color: theme.text },
  sub: { fontSize: 14, color: theme.textSecondary, marginTop: 4, marginBottom: 20 },
  newBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: theme.primary,
    borderRadius: theme.radiusSm,
    marginBottom: 20,
  },
  newBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  loader: { marginTop: 40 },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, color: theme.textSecondary },
  emptySub: { fontSize: 14, color: theme.textMuted, marginTop: 8 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusSm,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardSubject: { fontSize: 16, fontWeight: '600', color: theme.text, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  cardDesc: { fontSize: 14, color: theme.textSecondary },
  cardDate: { fontSize: 12, color: theme.textMuted, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: theme.surface, borderRadius: theme.radius, padding: 24 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: theme.radiusSm, padding: 14, fontSize: 16, marginBottom: 16 },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  modalRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: theme.radiusSm, backgroundColor: theme.borderLight, alignItems: 'center' },
  cancelBtnText: { color: theme.textSecondary, fontWeight: '600' },
  submitBtn: { flex: 1, padding: 14, borderRadius: theme.radiusSm, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  submitBtnText: { color: '#fff', fontWeight: '600' },
});
