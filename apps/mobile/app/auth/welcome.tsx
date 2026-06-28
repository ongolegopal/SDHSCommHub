import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { router } from 'expo-router';

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.logoBox}>
          <Text style={styles.logoText}>VH</Text>
        </View>
        <Text style={styles.appName}>VolunteerHub</Text>
        <Text style={styles.tagline}>One channel for every program.{'\n'}Stay coordinated, stay connected.</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/auth/phone')}>
          <Text style={styles.primaryBtnText}>Get Started</Text>
        </TouchableOpacity>
        <Text style={styles.hint}>Sign in with your phone number or email</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 32 },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logoBox: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: '#1a3c5e', justifyContent: 'center', alignItems: 'center', marginBottom: 20,
  },
  logoText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  appName: { fontSize: 30, fontWeight: '800', color: '#1a3c5e', marginBottom: 12 },
  tagline: { fontSize: 16, color: '#64748b', textAlign: 'center', lineHeight: 24 },
  actions: { paddingBottom: 48 },
  primaryBtn: {
    backgroundColor: '#1a3c5e', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginBottom: 12,
  },
  primaryBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  hint: { textAlign: 'center', color: '#94a3b8', fontSize: 13 },
});
