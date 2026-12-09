import { useMemo, useCallback, useState  } from 'react';
import { CivisHeader } from '../components/civis-header';
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { StatusBadge, statusColor } from '../components/status-badge';
import { listReports } from '../services/reportService';
import { radius, shadow, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { HAZARD_META } from '../theme/hazard-meta';
import { formatDateTime, HAZARD_LABELS, Report, ReportStatus, STATUS_LABELS } from '../types/report';

type Filter = 'all' | ReportStatus;
const FILTERS: Filter[] = ['all', 'pending', 'in_progress', 'resolved'];
const filterLabel = (f: Filter) => (f === 'all' ? 'All' : STATUS_LABELS[f]);

export default function MyReportsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(() => {
    setLoading(true);
    setFailed(false);
    listReports()
      .then(setReports)
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const count = (f: Filter) => (f === 'all' ? reports.length : reports.filter((r) => r.status === f).length);
  const visible = filter === 'all' ? reports : reports.filter((r) => r.status === filter);

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((f) => {
            const selected = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && { color: '#fff' }]}>
                  {filterLabel(f)} {count(f)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : failed ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Could not load your reports</Text>
          <Text style={styles.emptyText}>Check your internet connection and try again.</Text>
          <Pressable onPress={load} style={styles.retry} accessibilityRole="button">
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{filter === 'all' ? 'No reports yet' : 'Nothing here'}</Text>
              <Text style={styles.emptyText}>
                {filter === 'all'
                  ? 'Tap Report Hazard on the home screen to file your first report.'
                  : `You have no ${filterLabel(filter).toLowerCase()} reports.`}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/report-details', params: { id: item.id } })}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
              accessibilityLabel={`${HAZARD_LABELS[item.hazard]}, ${STATUS_LABELS[item.status]}`}
            >
              <View style={[styles.accent, { backgroundColor: statusColor(item.status, colors) }]} />
              {item.photoUri ? (
                <Image source={{ uri: item.photoUri }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Text style={{ fontSize: 28 }}>{HAZARD_META[item.hazard].icon}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{HAZARD_LABELS[item.hazard]}</Text>
                <Text style={styles.cardSub}>{formatDateTime(item.capturedAt)}</Text>
                <View style={{ marginTop: spacing.sm }}>
                  <StatusBadge status={item.status} />
                </View>
              </View>
              <Text style={styles.chev}>›</Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
  chips: { paddingHorizontal: spacing.md, gap: spacing.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    paddingLeft: spacing.md + 6,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow,
  },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  thumb: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.border },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  cardTitle: { ...typography.body, fontWeight: '600', color: colors.text },
  cardSub: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  chev: { fontSize: 26, color: colors.textMuted },
  empty: { alignItems: 'center', marginTop: 80, paddingHorizontal: spacing.lg },
  emptyTitle: { ...typography.heading, color: colors.text },
  emptyText: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, textAlign: 'center', lineHeight: 22 },
  retry: { marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.primary },
  retryText: { ...typography.button, color: colors.primary },
});