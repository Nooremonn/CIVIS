import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { passwordStrength } from '../utils/validation';

const SEGMENTS = 4;

export function PasswordStrength({ password }: { password: string }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (!password) return null;

  const { label, color, score, problems, isStrong } = passwordStrength(password);
  const filled = Math.min(SEGMENTS, Math.ceil((score / 5) * SEGMENTS));

  return (
    <View style={styles.wrapper} accessibilityLiveRegion="polite">
      <View style={styles.barRow}>
        {Array.from({ length: SEGMENTS }).map((_, i) => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: i < filled ? color : colors.border }]}
          />
        ))}
        <Text style={[styles.label, { color }]}>{label}</Text>
      </View>

      {!isStrong && (
        <View style={styles.rules}>
          {problems.map((rule) => (
            <Text key={rule} style={styles.rule}>
              • {rule}
            </Text>
          ))}
        </View>
      )}

      {isStrong && <Text style={[styles.rule, { color: colors.success }]}>• Strong password ✓</Text>}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  wrapper: { marginTop: -spacing.sm, marginBottom: spacing.md },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  segment: { flex: 1, height: 6, borderRadius: radius.pill },
  label: { ...typography.caption, fontWeight: '700', marginLeft: spacing.sm, minWidth: 52, textAlign: 'right' },
  rules: { marginTop: spacing.sm, gap: 2 },
  rule: { ...typography.caption, color: colors.textMuted },
});
