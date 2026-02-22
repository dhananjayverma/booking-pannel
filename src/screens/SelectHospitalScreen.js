import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import api from '../api';

export default function SelectHospitalScreen({ route, navigation }) {
  const { serviceType, location, isEmergency: paramEmergency } = route.params || {};
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [destination, setDestination] = useState(null);
  const searchTimeout = useRef(null);

  useEffect(() => {
    if (search.length < 2) {
      setResults([]);
      return;
    }
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get(
          `/google/places/autocomplete?input=${encodeURIComponent(search)}&type=hospital`
        );
        setResults(data.predictions || []);
      } catch (e) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [search]);

  const selectPlace = async (placeId) => {
    Keyboard.dismiss();
    setSearch('');
    setResults([]);
    try {
      const { data } = await api.get(`/google/places/details?place_id=${encodeURIComponent(placeId)}`);
      setDestination({
        name: data.name || data.address || 'Hospital',
        address: data.address || '',
        state: data.state || '',
        district: data.district || '',
        village: data.village || data.address || '',
        pincode: data.pincode || '',
        lat: data.lat,
        lng: data.lng,
      });
    } catch (e) {
      setDestination(null);
    }
  };

  const handleContinue = () => {
    if (!destination) return;
    navigation.navigate('BookSlot', {
      serviceType: 'ambulance',
      location,
      destination,
      provider: null,
      isEmergency: paramEmergency,
    });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Choose hospital</Text>
      <Text style={styles.sub}>Step 2/3 – Where to take the patient</Text>

      <View style={styles.pickupCard}>
        <Text style={styles.pickupLabel}>Pickup (patient location)</Text>
        <Text style={styles.pickupText} numberOfLines={2}>
          {location?.address || location?.village || '—'} {location?.pincode ? `- ${location.pincode}` : ''}
        </Text>
      </View>

      <View style={styles.searchBox}>
        <Text style={styles.searchLabel}>Search hospital</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="e.g. Apollo Hospital, Max Healthcare..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#64748b"
        />
        {loading && <ActivityIndicator size="small" color="#0ea5e9" style={styles.loader} />}
        {results.length > 0 && (
          <View style={styles.results}>
            {results.slice(0, 6).map((p) => (
              <TouchableOpacity key={p.place_id} style={styles.resultItem} onPress={() => selectPlace(p.place_id)}>
                <Text style={styles.resultText} numberOfLines={2}>{p.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {destination && (
        <View style={styles.selectedCard}>
          <Text style={styles.selectedLabel}>Selected hospital</Text>
          <Text style={styles.selectedName}>{destination.name}</Text>
          <Text style={styles.selectedAddr} numberOfLines={2}>{destination.address}</Text>
          <TouchableOpacity style={styles.changeBtn} onPress={() => setDestination(null)}>
            <Text style={styles.changeBtnText}>Change hospital</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity
        style={[styles.button, !destination && styles.buttonDisabled]}
        onPress={handleContinue}
        disabled={!destination}
      >
        <Text style={styles.buttonText}>Continue to confirm</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  pickupCard: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  pickupLabel: { fontSize: 11, color: '#991b1b', fontWeight: '600', marginBottom: 4 },
  pickupText: { fontSize: 14, color: '#b91c1c' },
  searchBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  searchLabel: { fontSize: 12, color: '#1e40af', marginBottom: 8, fontWeight: '600' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#93c5fd',
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  loader: { marginTop: 8 },
  results: { marginTop: 8, backgroundColor: '#fff', borderRadius: 8, overflow: 'hidden' },
  resultItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  resultText: { fontSize: 14, color: '#334155' },
  selectedCard: {
    backgroundColor: '#dcfce7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  selectedLabel: { fontSize: 11, color: '#166534', fontWeight: '600', marginBottom: 4 },
  selectedName: { fontSize: 16, fontWeight: '700', color: '#15803d' },
  selectedAddr: { fontSize: 13, color: '#64748b', marginTop: 4 },
  changeBtn: { marginTop: 10 },
  changeBtnText: { color: '#15803d', fontSize: 14, fontWeight: '600' },
  button: {
    backgroundColor: '#dc2626',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
