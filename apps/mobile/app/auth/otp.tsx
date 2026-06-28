import { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '../../store/auth';

const ORG_ID = process.env.EXPO_PUBLIC_ORG_ID ?? 'YOUR_ORG_ID';

export default function OtpScreen() {
  const { identifier } = useLocalSearchParams<{ identifier: string }>();
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { verifyOtp, sendOtp } = useAuthStore();

  async function handleVerify() {
    if (otp.length !== 6) return;
    setLoading(true);
    try {
      await verifyOtp(identifier, otp, ORG_ID, name || undefined);
      router.replace('/tabs');
    } catch (e: any) {
      Alert.alert('Invalid code', e.message ?? 'Please check the code and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    try {
      await sendOtp(identifier, ORG_ID);
      Alert.alert('Sent', 'A new code has been sent.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <TouchableOpacity style={styles.back} onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Enter the code</Text>
      <Text style={styles.subtitle}>
        We sent a 6-digit code to{'\n'}<Text style={styles.bold}>{identifier}</Text>
      </Text>

      <Text style={styles.label}>6-digit code</Text>
      <TextInput
        style={styles.otpInput}
        value={otp}
        onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        placeholder="000000"
        placeholderTextColor="#cbd5e1"
      />

      <Text style={styles.label}>Your name (first time only)</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Full name"
        autoCapitalize="words"
      />

      <TouchableOpacity
        style={[styles.btn, (otp.length !== 6 || loading) && styles.btnDisabled]}
        onPress={handleVerify}
        disabled={otp.length !== 6 || loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.btnText}>Verify &amp; Sign In</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={styles.resend} onPress={handleResend}>
        <Text style={styles.resendText}>Didn't receive it? Resend code</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 28, paddingTop: 60 },
  back: { marginBottom: 32 },
  backText: { color: '#1a3c5e', fontSize: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1a1a1a', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#64748b', lineHeight: 22, marginBottom: 32 },
  bold: { fontWeight: '700', color: '#1a1a1a' },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  otpInput: {
    borderWidth: 1.5, borderColor: '#d1d5db', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 28,
    letterSpacing: 8, marginBottom: 24, color: '#1a1a1a', textAlign: 'center',
  },
  input: {
    borderWidth: 1.5, borderColor: '#d1d5db', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 16,
    marginBottom: 24, color: '#1a1a1a',
  },
  btn: {
    backgroundColor: '#1a3c5e', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center', marginBottom: 16,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  resend: { alignItems: 'center' },
  resendText: { color: '#1a3c5e', fontSize: 14 },
});
