import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api';
import RazorpayCheckout from '../components/RazorpayCheckout';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

const TOAST_DURATION_MS = 4000;

const SERVICE_NAMES = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', ambulance: 'Ambulance', massage_therapist: 'Massage Therapy', physiotherapist: 'Physiotherapy', lab_test: 'Lab Test', xray: 'X-Ray / Ray' };
const TIME_SLOTS = [
  '09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00',
];
const GENDER_OPTIONS = [{ value: 'any', label: 'No preference' }, { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];

export default function BookSlotScreen({ route, navigation }) {
  const { serviceType, location, provider, destination, doctorSlot, preferredProviderId, bookForMemberId: initialBookFor, isEmergency: paramEmergency } = route.params || {};
  const isAmbulance = serviceType === 'ambulance';
  const isDoctorSlot = serviceType === 'doctor' && doctorSlot?._id;
  const { user } = useAuth();
  const [date, setDate] = useState(doctorSlot?.date ? new Date(doctorSlot.date).toISOString().split('T')[0] : '');
  const [time, setTime] = useState(doctorSlot?.startTime || '');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [estimate, setEstimate] = useState(null);
  const [isEmergency, setIsEmergency] = useState(!!isAmbulance || !!paramEmergency);
  const [requiresAmbulance, setRequiresAmbulance] = useState(!!isAmbulance);
  const [criticalPatientNotes, setCriticalPatientNotes] = useState('');
  const [providerGenderPreference, setProviderGenderPreference] = useState('any');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [bookForMemberId, setBookForMemberId] = useState(initialBookFor || null);
  const [toast, setToast] = useState(null);
  const [successModal, setSuccessModal] = useState({ visible: false, title: '', subtitle: '' });

  const openSuccessModal = (title, subtitle) => setSuccessModal({ visible: true, title, subtitle });
  const closeSuccessAndGoToBookings = () => {
    setSuccessModal({ visible: false, title: '', subtitle: '' });
    navigation.replace('MyBookings');
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    api.get('/family-members').then(({ data }) => setFamilyMembers(Array.isArray(data) ? data : [])).catch(() => setFamilyMembers([]));
  }, []);

  useEffect(() => {
    if (location?.lat != null && location?.lng != null) {
      api.get(`/bookings/estimate?lat=${location.lat}&lng=${location.lng}&serviceType=${isAmbulance ? 'ambulance' : (serviceType || 'doctor')}&isEmergency=${isAmbulance || isEmergency}`)
        .then(({ data }) => setEstimate(data))
        .catch(() => setEstimate(null));
    } else {
      setEstimate(null);
    }
  }, [location?.lat, location?.lng, serviceType, isAmbulance, isEmergency]);

  const handleBook = async () => {
    if (!date) {
      Alert.alert('Required', 'Please select date');
      return;
    }
    if (!isDoctorSlot && !time) {
      Alert.alert('Required', 'Please select time');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        serviceType: isAmbulance ? 'ambulance' : serviceType,
        providerId: isAmbulance ? null : (provider?._id || null),
        preferredProviderId: preferredProviderId || undefined,
        bookForMemberId: bookForMemberId || undefined,
        doctorSlotId: isDoctorSlot ? doctorSlot._id : undefined,
        isEmergency: isAmbulance || isEmergency,
        requiresAmbulance: isAmbulance || requiresAmbulance,
        criticalPatientNotes: (isAmbulance || requiresAmbulance) ? criticalPatientNotes : undefined,
        providerGenderPreference: providerGenderPreference || 'any',
        durationMinutes: durationMinutes || 60,
        location: {
          ...location,
          address: address || location?.address || `${location?.village || ''} ${location?.pincode || ''}`.trim(),
        },
        destination: isAmbulance && destination ? destination : undefined,
        date: new Date(date).toISOString(),
        time: isDoctorSlot ? doctorSlot.startTime : time,
        notes,
      };
      const { data: booking } = await api.post('/bookings', payload);
      const amount = booking?.amount ?? 0;
      const tokenMsg = booking?.tokenNumber ? ` Token #${booking.tokenNumber}. Est. wait ~${booking.estimatedWaitMinutes || 0} min.` : '';
      if (amount > 0) {
        const { data: orderRes } = await api.post('/payments/create-order', { bookingId: booking._id });
        if (orderRes.alreadyPaid) {
          openSuccessModal('Booking confirmed!', (tokenMsg || 'Your visit is scheduled.').trim());
        } else {
          setPaymentData({ ...orderRes, bookingId: booking._id, tokenMsg });
          setPaymentModal(true);
        }
      } else {
        openSuccessModal('Booking confirmed!', (tokenMsg || 'Your visit is scheduled.').trim());
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to book';
      const suggestNext = err.response?.data?.suggestNext;
      setToast({ message: msg + (suggestNext ? ' Choose another slot from the provider profile.' : ''), type: 'error' });
      Alert.alert(
        suggestNext ? 'Slot full' : 'Error',
        msg + (suggestNext ? ' Choose another slot from the provider profile.' : ''),
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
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
      openSuccessModal('Payment successful!', 'Your booking is confirmed.');
    } catch (err) {
      const msg = err.response?.data?.message || 'Payment verification failed';
      setToast({ message: msg, type: 'error' });
      Alert.alert('Error', msg);
    } finally {
      setVerifying(false);
    }
  };

  const handlePaymentCancel = () => {
    setPaymentModal(false);
    setPaymentData(null);
    openSuccessModal('Booking created', 'You can pay later from My Bookings.');
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {toast && (
        <View style={[styles.toast, styles.toastError]}>
          <Ionicons name="alert-circle" size={20} color="#fff" />
          <Text style={styles.toastText} numberOfLines={3}>{toast.message}</Text>
        </View>
      )}
      <Text style={styles.title}>{isAmbulance ? 'Confirm Ambulance' : 'Confirm Booking'}</Text>
      <Text style={styles.sub}>
        {SERVICE_NAMES[serviceType]}
        {isAmbulance ? ' • Pickup → Hospital' : provider ? ` • ${provider.userId?.name}` : ' • Admin will assign'}
        {isDoctorSlot && doctorSlot ? ` • ${new Date(doctorSlot.date).toLocaleDateString()} ${doctorSlot.startTime}` : ''}
      </Text>
      {isAmbulance && destination && (
        <View style={styles.ambulanceSummary}>
          <Text style={styles.ambulanceFrom}>From: {location?.address || location?.village || 'Pickup'}</Text>
          <Text style={styles.ambulanceTo}>To: {destination.name || destination.address}</Text>
        </View>
      )}

      <Text style={styles.label}>Date</Text>
      <TextInput
        style={[styles.input, isDoctorSlot && styles.inputDisabled]}
        placeholder="YYYY-MM-DD"
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        editable={!isDoctorSlot}
      />

      {!isDoctorSlot && (
        <>
          <Text style={styles.label}>Time</Text>
          <View style={styles.slots}>
            {TIME_SLOTS.map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.slot, time === t && styles.slotActive]}
                onPress={() => setTime(t)}
              >
                <Text style={[styles.slotText, time === t && styles.slotTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
      {isDoctorSlot && doctorSlot && (
        <View style={styles.tokenPreview}>
          <Text style={styles.tokenPreviewText}>Slot: {doctorSlot.startTime}–{doctorSlot.endTime}</Text>
          <Text style={styles.tokenPreviewSub}>Token & queue will be assigned on confirm</Text>
        </View>
      )}

      <Text style={styles.label}>Book for</Text>
      <View style={styles.bookForRow}>
        <TouchableOpacity
          style={[styles.bookForChip, !bookForMemberId && styles.slotActive]}
          onPress={() => setBookForMemberId(null)}
        >
          <Text style={[styles.slotText, !bookForMemberId && styles.slotTextActive]}>Self</Text>
        </TouchableOpacity>
        {familyMembers.map((m) => (
          <TouchableOpacity
            key={m._id}
            style={[styles.bookForChip, bookForMemberId === m._id && styles.slotActive]}
            onPress={() => setBookForMemberId(m._id)}
          >
            <Text style={[styles.slotText, bookForMemberId === m._id && styles.slotTextActive]} numberOfLines={1}>{m.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {familyMembers.length > 0 && (
        <TouchableOpacity onPress={() => navigation.navigate('FamilyMembers')} style={styles.manageFamily}>
          <Text style={styles.manageFamilyText}>Manage family members</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.label}>Address (optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Full address for home visit"
        value={address}
        onChangeText={setAddress}
        multiline
      />

      <Text style={styles.label}>Notes (optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Any special requirements?"
        value={notes}
        onChangeText={setNotes}
        multiline
      />

      {!isAmbulance && (
        <>
          <Text style={styles.label}>Provider preference</Text>
          <View style={styles.slots}>
            {GENDER_OPTIONS.map((g) => (
              <TouchableOpacity
                key={g.value}
                style={[styles.slot, providerGenderPreference === g.value && styles.slotActive]}
                onPress={() => setProviderGenderPreference(g.value)}
              >
                <Text style={[styles.slotText, providerGenderPreference === g.value && styles.slotTextActive]}>{g.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
      {!isAmbulance && ['massage_therapist', 'physiotherapist'].includes(serviceType) && (
        <>
          <Text style={styles.label}>Duration (minutes)</Text>
          <View style={styles.slots}>
            {[30, 60, 90].map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.slot, durationMinutes === m && styles.slotActive]}
                onPress={() => setDurationMinutes(m)}
              >
                <Text style={[styles.slotText, durationMinutes === m && styles.slotTextActive]}>{m} min</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {!isAmbulance && (
        <TouchableOpacity
          style={[styles.emergencyToggle, isEmergency && styles.emergencyActive]}
          onPress={() => setIsEmergency(!isEmergency)}
        >
          <Text style={styles.emergencyText}>🚨 Emergency</Text>
          <Text style={styles.emergencySub}>{isEmergency ? 'Selected – higher priority' : 'Tap if urgent'}</Text>
        </TouchableOpacity>
      )}

      {!isAmbulance && (
        <TouchableOpacity
          style={[styles.criticalToggle, requiresAmbulance && styles.criticalActive]}
          onPress={() => setRequiresAmbulance(!requiresAmbulance)}
        >
          <Text style={styles.criticalText}>🚑 Critical patient – need ambulance</Text>
          <Text style={styles.criticalSub}>
            {requiresAmbulance ? 'Ambulance will be arranged for this visit' : 'Tap if patient needs ambulance'}
          </Text>
        </TouchableOpacity>
      )}
      {(isAmbulance || requiresAmbulance) && (
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder={isAmbulance ? 'Patient condition (optional)' : 'Brief patient condition (optional)'}
          value={criticalPatientNotes}
          onChangeText={setCriticalPatientNotes}
          multiline
        />
      )}

      {estimate != null && (
        <View style={styles.estimateCard}>
          <Text style={styles.estimateLabel}>Price estimate</Text>
          <Text style={styles.estimateAmount}>₹{estimate.amount?.toLocaleString('en-IN') || '0'}</Text>
          {estimate.distanceKm != null && <Text style={styles.estimateSub}>~{estimate.distanceKm} km</Text>}
          {estimate.etaMins != null && <Text style={styles.estimateSub}>ETA ~{estimate.etaMins} mins</Text>}
        </View>
      )}

      <TouchableOpacity
        style={styles.button}
        onPress={handleBook}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Confirm Booking</Text>
        )}
      </TouchableOpacity>

      <Modal visible={successModal.visible} animationType="fade" transparent>
        <View style={styles.successModalOverlay}>
          <View style={styles.successModalCard}>
            <View style={styles.successIconWrap}>
              <Ionicons name="checkmark-circle" size={64} color={theme.success || '#059669'} />
            </View>
            <Text style={styles.successModalTitle}>{successModal.title}</Text>
            {successModal.subtitle ? (
              <Text style={styles.successModalSubtitle}>{successModal.subtitle}</Text>
            ) : null}
            <TouchableOpacity style={styles.successModalButton} onPress={closeSuccessAndGoToBookings} activeOpacity={0.85}>
              <Text style={styles.successModalButtonText}>View my bookings</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background || '#f0fdfa' },
  content: { padding: 22, paddingBottom: 36 },
  title: { fontSize: 24, fontWeight: '800', color: theme.text, letterSpacing: -0.4 },
  sub: { fontSize: 15, color: theme.textSecondary, marginBottom: 24, marginTop: 4 },
  ambulanceSummary: { backgroundColor: 'rgba(239,68,68,0.06)', padding: 16, borderRadius: 14, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)' },
  ambulanceFrom: { fontSize: 13, color: theme.error, marginBottom: 6 },
  ambulanceTo: { fontSize: 15, fontWeight: '600', color: theme.error },
  label: { fontSize: 14, fontWeight: '600', color: theme.text, marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    fontSize: 16,
    backgroundColor: theme.surface,
  },
  textArea: { minHeight: 88, textAlignVertical: 'top' },
  bookForRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  bookForChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.surface,
    borderWidth: 1.5,
    borderColor: theme.border,
    maxWidth: 120,
  },
  manageFamily: { marginBottom: 18 },
  manageFamilyText: { fontSize: 13, color: theme.primary, fontWeight: '600' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 22 },
  slot: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: theme.surface,
    borderWidth: 1.5,
    borderColor: theme.border,
  },
  slotActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  slotText: { fontSize: 14, color: theme.text, fontWeight: '500' },
  slotTextActive: { color: '#fff', fontWeight: '600' },
  emergencyToggle: { padding: 16, borderRadius: 14, backgroundColor: 'rgba(239,68,68,0.06)', borderWidth: 1.5, borderColor: 'rgba(239,68,68,0.25)', marginBottom: 16 },
  emergencyActive: { backgroundColor: 'rgba(239,68,68,0.12)', borderColor: theme.error },
  emergencyText: { fontSize: 15, fontWeight: '600', color: '#991b1b' },
  emergencySub: { fontSize: 13, color: theme.textSecondary, marginTop: 4 },
  criticalToggle: { padding: 16, borderRadius: 14, backgroundColor: 'rgba(59,130,246,0.06)', borderWidth: 1.5, borderColor: 'rgba(59,130,246,0.25)', marginBottom: 16 },
  criticalActive: { backgroundColor: 'rgba(59,130,246,0.12)', borderColor: theme.info },
  criticalText: { fontSize: 15, fontWeight: '600', color: '#1e40af' },
  criticalSub: { fontSize: 13, color: theme.textSecondary, marginTop: 4 },
  estimateCard: { backgroundColor: theme.primaryFaded || 'rgba(13,148,136,0.08)', padding: 18, borderRadius: 16, marginBottom: 24, borderWidth: 1, borderColor: 'rgba(13,148,136,0.2)' },
  estimateLabel: { fontSize: 12, color: theme.primaryDark, fontWeight: '600', marginBottom: 6 },
  estimateAmount: { fontSize: 24, fontWeight: '800', color: theme.primaryDark },
  estimateSub: { fontSize: 13, color: theme.textSecondary, marginTop: 6 },
  button: {
    backgroundColor: theme.primary,
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 17 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: theme.surface, borderRadius: 20, padding: 28, minHeight: 280 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 18, textAlign: 'center' },
  cancelBtn: { marginTop: 18, padding: 14, alignItems: 'center' },
  cancelBtnText: { color: theme.textSecondary, fontSize: 15, fontWeight: '500' },
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successModalCard: {
    backgroundColor: theme.surface || '#fff',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 12,
  },
  successIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: (theme.success || '#059669') + '18',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successModalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  successModalSubtitle: {
    fontSize: 15,
    color: theme.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  successModalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.primary,
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 14,
    width: '100%',
  },
  successModalButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  inputDisabled: { backgroundColor: theme.borderLight, color: theme.textSecondary },
  tokenPreview: { backgroundColor: theme.primaryFaded, padding: 14, borderRadius: 12, marginBottom: 18 },
  tokenPreviewText: { fontSize: 15, fontWeight: '600', color: theme.primaryDark },
  tokenPreviewSub: { fontSize: 12, color: theme.textSecondary, marginTop: 4 },
  toast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    zIndex: 1000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  toastError: { backgroundColor: '#dc2626' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', flex: 1 },
});
