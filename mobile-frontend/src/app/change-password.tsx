import { useMemo, useCallback, useEffect, useState  } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { requestPasswordChangeOtp, verifyPasswordChangeOtp } from '../services/authService';
import { loadSession } from '../services/sessionStore';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

export default function ChangePasswordScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [email, setEmail] = useState('');
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [notice, setNotice] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSession().then((user) => setEmail(user?.email ?? ''));
  }, []);

  // The code is sent as soon as the screen opens, so there is nothing to type first.
  const sendCode = useCallback(async () => {
    setError('');
    setInfo('');
    try {
      setSending(true);
      const result = await requestPasswordChangeOtp();
      setDevOtp(result.devOtp);
      if (result.email) setEmail(result.email);
      setNotice(
        result.mailDelivered
          ? `We emailed a 6-digit code to ${result.email}.`
          : 'Email delivery is off, so the code is shown below instead.'
      );
    } catch (e: any) {
      setError(e.message ?? 'Could not send the code.');
    } finally {
      setSending(false);
    }
  }, []);

  useEffect(() => {
    sendCode();
  }, [sendCode]);

  const verify = async () => {
    setError('');
    setInfo('');
    if (code.length !== 6) return setError('Enter the 6-digit code from your email.');

    try {
      setLoading(true);
      const result = await verifyPasswordChangeOtp(code);
      setInfo(result.message);
      router.replace({ pathname: '/change-password-new', params: { otp: code } });
    } catch (e: any) {
      setError(e.message ?? 'Could not verify the code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>
          {notice ||
            (email
              ? `We are sending a 6-digit code to ${email}.`
              : 'We are sending a 6-digit code to your email.')}
        </Text>
        <Text style={styles.subtitle}>
          Enter the code first. The new-password screen opens once it is verified.
        </Text>

        {!!devOtp && (
          <View style={styles.devCard}>
            <Text style={styles.devLabel}>YOUR CODE</Text>
            <Text style={styles.devCode}>{devOtp}</Text>
            <Text style={styles.devHint}>
              Shown here because email delivery is off. Add BREVO_API_KEY in backend/.env to get it
              in your inbox instead.
            </Text>
          </View>
        )}

        <TextInput
          accessibilityLabel="Verification code"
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

        <CivisButton title="Verify code" onPress={verify} loading={loading} disabled={sending} />

        <Pressable onPress={sendCode} style={styles.resend} accessibilityRole="button">
          <Text style={styles.link}>{sending ? 'Sending code…' : 'Send a new code'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  codeInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    textAlign: 'center',
    fontSize: 32,
    letterSpacing: 12,
    paddingVertical: 16,
    marginVertical: spacing.lg,
    color: colors.text,
  },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  info: { ...typography.caption, color: colors.success, marginBottom: spacing.md },
  resend: { alignItems: 'center', marginTop: spacing.md },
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
