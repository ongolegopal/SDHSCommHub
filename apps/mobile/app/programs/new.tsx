import { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../lib/api';

type ProgramType = 'in_person' | 'virtual' | 'hybrid';

export default function NewProgramScreen() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<ProgramType>('in_person');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);

  const types: { value: ProgramType; label: string; icon: string }[] = [
    { value: 'in_person', label: 'In Person', icon: '📍' },
    { value: 'virtual', label: 'Virtual', icon: '💻' },
    { value: 'hybrid', label: 'Hybrid', icon: '🔀' },
  ];

  async function handleCreate() {
    if (!name.trim()) return;
    setLoading(true);
    try {
      const program = await api.post<{ id: string }>('/programs', {
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        location: location.trim() || undefined,
      });
      router.replace(`/programs/${program.id}`);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>New Program</Text>
        <TouchableOpacity onPress={handleCreate} disabled={!name.trim() || loading}>
          {loading
            ? <ActivityIndicator color="#1a3c5e" />
            : <Text style={[styles.create, !name.trim() && styles.createDisabled]}>Create</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.form} contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.label}>Program name *</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="e.g. Food Drive 2026"
          autoFocus
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          value={description}
          onChangeText={setDescription}
          placeholder="What is this program about?"
          multiline
          numberOfLines={3}
        />

        <Text style={styles.label}>Type</Text>
        <View style={styles.typeRow}>
          {types.map(t => (
            <TouchableOpacity
              key={t.value}
              style={[styles.typeBtn, type === t.value && styles.typeBtnActive]}
              onPress={() => setType(t.value)}
            >
              <Text style={styles.typeIcon}>{t.icon}</Text>
              <Text style={[styles.typeLabel, type === t.value && styles.typeLabelActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {type !== 'virtual' && (
          <>
            <Text style={styles.label}>Location</Text>
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={setLocation}
              placeholder="Address or venue name"
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  cancel: { color: '#64748b', fontSize: 16 },
  heading: { fontSize: 17, fontWeight: '700', color: '#1a1a1a' },
  create: { color: '#1a3c5e', fontSize: 16, fontWeight: '700' },
  createDisabled: { opacity: 0.3 },
  form: { flex: 1, padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 16 },
  input: {
    borderWidth: 1.5, borderColor: '#d1d5db', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: '#1a1a1a',
  },
  textarea: { height: 90, textAlignVertical: 'top' },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeBtn: {
    flex: 1, borderWidth: 1.5, borderColor: '#d1d5db', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  typeBtnActive: { borderColor: '#1a3c5e', backgroundColor: '#eff6ff' },
  typeIcon: { fontSize: 22, marginBottom: 4 },
  typeLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  typeLabelActive: { color: '#1a3c5e' },
});
