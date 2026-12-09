import { useMemo, useState  } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisBrand } from '../components/civis-brand';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { CivisTextField } from '../components/civis-text-field';
import { PasswordStrength } from '../components/password-strength';
import { resetPassword } from '../services/authService';
import { spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { passwordStrength } from '../utils/validation';

export default function ResetPasswordNewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { email, otp } = useLocalSearchParams<{ email: string; otp: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleReset = async () => {
    setPasswordError('');
    setConfirmError('');
    setError('');

    let invalid = false;
    if (!passwordStrength(password).isStrong) {
      setPasswordError('Your password is not strong enough yet.');
      invalid = true;
    }
    if (password !== confirm) {
      setConfirmError('The passwords do not match.');
      invalid = true;
    }
    if (invalid) return;

    try {
      setLoading(true);
      await resetPassword(email ?? '', otp ?? '', password);
      setDone(true);
    } catch (e: any) {
      setError(e.message ?? 'Could not reset the password.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <View style={styles.check}>
            <Text style={styles.checkText}>✓</Text>
          </View>
          <CivisBrand size={36} style={{ marginBottom: spacing.md }} />
          <Text style={styles.title}>Password updated</Text>
          <Text style={styles.subtitle}>Log in with your new password.</Text>
          <View style={{ width: '100%', marginTop: spacing.lg }}>
            <CivisButton title="Go to log in" onPress={() => router.replace('/login')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Choose a new password</Text>
          <Text style={styles.subtitle}>
            Your code is verified. Set the password you want to log in with.
          </Text>

          <View style={{ marginTop: spacing.lg }}>
            <CivisTextField
              label="New password"
              placeholder="Aimenkhan@08"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              error={passwordError}
              rightAccessory={
                <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button">
                  <Text style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            />
            <PasswordStrength password={password} />

            <CivisTextField
              label="Confirm new password"
              placeholder="Repeat the new password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={confirm}
              onChangeText={setConfirm}
              error={confirmError}
            />
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          <CivisButton title="Reset password" onPress={handleReset} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.text, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22, textAlign: 'center' },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  check: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  checkText: { color: colors.onPrimary, fontSize: 48, fontWeight: '700' },
});
