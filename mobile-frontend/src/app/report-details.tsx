import { useMemo, useEffect, useState  } from 'react';
import { CivisHeader } from '../components/civis-header';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBadge } from '../components/status-badge';
import { getReport } from '../services/reportService';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import {
  formatDateTime,
  HAZARD_LABELS,
  Report,
  ROAD_TYPE_LABELS,
  SEVERITY_LABELS,
} from '../types/report';

export default function ReportDetailsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { id } = useLocalSearchParams<{ id: string }>();
  const [report, setReport] = useState<Report | null | undefined>(undefined);

  useEffect(() => {
    getReport(id ?? '').then((r) => setReport(r ?? null));
  }, [id]);

  const Header = (
    <CivisHeader title="Report details" />
  );

  if (report === undefined) {
    return (
      <SafeAreaView style={styles.container}>
        {Header}
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      </SafeAreaView>
    );
  }

  if (report === null) {
    return (
      <SafeAreaView style={styles.container}>
        {Header}
        <Text style={[styles.muted, { textAlign: 'center', marginTop: spacing.xl }]}>Report not found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {Header}
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl }}>
        {report.photoUri ? (
          <Image source={{ uri: report.photoUri }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.photoPlaceholder]}>
            <Text style={{ fontSize: 40 }}>📷</Text>
            <Text style={styles.muted}>Sample report (no photo)</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.hazard}>{HAZARD_LABELS[report.hazard]}</Text>
            <StatusBadge status={report.status} />
          </View>

          <Row label="Report ID" value={report.id} />
          <Row label="Reported" value={formatDateTime(report.capturedAt)} />
          <Row label="Location" value={`${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`} />
          {report.roadType && <Row label="Road type" value={ROAD_TYPE_LABELS[report.roadType]} />}
          {report.severity && <Row label="Severity" value={SEVERITY_LABELS[report.severity]} />}
          <Row label="Confidence" value={`${Math.round(report.confidence * 100)}%`} />
          <Row label="Department" value={report.department} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
  muted: { ...typography.caption, color: colors.textMuted },
  photo: { width: '100%', height: 220, borderRadius: radius.lg, backgroundColor: colors.border },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  hazard: { ...typography.heading, color: colors.text, flexShrink: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  rowLabel: { ...typography.caption, color: colors.textMuted },
  rowValue: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: spacing.md,
  },
});
