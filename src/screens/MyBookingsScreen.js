import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
} from 'react-native';
import api from '../api';
import RazorpayCheckout from '../components/RazorpayCheckout';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import theme from '../constants/theme';

const STATUS_COLORS = {
  pending: '#f59e0b',
  accepted: '#0ea5e9',
  en_route: '#6366f1',
  in_progress: '#8b5cf6',
  completed: '#22c55e',
  rejected: '#ef4444',
  cancelled: '#94a3b8',
  refunded: '#a78bfa',
};
const CANCELLABLE_STATUSES = ['pending', 'requested', 'broadcasting', 'matched', 'accepted'];
const UPCOMING_STATUSES = ['pending', 'requested', 'broadcasting', 'matched', 'accepted', 'en_route', 'in_progress'];

const SERVICE_NAMES = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', ambulance: 'Ambulance', massage_therapist: 'Massage Therapy', physiotherapist: 'Physiotherapy', lab_test: 'Lab Test', xray: 'X-Ray / Ray' };

function isUpcoming(b) {
  const d = b.date ? new Date(b.date) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!d) return false;
  const bookingDate = new Date(d);
  bookingDate.setHours(0, 0, 0, 0);
  if (bookingDate < today) return false;
  return UPCOMING_STATUSES.includes(b.status);
}

