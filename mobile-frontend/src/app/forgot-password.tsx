import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisTextField } from '../components/civis-text-field';
import { forgotPassword } from '../services/authService';
import { colors, spacing, typography } from '../theme/civis';
import { isValidEmail } from '../utils/validation';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    setEmailError('');
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      setEmailError('Enter a valid email, like name@gmail.com.');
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          <Text style={styles.title}>Forgot password?</Text>
          <Text style={styles.subtitle}>
            Enter the email you signed up with. We will send a 6-digit code to that address.
          </Text>

          <View style={{ marginTop: spacing.lg }}>
            <CivisTextField
              label="Email"
              placeholder="name@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  content: { flex: 1, paddingHorizontal: spacing.lg, justifyContent: 'center', paddingBottom: 80 },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  linkRow: { alignItems: 'center', marginTop: spacing.lg },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
});
