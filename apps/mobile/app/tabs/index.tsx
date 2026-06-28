import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/auth';

interface Program {
  id: string;
  name: string;
  description: string;
  type: string;
  status: 'draft' | 'active' | 'completed' | 'archived';
  my_role: string;
  member_count: number;
  next_event_at: string | null;
}

const STATUS_COLOR: Record<string, string> = {
  draft: '#f3f4f6',
  active: '#dcfce7',
  completed: '#dbeafe',
  archived: '#f1f5f9',
};

const STATUS_TEXT: Record<string, string> = {
  draft: '#6b7280',
  active: '#166534',
  completed: '#1e40af',
  archived: '#94a3b8',
};

const TYPE_ICON: Record<string, string> = {
  in_person: '📍',
  virtual: '💻',
  hybrid: '🔀',
};

function ProgramCard({ item, onPress }: { item: Program; onPress: () => void }) {
  const nextEvent = item.next_event_at
    ? new Date(item.next_event_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardType}>{TYPE_ICON[item.type] ?? '📋'}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLOR[item.status] }]}>
          <Text style={[styles.badgeText, { color: STATUS_TEXT[item.status] }]}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </Text>
        </View>
      </View>
      <Text style={styles.cardName}>{item.name}</Text>
      {item.description ? (
        <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
      ) : null}
      <View style={styles.cardMeta}>
        <Text style={styles.metaText}>👥 {item.member_count} members</Text>
        {nextEvent && <Text style={styles.metaText}>📅 {nextEvent}</Text>}
        <Text style={styles.metaRole}>{item.my_role.replace('_', ' ')}</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { user } = useAuthStore();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const data = await api.get<Program[]>('/programs');
      setPrograms(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { load(); }, []);

  const grouped = {
    active: programs.filter(p => p.status === 'active'),
    draft: programs.filter(p => p.status === 'draft'),
    completed: programs.filter(p => p.status === 'completed'),
    archived: programs.filter(p => p.status === 'archived'),
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a3c5e" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0] ?? 'there'} 👋</Text>
          <Text style={styles.subtitle}>Your programs</Text>
        </View>
        {(user?.orgRole === 'org_admin' || user?.orgRole === 'org_head') && (
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => router.push('/programs/new')}
          >
            <Text style={styles.newBtnText}>+ New</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={[
          ...grouped.active,
          ...grouped.draft,
          ...grouped.completed,
          ...grouped.archived,
        ]}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListHeaderComponent={
          grouped.active.length ? (
            <View style={styles.sectionHeader}>
              <View style={styles.liveIndicator} />
              <Text style={styles.sectionTitle}>Active Programs</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <ProgramCard
            item={item}
            onPress={() => router.push(`/programs/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>No programs yet</Text>
            <Text style={styles.emptyHint}>Your coordinator will add you to programs.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  greeting: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 2 },
  newBtn: {
    backgroundColor: '#1a3c5e', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10,
  },
  newBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginTop: 4 },
  liveIndicator: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e', marginRight: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.05,
    shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  cardType: { fontSize: 20 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  cardName: { fontSize: 17, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  cardDesc: { fontSize: 14, color: '#64748b', lineHeight: 20, marginBottom: 10 },
  cardMeta: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  metaText: { fontSize: 12, color: '#64748b' },
  metaRole: { fontSize: 12, color: '#1a3c5e', fontWeight: '600', textTransform: 'capitalize' },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: '#1a1a1a', marginBottom: 6 },
  emptyHint: { fontSize: 14, color: '#94a3b8', textAlign: 'center' },
});
