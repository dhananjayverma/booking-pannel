import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';

const SERVICE_LABELS = {
  doctor: 'Doctor',
  nurse: 'Nurse',
  compounder: 'Compounder',
  massage_therapist: 'Massage Therapy',
  physiotherapist: 'Physiotherapy',
  ambulance: 'Ambulance',
};

export default function AskAIScreen({ navigation }) {
  const [symptom, setSymptom] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleAsk = async () => {
    const text = (symptom || '').trim();
    if (!text) {
      Alert.alert('Required', 'Describe your symptom or need (e.g. headache, injection at home, emergency).');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post('/ai/suggest-service', { symptom: text });
      setResult({
        suggestedService: data.suggestedService,
        reason: data.reason,
      });
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Could not get suggestion. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBookThis = () => {
    if (!result?.suggestedService) return;
    navigation.navigate('SelectArea', { serviceType: result.suggestedService });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={80}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="sparkles" size={28} color={theme.primary} />
          </View>
          <Text style={styles.heroTitle}>AI Health Assistant</Text>
          <Text style={styles.heroSub}>Describe your symptom or need in your language. We’ll suggest the right service.</Text>
        </View>

        <TextInput
          style={styles.input}
          placeholder="e.g. सिर दर्द और बुखार, need injection at home, chest pain..."
          placeholderTextColor={theme.textSecondary}
          value={symptom}
          onChangeText={setSymptom}
          multiline
          numberOfLines={4}
          editable={!loading}
        />

        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleAsk}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="chatbubble-ellipses" size={20} color="#fff" />
              <Text style={styles.btnText}>Get suggestion</Text>
            </>
          )}
        </TouchableOpacity>

        {result && (
          <View style={styles.resultCard}>
            <Text style={styles.resultLabel}>Suggested service</Text>
            <Text style={styles.resultService}>{SERVICE_LABELS[result.suggestedService] || result.suggestedService}</Text>
            <Text style={styles.resultReason}>{result.reason}</Text>
            <TouchableOpacity style={styles.bookBtn} onPress={handleBookThis} activeOpacity={0.85}>
              <Text style={styles.bookBtnText}>Book this service</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  hero: { marginBottom: 24 },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: theme.primaryFaded,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { fontSize: 22, fontWeight: '800', color: theme.text },
  heroSub: { fontSize: 14, color: theme.textSecondary, marginTop: 8, lineHeight: 20 },
  input: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
    color: theme.text,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    paddingVertical: 16,
    borderRadius: 14,
    gap: 10,
  },
  btnDisabled: { opacity: 0.7 },
  btnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resultCard: {
    marginTop: 28,
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.primary + '30',
  },
  resultLabel: { fontSize: 12, color: theme.textSecondary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  resultService: { fontSize: 20, fontWeight: '800', color: theme.primary, marginBottom: 8 },
  resultReason: { fontSize: 14, color: theme.text, lineHeight: 22, marginBottom: 16 },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  bookBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
