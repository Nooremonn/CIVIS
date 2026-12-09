import { useMemo, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { detectHazard, IS_MOCK_AI } from '../services/aiService';
import { clearDraft, getDraft } from '../services/draftStore';
import { createReport } from '../services/reportService';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { StepProgress } from '../components/step-progress';
import {
  DetectionResult,
  formatDateTime,
  HAZARD_LABELS,
  HazardClass,
  isReportable,
  needsRoadType,
  ROAD_TYPE_LABELS,
  RoadType,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
} from '../types/report';

const TEST_CLASSES: HazardClass[] = ['pothole', 'crack', 'manhole_hazard', 'streetlight_broken', 'manhole_good'];

export default function DetectionScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const draft = getDraft();
  const [detecting, setDetecting] = useState(true);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [roadType, setRoadType] = useState<RoadType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState('');

  const runDetection = async (force?: HazardClass) => {
    if (!draft) return;
    setDetecting(true);
    setError('');
    setRoadType(null);
    try {
      setResult(await detectHazard(draft.photoUri, force));
    } catch (e: any) {
      setResult(null);
      setError(e?.message ?? 'Detection failed. Please retake the photo.');
    } finally {
      setDetecting(false);
    }
  };

  useEffect(() => {
    if (!draft) {
      router.replace('/home');
      return;
    }
    runDetection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!draft) return null;

  const reportable = result ? isReportable(result.hazardClass) : false;
  const roadTypeRequired = result ? needsRoadType(result.hazardClass) : false;
  const canSubmit = reportable && (!roadTypeRequired || roadType !== null);

  const handleRetake = () => {
    clearDraft();
    router.back(); // back to camera
  };

  const handleSubmit = async () => {
    if (!result || !isReportable(result.hazardClass)) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const report = await createReport({
        photoUri: draft.photoUri,
        hazard: result.hazardClass,
        confidence: result.confidence,
        severity: result.severity,
        latitude: draft.latitude,
        longitude: draft.longitude,
        capturedAt: draft.capturedAt,
        roadType: roadTypeRequired ? roadType ?? undefined : undefined,
      });
      clearDraft();
      router.replace({ pathname: '/submitted', params: { id: report.id } });
    } catch {
      setError('Could not submit the report. Please try again.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <StepProgress current={detecting ? 1 : 2} />
      <ScrollView contentContainerStyle={styles.content}>
        <Image source={{ uri: draft.photoUri }} style={styles.photo} />

        <View style={styles.metaRow}>
          <Text style={styles.meta}>📍 {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}</Text>
          <Text style={styles.meta}>🕒 {formatDateTime(draft.capturedAt)}</Text>
        </View>

        {detecting ? (
          <View style={styles.card}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.muted, { marginTop: spacing.sm }]}>Analysing photo…</Text>
          </View>
        ) : result ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Detected</Text>
            {reportable ? (
              <>
                <Text style={styles.hazardTitle}>{HAZARD_LABELS[result.hazardClass]}</Text>
                <Text style={styles.muted}>Confidence: {Math.round(result.confidence * 100)}%</Text>

                {!!result.severity && (
                  <View style={styles.severityRow}>
                    <Text style={styles.muted}>AI severity</Text>
                    <View
                      style={[styles.severityChip, { backgroundColor: SEVERITY_COLORS[result.severity] }]}
                    >
                      <Text style={styles.severityText}>{SEVERITY_LABELS[result.severity]}</Text>
                    </View>
                  </View>
                )}
              </>
            ) : (
              <Text style={styles.hazardTitle}>No hazard occurred</Text>
            )}

            {IS_MOCK_AI && (
              <Text style={styles.mockNote}>
                Demo mode: this result is simulated, not from the real AI model.
              </Text>
            )}
          </View>
        ) : null}

        {/* Road type: only for potholes and cracks */}
        {result && roadTypeRequired && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Road type</Text>
            <Text style={[styles.muted, { marginBottom: spacing.sm }]}>Which kind of road is this on?</Text>
            <View style={styles.roadRow}>
              {(['highway', 'inner_city'] as RoadType[]).map((t) => {
                const selected = roadType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setRoadType(t)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[styles.roadOption, selected && styles.roadOptionSelected]}
                  >
                    <Text style={[styles.roadText, selected && { color: '#fff' }]}>{ROAD_TYPE_LABELS[t]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {!!error && <Text style={styles.error}>{error}</Text>}

        {__DEV__ && IS_MOCK_AI && (
          <View style={styles.devBox}>
            <Text style={styles.devTitle}>Developer test: force a result</Text>
            <View style={styles.devRow}>
              {TEST_CLASSES.map((c) => (
                <Pressable key={c} onPress={() => runDetection(c)} style={styles.devChip}>
                  <Text style={styles.devChipText}>{c}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          <CivisButton title="Retake" variant="outline" onPress={handleRetake} disabled={submitting} />
        </View>
        <View style={{ flex: 1.4 }}>
          <CivisButton
            title="Confirm & Submit"
            onPress={handleSubmit}
            loading={submitting}
            disabled={!canSubmit || detecting || submitting}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  photo: { width: '100%', height: 260, borderRadius: radius.lg, backgroundColor: colors.border },
  metaRow: { marginVertical: spacing.md, gap: 4 },
  meta: { ...typography.caption, color: colors.textMuted },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardLabel: { ...typography.caption, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  hazardTitle: { ...typography.heading, color: colors.text, marginVertical: spacing.xs },
  muted: { ...typography.body, color: colors.textMuted },
  mockNote: {
    ...typography.caption,
    color: '#92400E',
    backgroundColor: '#FEF3C7',
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.md,
    overflow: 'hidden',
  },
  warn: { ...typography.body, color: colors.danger, marginTop: spacing.md },
  severityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  severityChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  severityText: { ...typography.caption, color: '#fff', fontWeight: '700' },
  roadRow: { flexDirection: 'row', gap: spacing.sm },
  roadOption: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
  },
  roadOptionSelected: { backgroundColor: colors.primary },
  roadText: { ...typography.button, color: colors.primary },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  devBox: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.textMuted, borderRadius: radius.md, padding: spacing.md },
  devTitle: { ...typography.caption, color: colors.textMuted, marginBottom: spacing.sm },
  devRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  devChip: { backgroundColor: colors.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  devChipText: { fontSize: 12, color: colors.text },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});