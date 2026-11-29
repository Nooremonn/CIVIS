import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisTextField } from '../components/civis-text-field';
import { PasswordStrength } from '../components/password-strength';
import { resetPassword } from '../services/authService';
import { colors, radius, spacing, typography } from '../theme/civis';
import { passwordStrength } from '../utils/validation';

export default function ResetPasswordScreen() {
  const { email, notice, devOtp } = useLocalSearchParams<{
    email: string;
    notice?: string;
    devOtp?: string;
  }>();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleReset = async () => {
    setCodeError('');
    setPasswordError('');
    setConfirmError('');
    setError('');

    let invalid = false;
    if (code.length !== 6) {
      setCodeError('Enter the 6-digit code from your email.');
      invalid = true;
    }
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
      await resetPassword(email ?? '', code, password);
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Choose a new password</Text>
          <Text style={styles.subtitle}>
            {notice ?? `Enter the 6-digit code we sent to ${email ?? 'your email'}.`}
          </Text>

          {!!devOtp && (
            <View style={styles.devCard}>
              <Text style={styles.devLabel}>YOUR RESET CODE</Text>
              <Text style={styles.devCode}>{devOtp}</Text>
              <Text style={styles.devHint}>
                Shown here because email delivery is off. Add EMAIL_USER and EMAIL_PASS in
                backend/.env to receive it by email.
              </Text>
            </View>
          )}

          <TextInput
            accessibilityLabel="Reset code"
            style={styles.codeInput}
            value={code}
            onChangeText={(t) => setCode(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="------"
            placeholderTextColor={colors.border}
          />
          {!!codeError && <Text style={styles.error}>{codeError}</Text>}

          <CivisTextField
            label="New password"
            placeholder="At least 8 characters"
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
            placeholder="Repeat the password"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            value={confirm}
            onChangeText={setConfirm}
            error={confirmError}
          />

          {!!error && <Text style={styles.error}>{error}</Text>}
          <CivisButton title="Reset password" onPress={handleReset} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  codeInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    textAlign: 'center',
    fontSize: 30,
    letterSpacing: 10,
    paddingVertical: 16,
    marginVertical: spacing.md,
    color: colors.text,
  },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  check: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  checkText: { color: '#fff', fontSize: 48, fontWeight: '700' },
  devCard: {
    backgroundColor: '#F0F4F8',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    alignItems: 'center',
  },
  devLabel: { ...typography.caption, color: colors.textMuted, letterSpacing: 1 },
  devCode: { fontSize: 30, fontWeight: '700', letterSpacing: 8, color: colors.primary, marginVertical: 4 },
  devHint: { ...typography.caption, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
});
