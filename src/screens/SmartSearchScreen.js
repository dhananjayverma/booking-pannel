import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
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
  lab_test: 'Lab Test',
  xray: 'X-Ray / Ray',
};

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function SmartSearchScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState(null);
  const recognitionRef = useRef(null);

  const startListening = () => {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      Alert.alert('Voice not supported', 'Voice search is available on web. Type your search instead.');
      return;
    }
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {}
      setListening(false);
      return;
    }
    const rec = new Recognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-IN';
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setQuery((q) => (q ? `${q} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    try {
      rec.start();
      recognitionRef.current = rec;
    } catch (e) {
      Alert.alert('Microphone access', 'Allow microphone to use voice search.');
      setListening(false);
    }
  };

  const handleSearch = async () => {
    const text = (query || '').trim();
    if (!text) {
      Alert.alert('Enter something', 'Type or speak what you need, e.g. "doctor for fever in Mumbai" or "emergency ambulance"');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post('/ai/smart-search', { query: text });
      setResult(data);
      if (data.serviceType) {
        navigation.navigate('SelectArea', {
          serviceType: data.serviceType,
          isEmergency: !!data.isEmergency,
          smartSearchDistrict: data.district || undefined,
        });
      } else {
        Alert.alert('Try again', 'We could not understand the service. Try "doctor", "nurse at home", or "ambulance".');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Search failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const hasVoice = Platform.OS === 'web' && typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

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
            <Ionicons name="search" size={28} color={theme.primary} />
          </View>
          <Text style={styles.heroTitle}>Smart Search</Text>
          <Text style={styles.heroSub}>Describe what you need in your words (English or Hindi). We’ll find the right service and area.</Text>
        </View>

        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            placeholder="e.g. doctor for fever, nurse at home Mumbai, emergency ambulance..."
            placeholderTextColor={theme.textSecondary}
            value={query}
            onChangeText={setQuery}
            multiline
            numberOfLines={2}
            editable={!loading}
            onSubmitEditing={handleSearch}
          />
          {hasVoice && (
            <TouchableOpacity
              style={[styles.micBtn, listening && styles.micBtnActive]}
              onPress={startListening}
              activeOpacity={0.85}
            >
              <Ionicons name={listening ? 'stop-circle' : 'mic'} size={28} color={listening ? theme.error : theme.primary} />
              <Text style={styles.micLabel}>{listening ? 'Stop' : 'Voice'}</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.searchBtn, loading && styles.searchBtnDisabled]}
          onPress={handleSearch}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="search" size={20} color="#fff" />
              <Text style={styles.searchBtnText}>Search & continue</Text>
            </>
          )}
        </TouchableOpacity>

        {result && result.serviceType && !loading && (
          <View style={styles.resultCard}>
            <Text style={styles.resultLabel}>Taking you to</Text>
            <Text style={styles.resultService}>{SERVICE_LABELS[result.serviceType] || result.serviceType}</Text>
            {result.district && <Text style={styles.resultDistrict}>Area: {result.district}</Text>}
            {result.isEmergency && <Text style={styles.resultEmergency}>Emergency mode will be on</Text>}
          </View>
        )}

        {!hasVoice && Platform.OS !== 'web' && (
          <Text style={styles.voiceHint}>Tip: Voice search is available on web. On app, type your search.</Text>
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
  inputWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 16 },
  input: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
    color: theme.text,
    minHeight: 88,
    textAlignVertical: 'top',
  },
  micBtn: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: theme.primaryFaded,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: { backgroundColor: 'rgba(239,68,68,0.15)' },
  micLabel: { fontSize: 10, color: theme.textSecondary, marginTop: 2 },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    paddingVertical: 16,
    borderRadius: 14,
    gap: 10,
  },
  searchBtnDisabled: { opacity: 0.7 },
  searchBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resultCard: {
    marginTop: 24,
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: theme.primary,
  },
  resultLabel: { fontSize: 12, color: theme.textSecondary, marginBottom: 4 },
  resultService: { fontSize: 18, fontWeight: '700', color: theme.primary },
  resultDistrict: { fontSize: 13, color: theme.text, marginTop: 4 },
  resultEmergency: { fontSize: 13, color: theme.error, marginTop: 4, fontWeight: '600' },
  voiceHint: { fontSize: 12, color: theme.textMuted, marginTop: 20, textAlign: 'center' },
});
