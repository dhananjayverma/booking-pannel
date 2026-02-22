import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';

export default function HealthReportScreen() {
  const [imageUri, setImageUri] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState('');

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to photos to upload a report.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: true,
      quality: 0.5,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled && result.assets?.[0]) {
      setImageUri(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 || null);
      setExplanation('');
    }
  };

  const analyzeWithCurrentImage = async () => {
    if (!imageBase64 && !imageUri) {
      Alert.alert('No image', 'Please select a prescription or report image first.');
      return;
    }
    setLoading(true);
    setExplanation('');
    try {
      const base64 = imageBase64 || null;
      if (base64) {
        const { data } = await api.post('/ai/health-report', { image: base64, base64, mimeType: 'image/jpeg' });
        setExplanation(data.explanation || '');
      } else {
        Alert.alert('Tip', 'Re-select the image so we can send it to AI. Base64 is required for this device.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Ionicons name="document-text" size={28} color={theme.primary} />
        <Text style={styles.heroTitle}>Health Report Reader</Text>
        <Text style={styles.heroSub}>Upload a prescription or report. AI will explain it in simple language.</Text>
      </View>

      <TouchableOpacity style={styles.uploadBtn} onPress={pickImage} activeOpacity={0.85}>
        <Ionicons name="cloud-upload" size={32} color={theme.primary} />
        <Text style={styles.uploadText}>{imageUri ? 'Change image' : 'Select image'}</Text>
      </TouchableOpacity>

      {imageUri && (
        <View style={styles.previewWrap}>
          <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
          <TouchableOpacity
            style={[styles.analyzeBtn, loading && styles.analyzeBtnDisabled]}
            onPress={analyzeWithCurrentImage}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.analyzeBtnText}>Analyze with AI</Text>}
          </TouchableOpacity>
        </View>
      )}

      {explanation ? (
        <View style={styles.resultCard}>
          <Text style={styles.resultLabel}>Explanation</Text>
          <Text style={styles.resultText}>{explanation}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 48 },
  hero: { marginBottom: 24 },
  heroTitle: { fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 8 },
  heroSub: { fontSize: 14, color: theme.textSecondary, marginTop: 6, lineHeight: 20 },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 20,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: theme.primary + '50',
    borderStyle: 'dashed',
    gap: 10,
  },
  uploadText: { fontSize: 16, fontWeight: '600', color: theme.primary },
  previewWrap: { marginBottom: 20 },
  preview: { width: '100%', height: 220, borderRadius: 12, backgroundColor: theme.surface },
  analyzeBtn: {
    marginTop: 12,
    backgroundColor: theme.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  analyzeBtnDisabled: { opacity: 0.7 },
  analyzeBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resultCard: { backgroundColor: theme.surface, borderRadius: 14, padding: 18, borderLeftWidth: 4, borderLeftColor: theme.primary },
  resultLabel: { fontSize: 12, color: theme.textSecondary, marginBottom: 8, textTransform: 'uppercase' },
  resultText: { fontSize: 15, color: theme.text, lineHeight: 24 },
});
