import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { USE_MOCKS } from '../config';
import { resendOtp, verifyOtp, MOCK_OTP } from '../services/authService';
import { saveSession } from '../services/sessionStore';
import { colors, radius, spacing, typography } from '../theme/civis';

export default function OtpScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleVerify = async () => {
    setError('');
    if (code.length !== 6) return setError('Enter the 6-digit code.');
    try {
      setLoading(true);
      const user = await verifyOtp(email ?? '', code);
      await saveSession(user);
      router.replace('/home');
    } catch (e: any) {
      setError(e.message ?? 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      await resendOtp(email ?? '');
      setInfo('A new code has been sent.');
    } catch (e: any) {
      setError(e.message ?? 'Could not resend the code.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Verify your email</Text>
        <Text style={styles.subtitle}>Enter the 6-digit code sent to {email}.</Text>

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

        <CivisButton title="Verify" onPress={handleVerify} loading={loading} />

        <Pressable onPress={handleResend} style={styles.resend} accessibilityRole="button">
          <Text style={styles.link}>Resend code</Text>
        </Pressable>

        {USE_MOCKS && (
          <Text style={styles.devNote}>Development mode: no email is sent. Use code {MOCK_OTP}.</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },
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
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
  info: { ...typography.caption, color: colors.success, marginBottom: spacing.md, textAlign: 'center' },
  resend: { alignItems: 'center', marginTop: spacing.lg },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
  devNote: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});