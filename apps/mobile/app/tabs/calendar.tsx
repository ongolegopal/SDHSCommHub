import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function CalendarScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.title}>Calendar</Text>
      <View style={styles.placeholder}>
        <Text style={styles.icon}>📅</Text>
        <Text style={styles.label}>Events calendar coming in Phase 2</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: '#1a1a1a', marginBottom: 24 },
  placeholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  icon: { fontSize: 48, marginBottom: 12 },
  label: { fontSize: 15, color: '#94a3b8' },
});
