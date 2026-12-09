import { useMemo, useState  } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { CivisTextField } from '../components/civis-text-field';
import { forgotPassword } from '../services/authService';
import { spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { EMAIL_ERROR, isValidEmail } from '../utils/validation';

export default function ForgotPasswordScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    setEmailError('');
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      setEmailError(EMAIL_ERROR);
      return;
    }

    try {
      setLoading(true);
      const result = await forgotPassword(cleanEmail);
      router.push({
        pathname: '/reset-password',
        params: {
          email: cleanEmail,
          notice: result.mailDelivered
            ? `We emailed a reset code to ${cleanEmail}.`
            : 'Email delivery is not set up yet, so your code is shown below.',
          ...(result.devOtp ? { devOtp: result.devOtp } : {}),
        },
      });
    } catch (e: any) {
      setError(e.message ?? 'Could not send the reset code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.content}>
          <Text style={styles.title}>Forgot password?</Text>
          <Text style={styles.subtitle}>
            Enter the email you signed up with. We will send a 6-digit code to that address.
          </Text>

          <View style={{ marginTop: spacing.lg }}>
            <CivisTextField
              label="Email"
              placeholder="alikhan08@gmial.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={(t) => setEmail(t.replace(/\s/g, ''))}
              onBlur={() => setEmailError(email && !isValidEmail(email) ? EMAIL_ERROR : '')}
              error={emailError}
            />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <CivisButton title="Send reset code" onPress={handleSend} loading={loading} />
          </View>

          <Pressable onPress={() => router.replace('/login')} style={styles.linkRow} accessibilityRole="link">
            <Text style={styles.link}>Back to log in</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'center', paddingBottom: 80 },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  linkRow: { alignItems: 'center', marginTop: spacing.lg },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
});
