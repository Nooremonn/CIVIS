import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

const STEPS = ['Capture', 'Detect', 'Confirm', 'Done'];

// current = index of the step the citizen is on (0 to 3)
export function StepProgress({ current }: { current: number }) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.row} accessibilityLabel={`Step ${current + 1} of ${STEPS.length}: ${STEPS[current]}`}>
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <View key={label} style={styles.item}>
            <View style={[styles.bar, (done || active) && { backgroundColor: colors.accent }]} />
            <Text style={[styles.label, active && styles.labelActive, done && { color: colors.accent }]}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  item: { flex: 1 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  label: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  labelActive: { color: colors.text, fontWeight: '600' },
});