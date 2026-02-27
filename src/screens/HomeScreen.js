import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Linking,
  Modal,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import theme from '../constants/theme';
import api from '../api';
import { EMERGENCY_PHONE, DEFAULT_LOCATION_NAME, COMMON_CITIES, LOCATION_STORAGE_KEY } from '../constants/appConfig';

const DEFAULT_SERVICES = [
  { slug: 'doctor', name: 'Doctor', icon: 'medical', desc: 'Visit at home', price: 399 },
  { slug: 'nurse', name: 'Nurse', icon: 'fitness', desc: 'Care at home', price: 599 },
  { slug: 'physiotherapist', name: 'Physiotherapy', icon: 'body', desc: 'Pain relief at home', price: 499 },
  { slug: 'lab_test', name: 'Lab Test', icon: 'flask', desc: 'Sample collection at home', price: 299 },
  { slug: 'compounder', name: 'Compounder', icon: 'medkit', desc: 'Medical assistant at home', price: 349 },
  { slug: 'massage_therapist', name: 'Massage Therapy', icon: 'body', desc: 'Relaxation at home', price: 499 },
  { slug: 'xray', name: 'X-Ray / Ray', icon: 'scan', desc: 'Book X-ray at home or centre', price: 399 },
  { slug: 'ambulance', name: 'Ambulance', icon: 'ambulance', desc: 'Emergency transport', price: 0, isEmergency: true },
];

const ICON_MAP = {
  medical: 'medical',
  fitness: 'fitness',
  medkit: 'medkit',
  body: 'body',
  car: 'car',
  ambulance: 'ambulance',
  flask: 'flask',
  scan: 'scan-outline',
};

const MOST_BOOKED = [
  { slug: 'doctor', label: 'Doctor Consultation', icon: 'medical' },
  { slug: 'physiotherapist', label: 'Physiotherapy', icon: 'body' },
  { slug: 'lab_test', label: 'Lab Test', icon: 'flask' },
  { slug: 'nurse', label: 'Nurse', icon: 'fitness' },
];

