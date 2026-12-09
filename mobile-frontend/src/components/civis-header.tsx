import { useMemo } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { CivisMark } from './civis-brand';
import { spacing } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

/**
 * The branded header used on every inner page: the CIVIS emblem and name sit in the
 * centre, the page name sits under them, and the back chevron is pinned to the left.
 */
export function CivisHeader({
  title,
  style,
  showBack = true,
}: {
  title?: string;
  style?: StyleProp<ViewStyle>;
  showBack?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.wrap, style]}>
      {showBack && (
        <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      )}

      <View style={styles.brandRow}>
        <CivisMark size={42} />
        <Text style={styles.word}>CIVIS</Text>
      </View>
      {!!title && <Text style={styles.title}>{title}</Text>}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 56,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  back: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.sm,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { fontSize: 24, fontWeight: '800', letterSpacing: 6, color: colors.primary },
  title: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.textMuted,
    textTransform: 'uppercase',
    marginTop: 2,
  },
});
