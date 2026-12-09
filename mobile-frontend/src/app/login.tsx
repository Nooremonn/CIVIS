import { useMemo, useState  } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { CivisTextField } from '../components/civis-text-field';
import { login } from '../services/authService';
import { saveSession } from '../services/sessionStore';
import { spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { EMAIL_ERROR, isValidEmail } from '../utils/validation';

export default function LoginScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setEmailError('');
    setPasswordError('');
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    let invalid = false;
    if (!isValidEmail(cleanEmail)) {
      setEmailError(EMAIL_ERROR);
      invalid = true;
    }
    if (password.length < 1) {
      setPasswordError('Enter your password.');
      invalid = true;
    }
    if (invalid) return;

    try {
      setLoading(true);
      const user = await login(cleanEmail, password);
      await saveSession(user);
      router.replace('/home');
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
          <CivisHeader showBack={false} style={{ paddingHorizontal: 0, marginBottom: spacing.md }} />
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Log in to report and track civic hazards.</Text>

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
            <CivisTextField
              label="Password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={password}
              onChangeText={setPassword}
              error={passwordError}
              rightAccessory={
                <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button">
                  <Text style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            />

            <Pressable
              onPress={() => router.push('/forgot-password')}
              style={styles.forgot}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Forgot password?</Text>
            </Pressable>

            {!!error && <Text style={styles.error}>{error}</Text>}
            <CivisButton title="Log In" onPress={handleLogin} loading={loading} />
          </View>

          <Pressable onPress={() => router.push('/signup')} style={styles.linkRow} accessibilityRole="link">
            <Text style={styles.linkMuted}>New to CIVIS? </Text>
            <Text style={styles.link}>Create an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.sm, marginBottom: spacing.md },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  linkMuted: { ...typography.body, color: colors.textMuted },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
});
