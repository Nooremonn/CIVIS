import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisTextField } from '../components/civis-text-field';
import { signup } from '../services/authService';
import { colors, spacing, typography } from '../theme/civis';

export default function SignupScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (fullName.trim().length < 3) return setError('Please enter your full name.');
    if (!cleanEmail.includes('@')) return setError('Please enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    try {
      setLoading(true);
      await signup({
        fullName: fullName.trim(),
        email: cleanEmail,
        phone: phone.trim() || undefined,
        password,
      });
      router.push({ pathname: '/otp', params: { email: cleanEmail } });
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
            <CivisTextField label="Full name" placeholder="e.g. Ali Khan" value={fullName} onChangeText={setFullName} />
            <CivisTextField
              label="Email"
              placeholder="name@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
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
              placeholder="At least 6 characters"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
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
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  linkMuted: { ...typography.body, color: colors.textMuted },
  link: { ...typography.body, color: colors.primary, fontWeight: '600' },
});