export default function MyBookingsScreen({ navigation }) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState('all'); // 'upcoming' | 'past' | 'all'
  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [cancellationPolicy, setCancellationPolicy] = useState('');
  const [rateModal, setRateModal] = useState({ open: false, booking: null, rating: 5, feedback: '' });
  const [reportIssueModal, setReportIssueModal] = useState({ open: false, booking: null, type: 'no_show', description: '' });
  const [reporting, setReporting] = useState(false);
  const [cancelModal, setCancelModal] = useState({ open: false, booking: null, reason: '' });

  const loadConfig = async () => {
    try {
      const { data } = await api.get('/config/public');
      setCancellationPolicy(data?.cancellation_policy || 'Free cancellation before service starts. Refund as per platform policy.');
    } catch (_) {
      setCancellationPolicy('Free cancellation before service starts.');
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const loadBookings = async () => {
    setLoadError(false);
    try {
      const { data } = await api.get('/bookings/my');
      setBookings(Array.isArray(data) ? data : []);
    } catch (e) {
      setBookings([]);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadBookings);
    return unsubscribe;
  }, [navigation]);

  const onRefresh = () => {
    setRefreshing(true);
    loadBookings();
  };

  const formatDate = (d) => {
    if (!d) return '-';
    const dt = new Date(d);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const handlePayNow = async (booking) => {
    const amt = booking?.amount ?? 0;
    if (amt <= 0) return;
    if (booking?.paymentStatus === 'paid') return;
    try {
      const { data } = await api.post('/payments/create-order', { bookingId: booking._id });
      if (data.alreadyPaid) {
        loadBookings();
        return;
      }
      setPaymentData({ ...data, bookingId: booking._id });
      setPaymentModal(true);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create order');
    }
  };

  const handlePaymentSuccess = async (res) => {
    if (!paymentData?.bookingId || verifying) return;
    setVerifying(true);
    try {
      await api.post('/payments/verify', {
        razorpay_payment_id: res.razorpay_payment_id,
        razorpay_order_id: res.razorpay_order_id,
        razorpay_signature: res.razorpay_signature,
        bookingId: paymentData.bookingId,
      });
      setPaymentModal(false);
      setPaymentData(null);
      loadBookings();
      Alert.alert('Success', 'Payment successful!');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Payment verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handlePaymentCancel = () => {
    setPaymentModal(false);
    setPaymentData(null);
  };

  const openCancelModal = (booking) => {
    setCancelModal({ open: true, booking, reason: '' });
  };

  const handleCancelSubmit = async () => {
    const { booking, reason } = cancelModal;
    if (!booking) return;
    try {
      await api.patch(`/bookings/${booking._id}/cancel`, { cancellationReason: reason || undefined });
      setCancelModal({ open: false, booking: null, reason: '' });
      loadBookings();
      Alert.alert('Done', 'Booking cancelled');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to cancel';
      const status = err.response?.data?.status;
      Alert.alert('Cannot cancel', status ? `${msg} (Status: ${status})` : msg);
    }
  };

  const callProvider = (booking) => {
    const mobile = booking?.providerId?.userId?.mobile || booking?.providerId?.mobile;
    if (!mobile) {
      Alert.alert('Not available', 'Provider contact not available');
      return;
    }
    const tel = mobile.replace(/\D/g, '');
    if (tel.length < 10) return;
    Linking.openURL(`tel:${tel}`).catch(() => Alert.alert('Error', 'Could not open dialer'));
  };

  const openRateModal = (booking) => {
    setRateModal({ open: true, booking, rating: 5, feedback: '' });
  };

  const handleRateSubmit = async () => {
    const { booking, rating, feedback } = rateModal;
    if (!booking) return;
    try {
      await api.post(`/bookings/${booking._id}/review`, { rating, comment: feedback });
      setRateModal({ open: false, booking: null, rating: 5, feedback: '' });
      loadBookings();
      Alert.alert('Thank you', 'Your rating and review have been submitted.');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit rating');
    }
  };

  const openReportIssue = (booking) => {
    setReportIssueModal({ open: true, booking, type: 'no_show', description: '' });
  };

  const handleReportIssue = async () => {
    const { booking, type, description } = reportIssueModal;
    if (!booking) return;
    setReporting(true);
    try {
      await api.post(`/bookings/${booking._id}/report-issue`, { type, description: description || '' });
      setReportIssueModal({ open: false, booking: null, type: 'no_show', description: '' });
      Alert.alert('Submitted', 'Your report has been sent. Our team will look into it.');
      loadBookings();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit report');
    } finally {
      setReporting(false);
    }
  };

  const handleDownloadInvoice = async (booking) => {
    try {
      const res = await api.get(`/finance/invoice/${booking._id}`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice-${booking._id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        Linking.openURL(url).catch(() => {
          Alert.alert('Info', 'Invoice opened. Download from browser if needed.');
        });
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to download invoice');
    }
  };

  const filteredBookings = (() => {
    if (filter === 'upcoming') return bookings.filter(isUpcoming);
    if (filter === 'past') return bookings.filter((b) => !isUpcoming(b));
    return bookings;
  })();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0ea5e9']} />
      }
    >
      <View style={styles.titleRow}>
        <Text style={styles.title}>My Bookings</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Support')}>
          <Text style={styles.supportLink}>Contact support</Text>
        </TouchableOpacity>
      </View>

      {bookings.length > 0 && (
        <View style={styles.filterRow}>
          {['upcoming', 'past', 'all'].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterBtnText, filter === f && styles.filterBtnTextActive]}>{f === 'all' ? 'All' : f === 'upcoming' ? 'Upcoming' : 'Past'}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {loadError ? (
        <View style={styles.errorBox}>
          <Ionicons name="cloud-offline-outline" size={40} color="#94a3b8" />
          <Text style={styles.errorText}>Could not load bookings. Check connection and try again.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); loadBookings(); }}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : bookings.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No bookings yet</Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={styles.emptyBtnText}>Book now</Text>
          </TouchableOpacity>
        </View>
      ) : filteredBookings.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{filter === 'upcoming' ? 'No upcoming bookings' : filter === 'past' ? 'No past bookings' : 'No bookings yet'}</Text>
          {filter !== 'all' && (
            <TouchableOpacity style={styles.emptyBtn} onPress={() => setFilter('all')}>
              <Text style={styles.emptyBtnText}>Show all</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        filteredBookings.map((b) => (
          <View key={b._id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.service}>{SERVICE_NAMES[b.serviceType] || b.serviceType}</Text>
              <View style={styles.badgeRow}>
                {(b.requiresAmbulance || b.isEmergency) && (
                  <View style={[styles.badge, { backgroundColor: '#dc2626' }]}>
                    <Text style={styles.badgeText}>{b.requiresAmbulance ? '🚑 Ambulance' : 'Emergency'}</Text>
                  </View>
                )}
                <View style={[styles.badge, { backgroundColor: STATUS_COLORS[b.status] || '#94a3b8' }]}>
                  <Text style={styles.badgeText}>{b.status}</Text>
                </View>
              </View>
            </View>
            <Text style={styles.date}>
              📅 {formatDate(b.date)} at {b.time}
            </Text>
            <Text style={styles.location}>
              📍 {b.location?.village || b.location?.address || 'Address'}{' '}
              {b.location?.pincode ? `- ${b.location.pincode}` : ''}
            </Text>
            {b.serviceType === 'ambulance' && b.destination && (
              <Text style={styles.hospitalText}>🏥 To: {b.destination.name || b.destination.address || 'Hospital'}</Text>
            )}
            {b.status === 'rejected' && b.rejectionReason ? (
              <Text style={styles.rejectionReason}>Provider declined: {b.rejectionReason}</Text>
            ) : null}
            {b.providerId && (
              <View style={styles.providerRow}>
                <Text style={styles.provider}>
                  Provider: {b.providerId.userId?.name || b.providerId.userId?.mobile || '-'}
                </Text>
                {['accepted', 'en_route', 'in_progress'].includes(b.status) && (b.providerId?.userId?.mobile || b.providerId?.mobile) && (
                  <TouchableOpacity style={styles.callBtn} onPress={() => callProvider(b)}>
                    <Ionicons name="call" size={18} color="#fff" />
                    <Text style={styles.callBtnText}> Call</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {b.providerId && b.serviceType !== 'ambulance' && (
              <TouchableOpacity
                style={styles.bookAgainBtn}
                onPress={() => navigation.getParent()?.navigate?.('Home', { screen: 'BookSlot', params: { serviceType: b.serviceType, location: b.location, provider: b.providerId, preferredProviderId: b.providerId._id } })}
              >
                <Ionicons name="repeat" size={18} color={theme.primary} />
                <Text style={styles.bookAgainBtnText}>Book again with same provider</Text>
              </TouchableOpacity>
            )}
            {CANCELLABLE_STATUSES.includes(b.status) && (
              <TouchableOpacity
                style={styles.cancelBookingBtn}
                onPress={() => openCancelModal(b)}
              >
                <Text style={styles.cancelBookingBtnText}>Cancel Booking</Text>
              </TouchableOpacity>
            )}
            {(b.amount > 0 && b.paymentStatus !== 'paid' && b.paymentStatus !== 'cash') && (
              <TouchableOpacity
                style={styles.payBtn}
                onPress={() => handlePayNow(b)}
              >
                <Text style={styles.payBtnText}>Pay ₹{b.amount?.toLocaleString('en-IN')}</Text>
              </TouchableOpacity>
            )}
            {['completed', 'closed'].includes(b.status) && !b.rating && b.providerId && (
              <TouchableOpacity style={styles.rateBtn} onPress={() => openRateModal(b)}>
                <Text style={styles.rateBtnText}>⭐ Rate Provider</Text>
              </TouchableOpacity>
            )}
            {['en_route', 'in_progress'].includes(b.status) && (
              <Text style={styles.trackText}>Provider on the way • Track live in app</Text>
            )}
            {['completed', 'closed'].includes(b.status) && (
              <TouchableOpacity
                style={styles.invoiceBtn}
                onPress={() => handleDownloadInvoice(b)}
              >
                <Text style={styles.invoiceBtnText}>📄 Download Invoice</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.reportIssueBtn}
              onPress={() => openReportIssue(b)}
            >
              <Text style={styles.reportIssueBtnText}>⚠️ Report issue</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      <Modal visible={rateModal.open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Rate Provider</Text>
            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((r) => (
                <TouchableOpacity key={r} onPress={() => setRateModal((m) => ({ ...m, rating: r }))}>
                  <Text style={styles.star}>{r <= rateModal.rating ? '★' : '☆'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.ratingLabel}>{rateModal.rating} out of 5</Text>
            <Text style={styles.label}>Feedback (optional)</Text>
            <TextInput
              style={styles.feedbackInput}
              placeholder="How was your experience?"
              value={rateModal.feedback}
              onChangeText={(t) => setRateModal((m) => ({ ...m, feedback: t }))}
              multiline
            />
            <TouchableOpacity style={styles.submitRateBtn} onPress={handleRateSubmit}>
              <Text style={styles.submitRateText}>Submit Rating</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setRateModal({ open: false, booking: null, rating: 5, feedback: '' })}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={reportIssueModal.open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Report an issue</Text>
            <Text style={styles.label}>Issue type</Text>
            <View style={styles.issueTypeRow}>
              {['no_show', 'delay', 'safety_concern', 'other'].map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.issueTypeBtn, reportIssueModal.type === t && styles.issueTypeBtnActive]}
                  onPress={() => setReportIssueModal((m) => ({ ...m, type: t }))}
                >
                  <Text style={[styles.issueTypeText, reportIssueModal.type === t && styles.issueTypeTextActive]}>
                    {t === 'no_show' ? 'No show' : t === 'safety_concern' ? 'Safety' : t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Description (optional)</Text>
            <TextInput
              style={[styles.feedbackInput, { minHeight: 60 }]}
              placeholder="What happened?"
              value={reportIssueModal.description}
              onChangeText={(t) => setReportIssueModal((m) => ({ ...m, description: t }))}
              multiline
            />
            <TouchableOpacity style={styles.submitRateBtn} onPress={handleReportIssue} disabled={reporting}>
              <Text style={styles.submitRateText}>{reporting ? 'Sending…' : 'Submit report'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setReportIssueModal({ open: false, booking: null, type: 'no_show', description: '' })}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={paymentModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Pay ₹{paymentData ? (paymentData.amount / 100).toLocaleString('en-IN') : '0'}</Text>
            {verifying ? (
              <ActivityIndicator size="large" color="#0ea5e9" style={{ marginTop: 40 }} />
            ) : paymentData ? (
              <RazorpayCheckout
                keyId={paymentData.key}
                orderId={paymentData.orderId}
                amount={paymentData.amount}
                userName={user?.name}
                onSuccess={handlePaymentSuccess}
                onCancel={handlePaymentCancel}
              />
            ) : null}
            <TouchableOpacity style={styles.cancelBtn} onPress={handlePaymentCancel} disabled={verifying}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={cancelModal.open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cancel Booking</Text>
            <Text style={styles.label}>Reason (optional)</Text>
            <TextInput
              style={styles.feedbackInput}
              placeholder="e.g. Change of plans, wrong date"
              value={cancelModal.reason}
              onChangeText={(t) => setCancelModal((m) => ({ ...m, reason: t }))}
              multiline
            />
            <TouchableOpacity style={styles.submitRateBtn} onPress={handleCancelSubmit}>
              <Text style={styles.submitRateText}>Confirm cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setCancelModal({ open: false, booking: null, reason: '' })}>
              <Text style={styles.cancelBtnText}>Keep booking</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || '#f0fdfa' },
  content: { padding: 20, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 8 },
  title: { fontSize: 24, fontWeight: '800', color: theme.text, letterSpacing: -0.4 },
  supportLink: { fontSize: 14, color: theme.primary, fontWeight: '600' },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  service: { fontSize: 18, fontWeight: '700', color: theme.text },
  badgeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  bookAgainBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 10, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.1)', borderRadius: 12, alignSelf: 'flex-start', gap: 8 },
  bookAgainBtnText: { color: theme.primary, fontWeight: '600', fontSize: 13 },
  reportIssueBtn: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: 'rgba(245,158,11,0.12)', borderRadius: 12, alignSelf: 'flex-start' },
  reportIssueBtnText: { color: '#b45309', fontWeight: '600', fontSize: 13 },
  issueTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  issueTypeBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, backgroundColor: theme.borderLight },
  issueTypeBtnActive: { backgroundColor: theme.primary },
  issueTypeText: { fontSize: 13, color: theme.textSecondary },
  issueTypeTextActive: { color: '#fff', fontWeight: '600' },
  date: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  location: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  hospitalText: { fontSize: 13, color: theme.error, marginTop: 4, fontWeight: '600' },
  provider: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  providerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, flexWrap: 'wrap', gap: 8 },
  callBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.success, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12 },
  callBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  filterRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  filterBtn: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 12, backgroundColor: theme.borderLight },
  filterBtnActive: { backgroundColor: theme.primary },
  filterBtnText: { fontSize: 14, fontWeight: '600', color: theme.textSecondary },
  filterBtnTextActive: { color: '#fff' },
  errorBox: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 28 },
  errorText: { fontSize: 15, color: theme.textSecondary, textAlign: 'center', marginTop: 14 },
  retryBtn: { marginTop: 18, paddingVertical: 14, paddingHorizontal: 28, backgroundColor: theme.primary, borderRadius: 14 },
  retryBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  payBtn: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: theme.success,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  payBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  cancelBookingBtn: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  cancelBookingBtnText: { color: theme.error, fontWeight: '600', fontSize: 13 },
  rateBtn: { marginTop: 10, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: 'rgba(251,191,36,0.15)', borderRadius: 12, alignSelf: 'flex-start' },
  rateBtnText: { color: '#b45309', fontWeight: '600', fontSize: 13 },
  trackText: { fontSize: 13, color: theme.info, marginTop: 10, fontWeight: '600' },
  ratingRow: { flexDirection: 'row', gap: 10, marginVertical: 14 },
  star: { fontSize: 36, color: '#fbbf24' },
  ratingLabel: { fontSize: 14, color: theme.textSecondary, marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 8 },
  feedbackInput: { borderWidth: 1, borderColor: theme.border, borderRadius: 14, padding: 14, marginBottom: 16, minHeight: 88, fontSize: 15 },
  submitRateBtn: { backgroundColor: theme.primary, padding: 16, borderRadius: 14, alignItems: 'center', marginBottom: 12 },
  submitRateText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  invoiceBtn: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: theme.borderLight,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  invoiceBtnText: { color: theme.textSecondary, fontWeight: '600', fontSize: 13 },
  rejectionReason: { fontSize: 13, color: '#b45309', marginTop: 8, fontStyle: 'italic' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: theme.surface, borderRadius: 20, padding: 28, minHeight: 280, maxWidth: 400, alignSelf: 'center' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 18, textAlign: 'center' },
  cancelBtn: { marginTop: 18, padding: 14, alignItems: 'center' },
  cancelBtnText: { color: theme.textSecondary, fontSize: 15, fontWeight: '500' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 17, color: theme.textSecondary, fontWeight: '500' },
  emptyBtn: {
    marginTop: 20,
    paddingVertical: 14,
    paddingHorizontal: 28,
    backgroundColor: theme.primary,
    borderRadius: 14,
  },
  emptyBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
