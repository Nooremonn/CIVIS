import { useMemo, useState  } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { CivisTextField } from '../components/civis-text-field';
import { PasswordStrength } from '../components/password-strength';
import { changePassword } from '../services/authService';
import { spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { passwordStrength } from '../utils/validation';

export default function ChangePasswordNewScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { otp } = useLocalSearchParams<{ otp: string }>();
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [nextError, setNextError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setNextError('');
    setConfirmError('');
    setError('');

    let invalid = false;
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
      await changePassword(otp ?? '', next);
      setDone(true);
    } catch (e: any) {
      setError(e.message ?? 'Could not change the password.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <View style={styles.check}>
            <Text style={styles.checkText}>✓</Text>
          </View>
          <Text style={styles.title}>Password changed</Text>
          <Text style={styles.subtitle}>
            Use your new password the next time you log in. You stay signed in for now.
          </Text>
          <View style={{ alignSelf: 'stretch', marginTop: spacing.lg }}>
            <CivisButton title="Back to settings" onPress={() => router.replace('/settings')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <CivisHeader />

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.subtitle}>
            Your code is verified. Choose the password you want to use from now on.
          </Text>

          <View style={{ marginTop: spacing.md }}>
            <CivisTextField
              label="New password"
              placeholder="Aimenkhan@08"
              secureTextEntry={!show}
              autoCapitalize="none"
              autoCorrect={false}
              value={next}
              onChangeText={setNext}
              error={nextError}
              rightAccessory={
                <Pressable onPress={() => setShow((v) => !v)} accessibilityRole="button">
                  <Text style={styles.showText}>{show ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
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
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}

          <CivisButton title="Update password" onPress={submit} loading={loading} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  showText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  check: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  checkText: { color: colors.onPrimary, fontSize: 48, fontWeight: '700' },
});
