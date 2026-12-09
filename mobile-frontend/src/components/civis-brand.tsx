import { useMemo } from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { spacing } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

const LOGO = require('../../assets/images/logo-mark.png');

/** The CIVIS emblem + wordmark, used on the landing and auth screens. */
export function CivisBrand({
  size = 40,
  label = true,
  style,
}: {
  size?: number;
  label?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.row, style]}>
      <Image source={LOGO} style={{ width: size, height: size }} resizeMode="contain" />
      {label && <Text style={styles.word}>CIVIS</Text>}
    </View>
  );
}

/** Just the emblem, for tiles and hero frames. */
export function CivisMark({ size = 40 }: { size?: number }) {
  return <Image source={LOGO} style={{ width: size, height: size }} resizeMode="contain" />;
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  word: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 6,
    color: colors.text,
  },
});
