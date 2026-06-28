import { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/auth';

// In a real app this comes from the org's onboarding link
const ORG_ID = process.env.EXPO_PUBLIC_ORG_ID ?? 'YOUR_ORG_ID';

export default function PhoneScreen() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const { sendOtp } = useAuthStore();

  const isEmail = identifier.includes('@');
  const label = isEmail ? 'Email address' : 'Phone number';
  const placeholder = isEmail ? 'you@example.com' : '+1 555 000 0000';

  async function handleSend() {
    if (!identifier.trim()) return;
    setLoading(true);
    try {
      await sendOtp(identifier.trim(), ORG_ID);
      router.push({ pathname: '/auth/otp', params: { identifier: identifier.trim() } });
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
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

      <Text style={styles.title}>Sign in</Text>
      <Text style={styles.subtitle}>
        Enter your phone number or email to receive a one-time code.
      </Text>

      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={identifier}
        onChangeText={setIdentifier}
        placeholder="+1 555 000 0000 or email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoFocus
      />

      <TouchableOpacity
        style={[styles.btn, (!identifier.trim() || loading) && styles.btnDisabled]}
        onPress={handleSend}
        disabled={!identifier.trim() || loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.btnText}>Send Code</Text>
        }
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
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    borderWidth: 1.5, borderColor: '#d1d5db', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 16,
    marginBottom: 24, color: '#1a1a1a',
  },
  btn: {
    backgroundColor: '#1a3c5e', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
