import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisTextField } from '../components/civis-text-field';
import { PasswordStrength } from '../components/password-strength';
import { changePassword } from '../services/authService';
import { colors, spacing, typography } from '../theme/civis';
import { passwordStrength } from '../utils/validation';

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [currentError, setCurrentError] = useState('');
  const [nextError, setNextError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setCurrentError('');
    setNextError('');
    setConfirmError('');
    setError('');
    setInfo('');

    let invalid = false;
    if (current.length < 1) {
      setCurrentError('Enter your current password.');
      invalid = true;
    }
    if (!passwordStrength(next).isStrong) {
      setNextError('Your new password is not strong enough yet.');
      invalid = true;
    }
    if (next !== confirm) {
      setConfirmError('The passwords do not match.');
      invalid = true;
    }
    if (invalid) return;

    try {
      setLoading(true);
      const result = await changePassword(current, next);
      setInfo(result.message ?? 'Password changed.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (e: any) {
      setError(e.message ?? 'Could not change the password.');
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
          <Text style={styles.title}>Change password</Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <CivisTextField
            label="Current password"
            placeholder="Your current password"
            secureTextEntry={!show}
            autoCapitalize="none"
            value={current}
            onChangeText={setCurrent}
            error={currentError}
            rightAccessory={
              <Pressable onPress={() => setShow((v) => !v)} accessibilityRole="button">
                <Text style={styles.showText}>{show ? 'Hide' : 'Show'}</Text>
              </Pressable>
            }
          />
          <CivisTextField
            label="New password"
            placeholder="At least 8 characters"
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            value={next}
            onChangeText={setNext}
            error={nextError}
          />
          <PasswordStrength password={next} />
          <CivisTextField
            label="Confirm new password"
            placeholder="Repeat the new password"
            secureTextEntry={!show}
            autoCapitalize="none"
            value={confirm}
            onChangeText={setConfirm}
            error={confirmError}
          />

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!info && <Text style={styles.info}>{info}</Text>}

          <CivisButton title="Update password" onPress={submit} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  info: { ...typography.caption, color: colors.success, marginBottom: spacing.md },
});
