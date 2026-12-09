import { useMemo, ReactNode  } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

type Props = TextInputProps & { label: string; error?: string; rightAccessory?: ReactNode };

export function CivisTextField({ label, error, style, rightAccessory, ...rest }: Props) {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            !!rightAccessory && styles.inputWithAccessory,
            !!error && styles.inputError,
            style,
          ]}
          {...rest}
        />
        {!!rightAccessory && <View style={styles.accessory}>{rightAccessory}</View>}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: { ...typography.caption, color: colors.text, marginBottom: spacing.xs, fontWeight: '600' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    ...typography.body,
    color: colors.text,
  },
  inputWithAccessory: { paddingRight: 72 },
  inputError: { borderColor: colors.danger },
  accessory: { position: 'absolute', right: spacing.sm, top: 0, bottom: 0, justifyContent: 'center' },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
});
