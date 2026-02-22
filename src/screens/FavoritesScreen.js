import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Image,
  ActivityIndicator,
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

export default function FavoritesScreen({ navigation }) {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFavorites = useCallback(async () => {
    try {
      const { data } = await api.get('/users/favorites');
      setProviders(Array.isArray(data) ? data : []);
    } catch (_) {
      setProviders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadFavorites);
    return unsubscribe;
  }, [navigation, loadFavorites]);

  const onRefresh = () => {
    setRefreshing(true);
    loadFavorites();
  };

  const openProfile = (provider) => {
    navigation.navigate('ProviderProfile', {
      providerId: provider._id,
      provider,
      serviceType: provider.serviceType,
      location: null,
    });
  };

  const statusColor = (status) => (status === 'available' ? theme.success : status === 'busy' ? theme.warning : theme.textMuted);

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => openProfile(item)}
      activeOpacity={0.7}
    >
      <View style={styles.avatarWrap}>
        {item.userId?.avatar ? (
          <Image source={{ uri: item.userId.avatar }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarLetter}>
              {(item.userId?.name || 'P').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={[styles.statusDot, { backgroundColor: statusColor(item.availabilityStatus) }]} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.name}>{item.userId?.name || 'Provider'}</Text>
        <Text style={styles.service}>{SERVICE_NAMES[item.serviceType] || item.serviceType}</Text>
        {item.rating > 0 && (
          <Text style={styles.rating}>⭐ {item.rating?.toFixed(1)}</Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={22} color={theme.textMuted} />
    </TouchableOpacity>
  );

  if (loading && providers.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.loadingText}>Loading favorites...</Text>
      </View>
    );
  }

  if (providers.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={64} color={theme.textMuted} />
        <Text style={styles.emptyTitle}>No favorite providers</Text>
        <Text style={styles.emptyDesc}>Save providers from their profile to see them here.</Text>
        <TouchableOpacity style={styles.homeBtn} onPress={() => navigation.navigate('Main', { screen: 'Home' })}>
          <Text style={styles.homeBtnText}>Browse services</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={providers}
      keyExtractor={(item) => item._id}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  list: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, color: theme.textSecondary },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginTop: 16 },
  emptyDesc: { fontSize: 14, color: theme.textSecondary, marginTop: 8, textAlign: 'center' },
  homeBtn: { marginTop: 24, paddingVertical: 14, paddingHorizontal: 24, backgroundColor: theme.primary, borderRadius: 12 },
  homeBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarWrap: { position: 'relative', marginRight: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { fontSize: 22, fontWeight: '700', color: theme.primary },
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
  name: { fontSize: 17, fontWeight: '600', color: theme.text },
  service: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
  rating: { fontSize: 13, color: theme.primary, fontWeight: '600', marginTop: 4 },
});
