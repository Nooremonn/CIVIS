import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisTextField } from '../components/civis-text-field';
import { PasswordStrength } from '../components/password-strength';
import { signup } from '../services/authService';
import { colors, spacing, typography } from '../theme/civis';
import { isValidEmail, passwordStrength } from '../utils/validation';

export default function SignupScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    let invalid = false;

    if (fullName.trim().length < 3) {
      setNameError('Enter your full name.');
      invalid = true;
    }
    if (!isValidEmail(cleanEmail)) {
      setEmailError('Enter a valid email, like name@gmail.com.');
      invalid = true;
    }
    if (!passwordStrength(password).isStrong) {
      setPasswordError('Your password is not strong enough yet.');
      invalid = true;
    }
    if (invalid) return;

    try {
      setLoading(true);
      const result = await signup({
        fullName: fullName.trim(),
        email: cleanEmail,
        phone: phone.trim() || undefined,
        password,
      });
      router.push({
        pathname: '/otp',
        params: {
          email: cleanEmail,
          notice: result.mailDelivered
            ? `We emailed a 6-digit code to ${cleanEmail}.`
            : 'Email delivery is not set up yet, so your code is shown below.',
          ...(result.devOtp ? { devOtp: result.devOtp } : {}),
        },
      });
    } catch (e: any) {
      setError(e.message ?? 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Join your neighbours in making the city safer.</Text>

          <View style={{ marginTop: spacing.lg }}>
            <CivisTextField
              label="Full name"
              placeholder="e.g. Ali Khan"
              autoCapitalize="words"
              value={fullName}
              onChangeText={setFullName}
              error={nameError}
            />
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
            <CivisTextField
              label="Phone number (optional)"
              placeholder="03XX XXXXXXX"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              maxLength={13}
            />
            <CivisTextField
              label="Password"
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

            {!!error && <Text style={styles.error}>{error}</Text>}
            <CivisButton title="Sign Up" onPress={handleSignup} loading={loading} />
          </View>

          <Pressable onPress={() => router.back()} style={styles.linkRow} accessibilityRole="link">
            <Text style={styles.linkMuted}>Already have an account? </Text>
            <Text style={styles.link}>Log in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  linkMuted: { ...typography.body, color: colors.textMuted },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
});
