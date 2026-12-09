import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { ReportStatus, STATUS_LABELS } from '../types/report';

export function statusColors(colors: Palette): Record<ReportStatus, string> {
  return {
    pending: colors.statusPending,
    in_progress: colors.statusInProgress,
    resolved: colors.statusResolved,
  };
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const c = statusColors(colors)[status];
  return (
    <View style={[styles.badge, { backgroundColor: c + '22' }]}>
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text style={[styles.text, { color: c }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

export const statusColor = (s: ReportStatus, colors: Palette) => statusColors(colors)[s];

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  text: { fontSize: 13, fontWeight: '600' },
});