// returns a friendly greeting based on local hour
// 0–5 or 20–23 are treated as night, 6–11 morning, 12–16 afternoon, 17–19 evening
// makes it less confusing when user opens app late at night
export function getGreeting() {
  const h = new Date().getHours();
  if (h < 6 || h >= 20) return 'Good Night';
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function getLocationDisplayName(data) {
  if (!data) return null;
  const d = data.district || data.city || data.village || data.locality;
  if (d && typeof d === 'string') return d.trim();
  if (data.state && typeof data.state === 'string') return data.state.trim();
  if (data.address && typeof data.address === 'string') {
    const first = data.address.split(',')[0];
    return first ? first.trim() : null;
  }
  return null;
}

export default function HomeScreen({ navigation }) {
  const { width: screenWidth } = useWindowDimensions();
  const [services, setServices] = useState(DEFAULT_SERVICES);
  const [location, setLocation] = useState(DEFAULT_LOCATION_NAME);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [locationInput, setLocationInput] = useState('');
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const horizontalPadding = Math.max(16, Math.min(24, screenWidth * 0.05));
  const isNarrow = screenWidth < 360;

  const fetchCurrentLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const saved = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        setLocation(saved && saved.trim() ? saved.trim() : DEFAULT_LOCATION_NAME);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos?.coords || {};
      if (latitude == null || longitude == null) {
        const saved = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        setLocation(saved && saved.trim() ? saved.trim() : DEFAULT_LOCATION_NAME);
        return;
      }
      const { data } = await api.get(`/google/reverse-geocode?lat=${latitude}&lng=${longitude}`);
      const name = getLocationDisplayName(data);
      if (name) {
        setLocation(name);
        await AsyncStorage.setItem(LOCATION_STORAGE_KEY, name);
      } else {
        const saved = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        if (saved && saved.trim()) setLocation(saved.trim());
      }
    } catch (_) {
      try {
        const saved = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        if (saved && saved.trim()) setLocation(saved.trim());
      } catch (__) {}
    } finally {
      setLocationLoading(false);
    }
  }, []);

  const fetchUnreadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications?unreadOnly=true&limit=1');
      setUnreadNotifications(data.total || 0);
    } catch (_) {
      setUnreadNotifications(0);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchUnreadNotifications();
    }, [fetchUnreadNotifications])
  );

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
        if (saved && saved.trim()) setLocation(saved.trim());
      } catch (_) {}
      await fetchCurrentLocation();
    })();
  }, [fetchCurrentLocation]);

  const saveLocation = async (name) => {
    const value = (name || locationInput || '').trim() || DEFAULT_LOCATION_NAME;
    setLocation(value);
    setLocationModalVisible(false);
    setLocationInput('');
    try {
      await AsyncStorage.setItem(LOCATION_STORAGE_KEY, value);
    } catch (_) {}
  };

  const openLocationPicker = () => {
    setLocationInput(location);
    setLocationModalVisible(true);
  };

  const useMyLocation = async () => {
    setLocationModalVisible(false);
    await fetchCurrentLocation();
  };

  useEffect(() => {
    api.get('/services/public').then((res) => {
      const list = res?.data ?? res;
      if (Array.isArray(list) && list.length > 0) {
        const fromApi = list.map((s) => {
          const def = DEFAULT_SERVICES.find((d) => d.slug === s.slug);
          return {
            slug: s.slug,
            name: s.name || def?.name || s.slug,
            icon: ICON_MAP[s.slug] || def?.icon || 'medical',
            desc: s.description || def?.desc || `Book ${s.name}`,
            price: s.basePrice ?? def?.price ?? 299,
            isEmergency: s.category === 'emergency' || def?.isEmergency,
          };
        });
        const apiSlugs = fromApi.map((s) => s.slug);
        const missing = DEFAULT_SERVICES.filter((d) => !apiSlugs.includes(d.slug));
        setServices([...fromApi, ...missing]);
      }
    }).catch(() => {});
  }, []);

  const handleServicePress = (slug) => {
    const params = { serviceType: slug === 'ambulance' ? 'ambulance' : slug, smartSearchDistrict: location };
    if (slug === 'ambulance') params.isEmergency = true;
    navigation.navigate('SelectArea', params);
  };

  const handleEmergencyCall = () => {
    Linking.openURL(`tel:${EMERGENCY_PHONE}`);
  };

  const handleBookAmbulance = () => {
    navigation.navigate('SelectArea', { serviceType: 'ambulance', isEmergency: true, smartSearchDistrict: location });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingHorizontal: horizontalPadding }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header: Greeting + Location + Notifications */}
      <View style={styles.header}>
        <View style={styles.greetingRow}>
          <Text style={styles.greeting}>{getGreeting()}</Text>
          <Text style={styles.wave}>👋</Text>
        </View>
        <Text style={styles.sub}>How can we help you today?</Text>
        <View style={styles.locationRow}>
          <Ionicons name="location" size={18} color={theme.primary} />
          {locationLoading ? (
            <ActivityIndicator size="small" color={theme.primary} style={styles.locationLoader} />
          ) : (
            <Text style={styles.locationText}>{location}</Text>
          )}
          <TouchableOpacity onPress={openLocationPicker} disabled={locationLoading}>
            <Text style={styles.changeText}>Change</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.bellWrap}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Ionicons name="notifications-outline" size={24} color={theme.text} />
          {unreadNotifications > 0 && (
            <View style={styles.bellBadge}>
              {unreadNotifications > 99 ? (
                <Text style={styles.bellBadgeText}>99+</Text>
              ) : (
                <Text style={styles.bellBadgeText}>{unreadNotifications}</Text>
              )}
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Not sure what to book? */}
      <View style={styles.searchCard}>
        <View style={styles.searchTitleRow}>
          <Ionicons name="sparkles" size={20} color={theme.limitedSlots} />
          <Text style={styles.searchTitle}>Not sure what to book?</Text>
        </View>
        <TouchableOpacity
          style={styles.searchInput}
          onPress={() => navigation.navigate('SmartSearch')}
          activeOpacity={0.9}
        >
          <Text style={styles.searchInputPlaceholder}>Describe your problem</Text>
          <Text style={styles.searchHint}>Headache, fever, body pain...</Text>
        </TouchableOpacity>
        <View style={styles.searchButtons}>
          <TouchableOpacity
            style={styles.speakBtn}
            onPress={() => navigation.navigate('SmartSearch')}
            activeOpacity={0.85}
          >
            <Ionicons name="mic" size={20} color="#fff" />
            <Text style={styles.speakBtnText}>Speak</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.typeBtn}
            onPress={() => navigation.navigate('AskAI')}
            activeOpacity={0.85}
          >
            <Ionicons name="create-outline" size={20} color={theme.primary} />
            <Text style={styles.typeBtnText}>Type Symptoms</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Service grid (2 columns) */}
      <View style={styles.grid}>
        {services.filter((s) => s.slug !== 'ambulance').map((s) => (
          <TouchableOpacity
            key={s.slug}
            style={styles.serviceCard}
            onPress={() => handleServicePress(s.slug)}
            activeOpacity={0.85}
          >
            <View style={styles.availableBadge}>
              <Text style={styles.availableBadgeText}>Available</Text>
              <Text style={styles.availableBadgePrice}>₹{s.price}</Text>
            </View>
            <View style={styles.serviceIconWrap}>
              <Ionicons name={s.icon} size={28} color={theme.primary} />
            </View>
            <Text style={styles.serviceName} numberOfLines={1}>{s.name}</Text>
            <Text style={styles.serviceDesc} numberOfLines={2}>{s.desc}</Text>
            <Text style={styles.startingPrice}>Starting ₹{s.price}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Emergency Ambulance banner – light red bg, alert icon, 24/7 Available, CALL NOW */}
      <View style={[styles.ambulanceBanner, { padding: horizontalPadding }]}>
        <View style={styles.ambulanceLeft} pointerEvents="none">
          <Ionicons name="alert-circle" size={isNarrow ? 26 : 30} color={theme.emergencyRed} style={styles.ambulanceIcon} />
          <View style={styles.ambulanceTextWrap}>
            <Text style={[styles.ambulanceTitle, isNarrow && styles.ambulanceTitleSmall]} numberOfLines={2}>Emergency Ambulance</Text>
            <Text style={[styles.ambulanceSub, isNarrow && styles.ambulanceSubSmall]} numberOfLines={1}>24/7 Available</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.callNowBtn} onPress={handleEmergencyCall} activeOpacity={0.85}>
          <Text style={[styles.callNowText, isNarrow && styles.callNowTextSmall]}>CALL NOW</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={[styles.bookAmbulanceCard, { paddingHorizontal: horizontalPadding }]} onPress={handleBookAmbulance} activeOpacity={0.85}>
        <Ionicons name="ambulance-outline" size={isNarrow ? 20 : 22} color={theme.emergencyRed} />
        <Text style={[styles.bookAmbulanceText, isNarrow && styles.bookAmbulanceTextSmall]} numberOfLines={2}>Book ambulance (non-emergency)</Text>
        <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
      </TouchableOpacity>

      {/* Most booked near you – white cards with shadow, icon in teal circle */}
      <Text style={[styles.sectionTitle, isNarrow && styles.sectionTitleSmall]}>Most booked near you</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.mostBookedScroll}
        contentContainerStyle={[styles.mostBookedContent, { paddingLeft: horizontalPadding, paddingRight: horizontalPadding }]}
      >
        {MOST_BOOKED.map((item) => (
          <TouchableOpacity
            key={item.slug}
            style={[styles.mostBookedCard, isNarrow && styles.mostBookedCardSmall]}
            onPress={() => handleServicePress(item.slug)}
            activeOpacity={0.85}
          >
            <View style={styles.mostBookedCardIconWrap}>
              <Ionicons name={item.icon} size={isNarrow ? 20 : 22} color={theme.primary} />
            </View>
            <Text style={[styles.mostBookedCardText, isNarrow && styles.mostBookedCardTextSmall]} numberOfLines={2}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.bottomSpacer} />

      {/* Location picker modal */}
      <Modal visible={locationModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setLocationModalVisible(false)} />
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Your location</Text>
            <Text style={styles.modalSub}>Used to show services and providers near you</Text>
            <TouchableOpacity style={styles.useMyLocationBtn} onPress={useMyLocation} activeOpacity={0.85}>
              <Ionicons name="locate" size={20} color={theme.primary} />
              <Text style={styles.useMyLocationText}>Use my current location</Text>
            </TouchableOpacity>
            <Text style={styles.quickPickLabel}>Or choose city</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="City or area name"
              placeholderTextColor={theme.textMuted}
              value={locationInput}
              onChangeText={setLocationInput}
              autoCapitalize="words"
            />
            <Text style={styles.quickPickLabel}>Quick pick</Text>
            <FlatList
              data={COMMON_CITIES}
              keyExtractor={(item) => item}
              numColumns={2}
              columnWrapperStyle={styles.quickPickRow}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.quickPickChip} onPress={() => saveLocation(item)} activeOpacity={0.8}>
                  <Text style={styles.quickPickChipText}>{item}</Text>
                </TouchableOpacity>
              )}
              style={styles.quickPickList}
            />
            <TouchableOpacity style={styles.modalDoneBtn} onPress={() => saveLocation()} activeOpacity={0.85}>
              <Text style={styles.modalDoneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingTop: 20, paddingBottom: 24 },
  header: { marginBottom: 20, paddingRight: 40 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontSize: 24, fontWeight: '800', color: theme.text },
  wave: { fontSize: 22 },
  sub: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
  locationText: { fontSize: 14, color: theme.textSecondary },
  locationLoader: { marginRight: 4 },
  changeText: { fontSize: 14, color: theme.primary, fontWeight: '600', marginLeft: 4 },
  bellWrap: { position: 'absolute', top: 0, right: 0 },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.emergencyRed || '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },

  searchCard: {
    backgroundColor: theme.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    ...(Platform.OS === 'web' ? { boxShadow: theme.cardShadow } : { ...theme.shadow }),
  },
  searchTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  searchTitle: { fontSize: 16, fontWeight: '700', color: theme.text },
  searchInput: {
    backgroundColor: theme.background,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  searchInputPlaceholder: { fontSize: 15, color: theme.textMuted },
  searchHint: { fontSize: 12, color: theme.textMuted, marginTop: 4 },
  searchButtons: { flexDirection: 'row', gap: 12 },
  speakBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    height: 48,
    borderRadius: 12,
    gap: 8,
  },
  speakBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    height: 48,
    borderRadius: 12,
    gap: 8,
  },
  typeBtnText: { fontSize: 15, fontWeight: '600', color: theme.primary },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  serviceCard: {
    width: '48%',
    backgroundColor: theme.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    minHeight: 160,
    position: 'relative',
    ...(Platform.OS === 'web' ? { boxShadow: theme.cardShadow } : { ...theme.shadow }),
  },
  availableBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: theme.primarySoftBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'flex-end',
  },
  availableBadgeText: { fontSize: 10, fontWeight: '700', color: theme.primary },
  availableBadgePrice: { fontSize: 11, fontWeight: '800', color: theme.text },
  serviceIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.primarySoftBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  serviceName: { fontSize: 16, fontWeight: '700', color: theme.text },
  serviceDesc: { fontSize: 12, color: theme.textSecondary, marginTop: 4, lineHeight: 16 },
  startingPrice: { fontSize: 12, color: theme.textSecondary, marginTop: 6 },

  ambulanceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.emergencyLightBg,
    borderRadius: 18,
    marginBottom: 12,
    minHeight: 72,
  },
  ambulanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 12,
  },
  ambulanceIcon: { flexShrink: 0 },
  ambulanceTextWrap: { flex: 1, minWidth: 0, justifyContent: 'center' },
  ambulanceTitle: { fontSize: 16, fontWeight: '700', color: theme.emergencyRed },
  ambulanceTitleSmall: { fontSize: 14 },
  ambulanceSub: { fontSize: 12, color: theme.emergencyRed, opacity: 0.9, marginTop: 2 },
  ambulanceSubSmall: { fontSize: 11 },
  callNowBtn: {
    flexShrink: 0,
    backgroundColor: theme.emergencyButton,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callNowText: { fontSize: 14, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  callNowTextSmall: { fontSize: 12 },

  bookAmbulanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
    minHeight: 52,
  },
  bookAmbulanceText: { flex: 1, fontSize: 14, fontWeight: '600', color: theme.text, minWidth: 0 },
  bookAmbulanceTextSmall: { fontSize: 13 },

  sectionTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 12 },
  sectionTitleSmall: { fontSize: 16 },
  mostBookedScroll: {},
  mostBookedContent: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  mostBookedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 14,
    marginRight: 12,
    minWidth: 160,
    maxWidth: 200,
    ...(Platform.OS === 'web' ? { boxShadow: theme.cardShadow } : { ...theme.shadow }),
  },
  mostBookedCardSmall: { padding: 12, minWidth: 140, maxWidth: 180 },
  mostBookedCardIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.primarySoftBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  mostBookedCardText: { fontSize: 14, fontWeight: '600', color: theme.text, flex: 1 },
  mostBookedCardTextSmall: { fontSize: 13 },

  bottomSpacer: { height: 24 },

  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
    maxHeight: '70%',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  modalSub: { fontSize: 13, color: theme.textSecondary, marginTop: 4, marginBottom: 12 },
  useMyLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primarySoftBg,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginBottom: 16,
  },
  useMyLocationText: { fontSize: 15, fontWeight: '600', color: theme.primary },
  modalInput: {
    backgroundColor: theme.background,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    color: theme.text,
    marginBottom: 16,
  },
  quickPickLabel: { fontSize: 13, fontWeight: '600', color: theme.textSecondary, marginBottom: 10, marginTop: 4 },
  quickPickRow: { justifyContent: 'space-between', marginBottom: 10 },
  quickPickList: { maxHeight: 200, marginBottom: 16 },
  quickPickChip: {
    width: '48%',
    backgroundColor: theme.primarySoftBg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  quickPickChipText: { fontSize: 14, fontWeight: '600', color: theme.primary },
  modalDoneBtn: {
    backgroundColor: theme.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalDoneBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
