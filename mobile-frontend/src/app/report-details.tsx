import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { StatusBadge, statusColor } from '../components/status-badge';
import { getReport, updateReportStatus } from '../services/reportService';
import { colors, radius, spacing, typography } from '../theme/civis';
import {
  formatDateTime,
  HAZARD_LABELS,
  Report,
  ReportStatus,
  ROAD_TYPE_LABELS,
  SEVERITY_LABELS,
  STATUS_LABELS,
} from '../types/report';

const STEPS: ReportStatus[] = ['pending', 'in_progress', 'resolved'];

export default function ReportDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [report, setReport] = useState<Report | null | undefined>(undefined);
  const [updating, setUpdating] = useState(false);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    getReport(id ?? '').then((r) => setReport(r ?? null));
  }, [id]);

  const Header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
        <Text style={styles.backText}>‹</Text>
      </Pressable>
      <Text style={styles.title}>Report details</Text>
    </View>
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

  const reachedIndex = STEPS.indexOf(report.status);

  const nextStatus: 'In Progress' | 'Resolved' | null =
    report.status === 'pending' ? 'In Progress' : report.status === 'in_progress' ? 'Resolved' : null;

  const advanceStatus = async () => {
    if (!nextStatus) return;
    setStatusError('');
    try {
      setUpdating(true);
      setReport(await updateReportStatus(report.id, nextStatus));
    } catch (e: any) {
      setStatusError(e?.message ?? 'Could not update the report.');
    } finally {
      setUpdating(false);
    }
  };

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
          <Text style={styles.hazard}>{HAZARD_LABELS[report.hazard]}</Text>
          <StatusBadge status={report.status} />

          <Row label="Report ID" value={report.id} />
          <Row label="Reported" value={formatDateTime(report.capturedAt)} />
          <Row label="Location" value={`${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`} />
          {report.roadType && <Row label="Road type" value={ROAD_TYPE_LABELS[report.roadType]} />}
          {report.severity && <Row label="Severity" value={SEVERITY_LABELS[report.severity]} />}
          <Row label="Confidence" value={`${Math.round(report.confidence * 100)}%`} />
          <Row label="Department" value={report.department} />
        </View>

        {nextStatus && (
          <View style={styles.action}>
            <CivisButton
              title={nextStatus === 'In Progress' ? 'Mark as In Progress' : 'Mark as Resolved'}
              onPress={advanceStatus}
              loading={updating}
            />
            <Text style={styles.actionHint}>
              A department officer moves a report forward. In this demo you can advance your own report.
            </Text>
            {!!statusError && <Text style={styles.actionError}>{statusError}</Text>}
          </View>
        )}

        <Text style={styles.section}>Status timeline</Text>
        <View style={styles.card}>
          {STEPS.map((step, i) => {
            const reached = i <= reachedIndex;
            const entry = report.history.find((h) => h.status === step);
            const color = reached ? statusColor(step) : colors.border;
            return (
              <View key={step} style={styles.stepRow}>
                <View style={styles.rail}>
                  <View style={[styles.dot, { backgroundColor: color }]}>
                    {reached && <Text style={styles.dotCheck}>✓</Text>}
                  </View>
                  {i < STEPS.length - 1 && (
                    <View
                      style={[styles.line, { backgroundColor: i < reachedIndex ? statusColor(step) : colors.border }]}
                    />
                  )}
                </View>
                <View style={{ flex: 1, paddingBottom: i < STEPS.length - 1 ? spacing.lg : 0 }}>
                  <Text style={[styles.stepTitle, !reached && { color: colors.textMuted }]}>
                    {STATUS_LABELS[step]}
                  </Text>
                  <Text style={styles.muted}>{entry ? formatDateTime(entry.at) : 'Waiting'}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
  hazard: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  rowLabel: { ...typography.caption, color: colors.textMuted },
  rowValue: { ...typography.caption, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right', marginLeft: spacing.md },
  section: { ...typography.heading, color: colors.text, marginTop: spacing.lg },
  stepRow: { flexDirection: 'row' },
  rail: { alignItems: 'center', marginRight: spacing.md },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dotCheck: { color: '#fff', fontSize: 13, fontWeight: '700' },
  line: { width: 3, flex: 1, minHeight: 28 },
  stepTitle: { ...typography.body, fontWeight: '600', color: colors.text },
  action: { marginTop: spacing.lg },
  actionHint: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 18 },
  actionError: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
});