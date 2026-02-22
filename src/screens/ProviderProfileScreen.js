import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import theme from '../constants/theme';
import { useAuth } from '../context/AuthContext';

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

export default function ProviderProfileScreen({ route, navigation }) {
  const { serviceType, location, provider: initialProvider, isEmergency: paramEmergency } = route.params || {};
  const { user } = useAuth();
  const [provider, setProvider] = useState(initialProvider);
  const [reviews, setReviews] = useState({ reviews: [], total: 0 });
  const [slots, setSlots] = useState(null);
  const [loading, setLoading] = useState(!initialProvider);
  const [selectedDate, setSelectedDate] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);

  const providerId = provider?._id || route.params?.providerId;

  useEffect(() => {
    if (providerId && !initialProvider) {
      api.get(`/providers/${providerId}`)
        .then(({ data }) => setProvider(data))
        .catch(() => setProvider(null))
        .finally(() => setLoading(false));
    }
  }, [providerId, initialProvider]);

  useEffect(() => {
    if (!providerId) return;
    api.get(`/providers/${providerId}/reviews?limit=5`)
      .then(({ data }) => setReviews(data))
      .catch(() => {});
  }, [providerId]);

  useEffect(() => {
    if (!user || !providerId) return;
    api.get('/users/favorites')
      .then(({ data }) => {
        const list = data || [];
        setIsFavorite(list.some((p) => String(p._id) === String(providerId)));
      })
      .catch(() => {});
  }, [user, providerId]);

  const toggleFavorite = async () => {
    if (!providerId || favoriteLoading) return;
    setFavoriteLoading(true);
    try {
      if (isFavorite) {
        await api.delete(`/users/favorites/${providerId}`);
        setIsFavorite(false);
      } else {
        await api.post(`/users/favorites/${providerId}`);
        setIsFavorite(true);
      }
    } catch (_) {
      Alert.alert('Error', 'Could not update favorite');
    } finally {
      setFavoriteLoading(false);
    }
  };

  const callProvider = () => {
    const mobile = provider?.userId?.mobile;
    if (!mobile) {
      Alert.alert('Not available', 'Provider contact not available');
      return;
    }
    const tel = String(mobile).replace(/\D/g, '');
    if (tel.length < 10) return;
    Linking.openURL(`tel:${tel}`).catch(() => Alert.alert('Error', 'Could not open dialer'));
  };

  useEffect(() => {
    if (providerId && provider?.serviceType === 'doctor') {
      const from = new Date();
      const to = new Date();
      to.setDate(to.getDate() + 14);
      api.get(`/providers/${providerId}/slots?from=${from.toISOString()}&to=${to.toISOString()}`)
        .then(({ data }) => setSlots(data))
        .catch(() => setSlots(null));
    }
  }, [providerId, provider?.serviceType]);

  const loadSlotsForDate = (dateStr) => {
    setSelectedDate(dateStr);
    if (!providerId) return;
    api.get(`/providers/${providerId}/slots?date=${dateStr}`)
      .then(({ data }) => setSlots(data))
      .catch(() => {});
  };

  const statusColor = (status) => (status === 'available' ? theme.success : status === 'busy' ? theme.warning : theme.textMuted);
  const statusLabel = (status) => (status === 'available' ? 'Available' : status === 'busy' ? 'Busy' : 'Offline');

  const handleBook = (slot = null) => {
    navigation.navigate('BookSlot', {
      serviceType,
      location,
      provider,
      doctorSlot: slot,
      isEmergency: paramEmergency,
    });
  };

  if (loading || !provider) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.avatarWrap}>
            {provider.userId?.avatar ? (
              <Image source={{ uri: provider.userId.avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarLetter}>
                  {(provider.userId?.name || 'P').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={[styles.statusDot, { backgroundColor: statusColor(provider.availabilityStatus) }]} />
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={toggleFavorite} style={styles.iconBtn} disabled={favoriteLoading}>
              <Ionicons name={isFavorite ? 'heart' : 'heart-outline'} size={26} color={isFavorite ? theme.primary : theme.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={callProvider} style={styles.iconBtn}>
              <Ionicons name="call" size={24} color={theme.primary} />
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.name}>{provider.userId?.name || 'Provider'}</Text>
        <View style={styles.badges}>
          {provider.verified && (
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          )}
          {provider.completionRate != null && (
            <View style={styles.completionBadge}>
              <Text style={styles.completionBadgeText}>{Math.round(provider.completionRate)}% completion</Text>
            </View>
          )}
          <View style={[styles.statusBadge, { backgroundColor: statusColor(provider.availabilityStatus) + '20' }]}>
            <Text style={[styles.statusBadgeText, { color: statusColor(provider.availabilityStatus) }]}>
              {statusLabel(provider.availabilityStatus)}
            </Text>
          </View>
        </View>
        {(provider.rating > 0 || provider.averageRating > 0) && (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={20} color={theme.warning} />
            <Text style={styles.ratingText}>
              {(provider.averageRating ?? provider.rating)?.toFixed(1)} ({provider.reviewCount ?? 0} reviews)
            </Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Details</Text>
        {provider.experience && (
          <Row icon="briefcase-outline" label="Experience" value={provider.experience} />
        )}
        {provider.qualification && (
          <Row icon="school-outline" label="Qualification" value={provider.qualification} />
        )}
        {provider.specialization?.length > 0 && (
          <Row icon="medical-outline" label="Specialization" value={provider.specialization.join(', ')} />
        )}
        {provider.workingHoursDisplay && (
          <Row icon="time-outline" label="Working hours" value={provider.workingHoursDisplay} />
        )}
        {provider.serviceType && (
          <Row icon="medkit-outline" label="Service" value={SERVICE_NAMES[provider.serviceType] || provider.serviceType} />
        )}
        {provider.completionRate != null && (
          <Row icon="checkmark-done-outline" label="Completion rate" value={`${Math.round(provider.completionRate)}%`} />
        )}
      </View>

      {provider.serviceType === 'doctor' && (provider.clinicAddress || provider.consultationFee > 0) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Clinic</Text>
          {provider.clinicAddress && (
            <Row icon="location-outline" label="Address" value={provider.clinicAddress} />
          )}
          {provider.consultationFee > 0 && (
            <Row icon="cash-outline" label="Consultation fee" value={`₹${provider.consultationFee}`} />
          )}
        </View>
      )}

      {provider.serviceType === 'doctor' && slots && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Availability (slots)</Text>
          {slots.slots?.length === 0 ? (
            <Text style={styles.muted}>No slots in range. Try another date.</Text>
          ) : (
            slots.slots?.slice(0, 20).map((s) => (
              <TouchableOpacity
                key={s._id}
                style={[styles.slotChip, s.isFull && styles.slotChipFull]}
                onPress={() => !s.isFull && handleBook(s)}
                disabled={s.isFull}
              >
                <Text style={styles.slotText}>
                  {new Date(s.date).toLocaleDateString()} {s.startTime}–{s.endTime}
                </Text>
                <Text style={styles.slotMeta}>
                  {s.isFull ? 'Full' : `${s.availableTokens} tokens left`}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {reviews.reviews?.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reviews ({reviews.total})</Text>
          {reviews.reviews.slice(0, 5).map((r, i) => (
            <View key={i} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewName}>{r.userId?.name || 'User'}</Text>
                <Text style={styles.reviewStars}>{'★'.repeat(r.rating || 0)}{'☆'.repeat(5 - (r.rating || 0))}</Text>
              </View>
              {r.feedback ? <Text style={styles.reviewText}>{r.feedback}</Text> : null}
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity
        style={[styles.bookBtn, provider.availabilityStatus !== 'available' && provider.serviceType !== 'doctor' && styles.bookBtnDisabled]}
        onPress={() => handleBook()}
        disabled={provider.availabilityStatus !== 'available' && provider.serviceType !== 'doctor'}
      >
        <Text style={styles.bookBtnText}>
          {provider.serviceType === 'doctor' ? 'Book appointment' : 'Book now'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Row({ icon, label, value }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={theme.textSecondary} style={styles.rowIcon} />
      <View style={styles.rowBody}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, color: theme.textSecondary },
  header: { alignItems: 'center', marginBottom: 24, width: '100%' },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  headerActions: { flexDirection: 'row', gap: 12 },
  iconBtn: { padding: 8 },
  avatarWrap: { position: 'relative' },
  avatar: { width: 88, height: 88, borderRadius: 44 },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: theme.primaryFaded,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { fontSize: 32, fontWeight: '700', color: theme.primary },
  statusDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: theme.surface,
  },
  name: { fontSize: 22, fontWeight: '700', color: theme.text, marginTop: 12 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontSize: 13, color: theme.primary, fontWeight: '600' },
  completionBadge: { backgroundColor: (theme.primaryFaded || 'rgba(13,148,136,0.12)'), paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  completionBadgeText: { fontSize: 12, color: theme.primary, fontWeight: '600' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusBadgeText: { fontSize: 12, fontWeight: '600' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  ratingText: { fontSize: 15, color: theme.text, fontWeight: '600' },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: theme.text, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  rowIcon: { marginRight: 10, marginTop: 2 },
  rowBody: { flex: 1 },
  rowLabel: { fontSize: 12, color: theme.textSecondary },
  rowValue: { fontSize: 15, color: theme.text, fontWeight: '500' },
  slotChip: {
    backgroundColor: theme.primaryFaded,
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.primary + '40',
  },
  slotChipFull: { opacity: 0.6 },
  slotText: { fontSize: 15, fontWeight: '600', color: theme.text },
  slotMeta: { fontSize: 12, color: theme.textSecondary, marginTop: 4 },
  muted: { fontSize: 14, color: theme.textSecondary },
  reviewCard: { backgroundColor: theme.surface, padding: 12, borderRadius: 12, marginBottom: 8 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewName: { fontSize: 14, fontWeight: '600', color: theme.text },
  reviewStars: { fontSize: 12, color: theme.warning },
  reviewText: { fontSize: 13, color: theme.textSecondary, marginTop: 6 },
  bookBtn: {
    backgroundColor: theme.primary,
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  bookBtnDisabled: { opacity: 0.6 },
  bookBtnText: { color: '#fff', fontWeight: '700', fontSize: 17 },
});
