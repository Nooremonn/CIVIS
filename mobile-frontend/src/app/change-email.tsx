import { useMemo, useEffect, useState  } from 'react';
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
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { CivisTextField } from '../components/civis-text-field';
import { requestEmailChange, verifyEmailChange } from '../services/authService';
import { loadSession } from '../services/sessionStore';
import { User } from '../types/auth';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { EMAIL_ERROR, isValidEmail } from '../utils/validation';

export default function ChangeEmailScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [current, setCurrent] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code' | 'done'>('email');
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSession().then(setCurrent);
  }, []);

  const sendCode = async () => {
    setEmailError('');
    setError('');
    setInfo('');
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) {
      return setEmailError(EMAIL_ERROR);
    }
    if (value === current?.email) {
      return setEmailError('That is already your email address.');
    }

    try {
      setLoading(true);
      const result = await requestEmailChange(value);
      setDevOtp(result.devOtp);
      setStage('code');
      setInfo(
        result.mailDelivered
          ? `We emailed a 6-digit code to ${value}.`
          : 'Email delivery is off, so the code is shown below instead.'
      );
    } catch (e: any) {
      setEmailError(e.message ?? 'Could not send the code.');
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    setError('');
    if (code.length !== 6) return setError('Enter the 6-digit code.');
    try {
      setLoading(true);
      const user = await verifyEmailChange(code);
      setCurrent(user);
      setStage('done');
    } catch (e: any) {
      setError(e.message ?? 'Could not change the email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <CivisHeader />

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {stage === 'email' && (
            <>
              <Text style={styles.subtitle}>
                Current email: <Text style={styles.strong}>{current?.email ?? '—'}</Text>
              </Text>
              <Text style={styles.subtitle}>
                We will send a 6-digit code to the new address. You stay signed in after you confirm it.
              </Text>

              <View style={{ marginTop: spacing.lg }}>
                <CivisTextField
                  label="New email address"
                  placeholder="alikhan08@gmial.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(t) => setEmail(t.replace(/\s/g, ''))}
                  onBlur={() => setEmailError(email && !isValidEmail(email) ? EMAIL_ERROR : '')}
                  error={emailError}
                />
              </View>

              {!!error && <Text style={styles.error}>{error}</Text>}
              <CivisButton title="Send code" onPress={sendCode} loading={loading} />
            </>
          )}

          {stage === 'code' && (
            <>
              <Text style={styles.subtitle}>
                Enter the 6-digit code sent to <Text style={styles.strong}>{email.trim().toLowerCase()}</Text>.
              </Text>

              {!!devOtp && (
                <View style={styles.devCard}>
                  <Text style={styles.devLabel}>YOUR CODE</Text>
                  <Text style={styles.devCode}>{devOtp}</Text>
                  <Text style={styles.devHint}>
                    Shown here because email delivery is off. Add EMAIL_USER and EMAIL_PASS in backend/.env
                    to get it in your inbox instead.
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

              <CivisButton title="Confirm new email" onPress={confirm} loading={loading} />

              <Pressable onPress={sendCode} style={styles.secondary} accessibilityRole="button">
                <Text style={styles.link}>Send a new code</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setStage('email');
                  setCode('');
                  setDevOtp(undefined);
                  setError('');
                  setInfo('');
                }}
                style={styles.secondary}
                accessibilityRole="button"
              >
                <Text style={styles.mutedLink}>Use a different address</Text>
              </Pressable>
            </>
          )}

          {stage === 'done' && (
            <View style={styles.doneWrap}>
              <View style={styles.doneBadge}>
                <Text style={styles.doneTick}>✓</Text>
              </View>
              <Text style={styles.doneTitle}>Email updated</Text>
              <Text style={styles.subtitle}>
                Your account now uses <Text style={styles.strong}>{current?.email}</Text>. You are still signed in.
              </Text>
              <View style={{ marginTop: spacing.lg, alignSelf: 'stretch' }}>
                <CivisButton title="Back to settings" onPress={() => router.back()} />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  strong: { color: colors.text, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  info: { ...typography.caption, color: colors.success, marginBottom: spacing.md },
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
  secondary: { alignItems: 'center', marginTop: spacing.md },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
  mutedLink: { ...typography.caption, color: colors.textMuted, fontWeight: '600' },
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
  doneWrap: { alignItems: 'center', marginTop: spacing.xl },
  doneBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  doneTick: { color: colors.onPrimary, fontSize: 32, fontWeight: '700' },
  doneTitle: { ...typography.title, color: colors.text },
});
