import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';

const SERVICE_NAMES = {
  doctor: 'Doctor',
  nurse: 'Nurse',
  compounder: 'Compounder',
  massage_therapist: 'Massage Therapy',
  physiotherapist: 'Physiotherapy',
  ambulance: 'Ambulance',
  lab_test: 'Lab Test',
  xray: 'X-Ray / Ray',
};

const RADIUS_OPTIONS = [1, 3, 5, 10];

export default function SelectProviderScreen({ route, navigation }) {
  const { serviceType, location, isEmergency: paramEmergency } = route.params || {};
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [radiusKm, setRadiusKm] = useState(1);
  const [message, setMessage] = useState(null);
  const [useNearby, setUseNearby] = useState(false);
  const [availability24_7, setAvailability24_7] = useState(false);

  const loadProviders = useCallback(async (radius = radiusKm, force24_7 = null) => {
    const use24_7 = force24_7 !== null ? force24_7 : availability24_7;
    const hasGps = location?.lat != null && location?.lng != null;
    setMessage(null);
    try {
      if (hasGps) {
        setUseNearby(true);
        const params = new URLSearchParams({
          lat: String(location.lat),
          lng: String(location.lng),
          radiusKm: String(radius),
          serviceType: serviceType || '',
          availableOnly: 'true',
          ...(use24_7 && { availability24_7: 'true' }),
        });
        const { data } = await api.get(`/providers/nearby?${params}`);
        setProviders(data.providers || []);
        setRadiusKm(data.radiusKm ?? radius);
        if ((data.providers || []).length === 0) {
          setMessage(data.message || 'No providers nearby. Try increasing search radius.');
        }
      } else {
        setUseNearby(false);
        const params = new URLSearchParams({
          serviceType: serviceType || '',
          ...(location?.state && { state: location.state }),
          ...(location?.district && { district: location.district }),
          ...(location?.tehsil && { tehsil: location.tehsil }),
          ...(location?.village && { village: location.village }),
          ...(location?.pincode && { pincode: location.pincode }),
        });
        const { data } = await api.get(`/providers?${params}`);
        setProviders(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      setProviders([]);
      setMessage(e.response?.data?.message || 'Could not load providers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [serviceType, location, availability24_7]);

  useEffect(() => {
    loadProviders(radiusKm);
  }, [serviceType, location?.lat, location?.lng]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProviders(radiusKm);
  };

  const increaseRadius = () => {
    const next = RADIUS_OPTIONS.find((r) => r > radiusKm) || Math.min(radiusKm * 2, 50);
    setRadiusKm(next);
    setLoading(true);
    loadProviders(next);
  };

  const selectProvider = (provider) => {
    navigation.navigate('ProviderProfile', {
      serviceType,
      location,
      provider,
      isEmergency: paramEmergency,
    });
  };

  const bookWithoutProvider = () => {
    navigation.navigate('BookSlot', {
      serviceType,
      location,
      provider: null,
      isEmergency: paramEmergency,
    });
  };

  const statusColor = (status) => {
    if (status === 'available') return '#22c55e';
    if (status === 'busy') return '#f59e0b';
    return '#94a3b8';
  };

  const statusLabel = (status) => {
    if (status === 'available') return 'Available';
    if (status === 'busy') return 'Busy';
    return 'Offline';
  };

  if (loading && providers.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Finding providers...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />
      }
    >
      <Text style={styles.title}>
        {SERVICE_NAMES[serviceType] || serviceType}s
      </Text>
      <Text style={styles.sub}>
        {location?.village || location?.address || 'Your area'}
        {useNearby && location?.lat != null && ` • Within ${radiusKm} km`}
      </Text>

      {useNearby && location?.lat != null && (
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Distance:</Text>
          {RADIUS_OPTIONS.map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.radiusChip, radiusKm === r && styles.radiusChipActive]}
              onPress={() => { setRadiusKm(r); setLoading(true); loadProviders(r); }}
            >
              <Text style={[styles.radiusChipText, radiusKm === r && styles.radiusChipTextActive]}>{r} km</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.radiusChip, availability24_7 && styles.radiusChipActive]}
            onPress={() => { const next = !availability24_7; setAvailability24_7(next); setLoading(true); loadProviders(radiusKm, next); }}
          >
            <Text style={[styles.radiusChipText, availability24_7 && styles.radiusChipTextActive]}>24/7</Text>
          </TouchableOpacity>
        </View>
      )}

      {message && providers.length === 0 && (
        <View style={styles.noProviderCard}>
          <Ionicons name="location-outline" size={40} color={theme.warning} style={styles.noProviderIcon} />
          <Text style={styles.noProviderTitle}>No providers nearby</Text>
          <Text style={styles.noProviderDesc}>{message}</Text>
          {useNearby && radiusKm < 50 && (
            <TouchableOpacity style={styles.increaseRadiusBtn} onPress={increaseRadius}>
              <Text style={styles.increaseRadiusText}>
                Search within {RADIUS_OPTIONS.find((r) => r > radiusKm) || radiusKm * 2} km
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.bookAnyway} onPress={bookWithoutProvider}>
            <Text style={styles.bookAnywayText}>Book anyway (admin will assign)</Text>
          </TouchableOpacity>
        </View>
      )}

      {providers.length > 0 && (
        <>
          {providers.map((p) => (
            <TouchableOpacity
              key={p._id}
              style={styles.card}
              onPress={() => selectProvider(p)}
              activeOpacity={0.7}
            >
              <View style={styles.avatarWrap}>
                {p.userId?.avatar ? (
                  <Image source={{ uri: p.userId.avatar }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarLetter}>
                      {(p.userId?.name || 'P').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={[styles.statusDot, { backgroundColor: statusColor(p.availabilityStatus) }]} />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{p.userId?.name || 'Provider'}</Text>
                  {p.verified && (
                    <View style={styles.verifiedBadge}>
                      <Ionicons name="checkmark-circle" size={16} color={theme.primary} />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  )}
                  {p.completionRate != null && (
                    <View style={styles.completionBadge}>
                      <Text style={styles.completionBadgeText}>{Math.round(p.completionRate)}% completion</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.qual}>{p.qualification || p.experience || 'Qualified'}</Text>
                <View style={styles.metaRow}>
                  {p.rating > 0 && (
                    <Text style={styles.rating}>⭐ {p.rating?.toFixed(1)}</Text>
                  )}
                  {p.totalBookings > 0 && (
                    <Text style={styles.meta}>• {p.totalBookings} bookings</Text>
                  )}
                  {p.distanceKm != null && (
                    <Text style={styles.distance}>📍 {p.distanceKm} km away</Text>
                  )}
                </View>
                <View style={styles.statusRow}>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor(p.availabilityStatus) + '20' }]}>
                    <Text style={[styles.statusBadgeText, { color: statusColor(p.availabilityStatus) }]}>
                      {statusLabel(p.availabilityStatus)}
                    </Text>
                  </View>
                  {p.workingHoursDisplay && (
                    <Text style={styles.workingHours} numberOfLines={1}>
                      🕐 {p.workingHoursDisplay}
                    </Text>
                  )}
                </View>
                {p.consultationFee > 0 && (
                  <Text style={styles.price}>₹{p.consultationFee} consultation</Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.anyProvider} onPress={bookWithoutProvider}>
            <Text style={styles.anyProviderText}>Need someone else? Admin will assign</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || '#f8fafc' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, color: theme.textSecondary },
  title: { fontSize: 22, fontWeight: 'bold', color: theme.text },
  sub: { fontSize: 14, color: theme.textSecondary, marginBottom: 12 },
  filterRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  filterLabel: { fontSize: 13, color: theme.textSecondary, marginRight: 4 },
  radiusChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.surface || '#fff',
    borderWidth: 1,
    borderColor: theme.border || '#e2e8f0',
  },
  radiusChipActive: { backgroundColor: theme.primarySoftBg || 'rgba(13,148,136,0.12)', borderColor: theme.primary },
  radiusChipText: { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  radiusChipTextActive: { color: theme.primary },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface || '#fff',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarWrap: { position: 'relative', marginRight: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { fontSize: 20, fontWeight: '700', color: theme.primary },
  statusDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.surface || '#fff',
  },
  cardBody: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  name: { fontSize: 17, fontWeight: '600', color: theme.text },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontSize: 12, color: theme.primary, fontWeight: '600' },
  completionBadge: { backgroundColor: (theme.primaryFaded || 'rgba(13,148,136,0.12)'), paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  completionBadgeText: { fontSize: 11, color: theme.primary, fontWeight: '600' },
  qual: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  rating: { fontSize: 13, color: theme.primary, fontWeight: '600' },
  meta: { fontSize: 12, color: theme.textSecondary },
  distance: { fontSize: 12, color: theme.textSecondary },
  statusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusBadgeText: { fontSize: 12, fontWeight: '600' },
  workingHours: { fontSize: 11, color: theme.textSecondary, flex: 1 },
  price: { fontSize: 13, color: theme.primary, fontWeight: '600', marginTop: 4 },
  noProviderCard: {
    backgroundColor: theme.surface || '#fef3c7',
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: theme.warning || '#f59e0b',
    marginBottom: 20,
  },
  noProviderIcon: { alignSelf: 'center', marginBottom: 12 },
  noProviderTitle: { fontSize: 18, fontWeight: '700', color: theme.text, textAlign: 'center' },
  noProviderDesc: { fontSize: 14, color: theme.textSecondary, marginTop: 8, textAlign: 'center' },
  increaseRadiusBtn: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.12)',
    alignItems: 'center',
  },
  increaseRadiusText: { fontSize: 15, fontWeight: '600', color: theme.primary },
  bookAnyway: { marginTop: 12, padding: 12, alignItems: 'center' },
  bookAnywayText: { color: theme.primary, fontSize: 14, fontWeight: '600' },
  anyProvider: { marginTop: 8, padding: 16, alignItems: 'center' },
  anyProviderText: { color: theme.primary, fontSize: 14, fontWeight: '500' },
});
