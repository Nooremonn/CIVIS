import { useMemo, useState  } from 'react';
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
import { CivisHeader } from '../components/civis-header';
import { forgotPassword, verifyResetOtp } from '../services/authService';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

export default function ResetPasswordScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { email, notice, devOtp } = useLocalSearchParams<{
    email: string;
    notice?: string;
    devOtp?: string;
  }>();
  const [code, setCode] = useState('');
  const [hint, setHint] = useState(notice ?? '');
  const [dev, setDev] = useState<string | undefined>(devOtp);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const verify = async () => {
    setError('');
    setInfo('');
    if (code.length !== 6) return setError('Enter the 6-digit code from your email.');

    try {
      setLoading(true);
      const result = await verifyResetOtp(email ?? '', code);
      setInfo(result.message);
      // The code is checked here; the next screen only asks for the new password.
      router.replace({ pathname: '/reset-password-new', params: { email: email ?? '', otp: code } });
    } catch (e: any) {
      setError(e.message ?? 'Could not verify the code.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError('');
    setInfo('');
    try {
      setSending(true);
      const result = await forgotPassword(email ?? '');
      setDev(result.devOtp);
      setHint(
        result.mailDelivered
          ? `We emailed a new 6-digit code to ${result.email}.`
          : 'Email delivery is off, so the new code is shown below instead.'
      );
    } catch (e: any) {
      setError(e.message ?? 'Could not send a new code.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Verify your email</Text>
          <Text style={styles.subtitle}>
            {hint || `Enter the 6-digit code we sent to ${email ?? 'your email'}.`}
          </Text>
          <Text style={styles.subtitle}>
            Once the code is verified, the next page asks for your new password.
          </Text>

          {!!dev && (
            <View style={styles.devCard}>
              <Text style={styles.devLabel}>YOUR RESET CODE</Text>
              <Text style={styles.devCode}>{dev}</Text>
              <Text style={styles.devHint}>
                Shown here because email delivery is off. Add BREVO_API_KEY in backend/.env to receive
                it by email.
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

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!info && <Text style={styles.info}>{info}</Text>}

          <CivisButton title="Verify code" onPress={verify} loading={loading} />

          <Pressable onPress={resend} style={styles.linkRow} accessibilityRole="button">
            <Text style={styles.link}>{sending ? 'Sending code…' : 'Send a new code'}</Text>
          </Pressable>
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
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
  info: { ...typography.caption, color: colors.success, marginBottom: spacing.md, textAlign: 'center' },
  linkRow: { alignItems: 'center', marginTop: spacing.md },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
  devCard: {
    backgroundColor: colors.subtle,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    alignItems: 'center',
  },
  devLabel: { ...typography.caption, color: colors.textMuted, letterSpacing: 1 },
  devCode: { fontSize: 30, fontWeight: '700', letterSpacing: 8, color: colors.primary, marginVertical: 4 },
  devHint: { ...typography.caption, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
});
