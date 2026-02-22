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
import * as Location from 'expo-location';
import api from '../api';
import MapSection from '../components/MapSection';

const SERVICE_NAMES = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', ambulance: 'Ambulance', massage_therapist: 'Massage Therapy', physiotherapist: 'Physiotherapy', lab_test: 'Lab Test', xray: 'X-Ray / Ray' };
const INDIA_REGION = { latitude: 20.5937, longitude: 78.9629, latitudeDelta: 15, longitudeDelta: 15 };

export default function SelectAreaScreen({ route, navigation }) {
  const { serviceType, isEmergency: paramEmergency, smartSearchDistrict } = route.params || {};
  const mapRef = useRef(null);
  const [region, setRegion] = useState(INDIA_REGION);
  const [marker, setMarker] = useState(null);
  const [location, setLocation] = useState({ address: '', state: '', district: '', village: '', pincode: '', lat: null, lng: null });
  const [manualLocation, setManualLocation] = useState({ village: '', pincode: '', state: '', district: '' });
  const [googleSearch, setGoogleSearch] = useState(smartSearchDistrict || '');
  const [googleResults, setGoogleResults] = useState([]);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [saveAddrModal, setSaveAddrModal] = useState(false);
  const [saveAddrLabel, setSaveAddrLabel] = useState('Home');
  const searchTimeout = useRef(null);

  const loadSavedAddresses = async () => {
    try {
      const { data } = await api.get('/users/addresses');
      setSavedAddresses(data || []);
    } catch (e) {
      setSavedAddresses([]);
    }
  };

  useEffect(() => {
    loadSavedAddresses();
  }, []);

  useEffect(() => {
    if (smartSearchDistrict != null && smartSearchDistrict !== googleSearch) {
      setGoogleSearch(smartSearchDistrict);
    }
  }, [smartSearchDistrict]);

  useEffect(() => {
    getUserLocation();
  }, []);

  useEffect(() => {
    if (googleSearch.length < 2) {
      setGoogleResults([]);
      return;
    }
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(async () => {
      setGoogleLoading(true);
      try {
        const { data } = await api.get(
          `/google/places/autocomplete?input=${encodeURIComponent(googleSearch)}`
        );
        setGoogleResults(data.predictions || []);
      } catch (e) {
        setGoogleResults([]);
      } finally {
        setGoogleLoading(false);
      }
    }, 300);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [googleSearch]);

  const getUserLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (pos?.coords) {
          const { latitude, longitude } = pos.coords;
          setRegion({ ...INDIA_REGION, latitude, longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 });
        }
      }
    } catch (e) {}
  };

  const reverseGeocode = async (lat, lng) => {
    setReverseLoading(true);
    try {
      const { data } = await api.get(
        `/google/reverse-geocode?lat=${lat}&lng=${lng}`
      );
      if (data.address) {
        setLocation({
          address: data.address,
          state: data.state || '',
          district: data.district || '',
          village: data.village || data.district || data.address,
          pincode: data.pincode || '',
          lat,
          lng,
        });
        setMarker({ latitude: lat, longitude: lng });
      }
    } catch (e) {}
    finally {
      setReverseLoading(false);
    }
  };

  const onMapRegionChangeComplete = (r) => {
    const { latitude, longitude } = r;
    reverseGeocode(latitude, longitude);
  };

  const selectGooglePlace = async (placeId) => {
    Keyboard.dismiss();
    setGoogleSearch('');
    setGoogleResults([]);
    try {
      const { data } = await api.get(`/google/places/details?place_id=${encodeURIComponent(placeId)}`);
      const loc = {
        address: data.address,
        state: data.state || '',
        district: data.district || '',
        village: data.village || data.address,
        pincode: data.pincode || '',
        lat: data.lat,
        lng: data.lng,
      };
      setLocation(loc);
      if (data.lat != null && data.lng != null) {
        const newRegion = { latitude: data.lat, longitude: data.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 };
        setRegion(newRegion);
        setMarker({ latitude: data.lat, longitude: data.lng });
        mapRef.current?.animateToRegion(newRegion, 500);
      }
    } catch (e) {}
  };

  const submitManual = () => {
    const { village, pincode, state, district } = manualLocation;
    if (!village.trim() && !pincode.trim()) return;
    goToProviders({
      village: village.trim() || '-',
      pincode: pincode.trim() || '',
      state: state.trim() || '',
      district: district.trim() || '',
      address: [village, district, state, pincode].filter(Boolean).join(', '),
    });
  };

  const goToProviders = (loc) => {
    const fullLocation = { ...loc, lat: location.lat, lng: location.lng };
    const isEmergency = !!paramEmergency;
    if (serviceType === 'ambulance') {
      navigation.navigate('SelectHospital', { serviceType, location: fullLocation, isEmergency });
    } else {
      navigation.navigate('SelectProvider', { serviceType, location: fullLocation, isEmergency });
    }
  };

  const selectSavedAddress = (addr) => {
    setLocation({
      address: addr.address || addr.village,
      state: addr.state || '',
      district: addr.district || '',
      village: addr.village || addr.address || '',
      pincode: addr.pincode || '',
      lat: addr.lat,
      lng: addr.lng,
    });
    if (addr.lat != null && addr.lng != null) {
      setMarker({ latitude: addr.lat, longitude: addr.lng });
      setRegion({ ...region, latitude: addr.lat, longitude: addr.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 });
      mapRef.current?.animateToRegion({ latitude: addr.lat, longitude: addr.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
    }
  };

  const handleSaveAddress = async () => {
    if (!location.address && !location.village) return;
    try {
      await api.post('/users/addresses', {
        label: saveAddrLabel,
        address: location.address || location.village,
        village: location.village,
        district: location.district,
        state: location.state,
        pincode: location.pincode,
        lat: location.lat,
        lng: location.lng,
      });
      setSaveAddrModal(false);
      loadSavedAddresses();
    } catch (e) {}
  };

  const deleteSavedAddress = async (id, e) => {
    e?.stopPropagation?.();
    try {
      await api.delete(`/users/addresses/${id}`);
      loadSavedAddresses();
    } catch (e) {}
  };

  const handleContinue = () => {
    if (showManual) {
      submitManual();
    } else if (location.address || location.village) {
      goToProviders(location);
    }
  };

  const canContinue = showManual
    ? (manualLocation.village.trim() || manualLocation.pincode.trim())
    : (location.address || location.village);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Select your area</Text>
        <Text style={styles.sub}>{SERVICE_NAMES[serviceType]} • {serviceType === 'ambulance' ? 'Step 1/3 – Pickup' : 'Step 1/4'}</Text>

        {savedAddresses.length > 0 && (
          <View style={styles.savedSection}>
            <Text style={styles.savedLabel}>Saved addresses</Text>
            {savedAddresses.slice(0, 5).map((a) => (
              <TouchableOpacity key={a._id} style={styles.savedItem} onPress={() => selectSavedAddress(a)}>
                <Text style={styles.savedItemLabel}>{a.label}</Text>
                <Text style={styles.savedItemAddr} numberOfLines={1}>{a.address || a.village} {a.pincode ? `- ${a.pincode}` : ''}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <MapSection
          mapRef={mapRef}
          region={region}
          marker={marker}
          initialRegion={region}
          onRegionChangeComplete={onMapRegionChangeComplete}
          reverseLoading={reverseLoading}
          location={location}
        />

        <View style={styles.searchBox}>
          <Text style={styles.searchLabel}>Search by address (Google)</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Type village, pincode, or area..."
            value={googleSearch}
            onChangeText={setGoogleSearch}
            placeholderTextColor="#94a3b8"
          />
          {googleLoading && <ActivityIndicator size="small" color="#0ea5e9" style={styles.loader} />}
          {googleResults.length > 0 && (
            <View style={styles.results}>
              {googleResults.slice(0, 5).map((p) => (
                <TouchableOpacity key={p.place_id} style={styles.resultItem} onPress={() => selectGooglePlace(p.place_id)}>
                  <Text style={styles.resultText} numberOfLines={2}>{p.description}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {(location.address || location.village) && !showManual && (
          <View style={styles.selectedCard}>
            <Text style={styles.selectedLabel}>Selected location</Text>
            <Text style={styles.selectedText}>{location.address || location.village}</Text>
            {(location.village || location.district || location.pincode) && (
              <Text style={styles.selectedSub}>
                {[location.village, location.district, location.pincode].filter(Boolean).join(' • ')}
              </Text>
            )}
            <TouchableOpacity style={styles.saveAddrBtn} onPress={() => setSaveAddrModal(true)}>
              <Text style={styles.saveAddrBtnText}>📌 Save this address</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[styles.manualToggle, showManual && styles.manualToggleActive]}
          onPress={() => setShowManual(!showManual)}
        >
          <Text style={styles.manualToggleText}>✏️ Enter area manually</Text>
          <Text style={styles.manualToggleSub}>
            {showManual ? 'Hide manual entry' : 'Village, pincode, state, district'}
          </Text>
        </TouchableOpacity>

        {showManual && (
          <View style={styles.manualBox}>
            <TextInput
              style={styles.input}
              placeholder="Village / Town name"
              value={manualLocation.village}
              onChangeText={(v) => setManualLocation((p) => ({ ...p, village: v }))}
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              placeholder="Pincode (optional)"
              value={manualLocation.pincode}
              onChangeText={(v) => setManualLocation((p) => ({ ...p, pincode: v.replace(/\D/g, '').slice(0, 6) }))}
              keyboardType="number-pad"
              maxLength={6}
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              placeholder="State (optional)"
              value={manualLocation.state}
              onChangeText={(v) => setManualLocation((p) => ({ ...p, state: v }))}
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              placeholder="District (optional)"
              value={manualLocation.district}
              onChangeText={(v) => setManualLocation((p) => ({ ...p, district: v }))}
              placeholderTextColor="#94a3b8"
            />
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, !canContinue && styles.buttonDisabled]}
          onPress={handleContinue}
          disabled={!canContinue}
        >
          <Text style={styles.buttonText}>Continue</Text>
        </TouchableOpacity>
      </ScrollView>

      {saveAddrModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Save address</Text>
            <TextInput
              style={styles.input}
              placeholder="Label (e.g. Home, Work)"
              value={saveAddrLabel}
              onChangeText={setSaveAddrLabel}
              placeholderTextColor="#94a3b8"
            />
            <View style={styles.modalRow}>
              <TouchableOpacity style={styles.modalBtn} onPress={() => setSaveAddrModal(false)}>
                <Text style={styles.modalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleSaveAddress}>
                <Text style={[styles.modalBtnText, styles.modalBtnTextPrimary]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  savedSection: { marginBottom: 16 },
  savedLabel: { fontSize: 13, color: '#64748b', marginBottom: 8 },
  savedItem: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  savedItemLabel: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  savedItemAddr: { fontSize: 12, color: '#64748b', marginTop: 2 },
  saveAddrBtn: { marginTop: 10, paddingVertical: 8, alignSelf: 'flex-start' },
  saveAddrBtnText: { color: '#0ea5e9', fontSize: 14, fontWeight: '500' },
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 24 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 16 },
  modalRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, padding: 14, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center' },
  modalBtnPrimary: { backgroundColor: '#0ea5e9' },
  modalBtnText: { fontSize: 15, color: '#64748b', fontWeight: '600' },
  modalBtnTextPrimary: { color: '#fff' },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  searchBox: {
    backgroundColor: '#f0fdfa',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#99f6e4',
  },
  searchLabel: { fontSize: 12, color: '#0f766e', marginBottom: 8, fontWeight: '600' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#ccfbf1',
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
    backgroundColor: '#e0f2fe',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#7dd3fc',
  },
  selectedLabel: { fontSize: 11, color: '#0369a1', fontWeight: '600', marginBottom: 4 },
  selectedText: { fontSize: 15, color: '#0c4a6e', fontWeight: '500' },
  selectedSub: { fontSize: 13, color: '#64748b', marginTop: 4 },
  manualToggle: {
    backgroundColor: '#e0f2fe',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#7dd3fc',
  },
  manualToggleActive: { borderColor: '#0ea5e9', backgroundColor: '#f0f9ff' },
  manualToggleText: { fontSize: 16, fontWeight: '600', color: '#0369a1' },
  manualToggleSub: { fontSize: 13, color: '#64748b', marginTop: 4 },
  manualBox: { marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: '#0ea5e9',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
