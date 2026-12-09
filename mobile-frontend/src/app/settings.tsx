import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { User } from '../types/auth';
import { clearSession, loadSession } from '../services/sessionStore';
import { radius, shadow, spacing, typography } from '../theme/civis';
import { useThemeMode, type Palette, type ThemeMode } from '../theme/theme';

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Follow phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Row({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useThemeMode();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}
    >
      <Text style={[styles.rowLabel, danger && { color: colors.danger }]}>{label}</Text>
      <Text style={styles.chev}>›</Text>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const [user, setUser] = useState<User | null>(null);
  const { colors, mode, setMode } = useThemeMode();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Reload on focus so a changed email shows here as soon as you come back.
  useFocusEffect(
    useCallback(() => {
      loadSession().then(setUser);
    }, [])
  );

  const signOut = async () => {
    await clearSession();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader title="Settings" />

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl }}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.fullName ?? 'C').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.fullName ?? 'CIVIS user'}</Text>
            <Text style={styles.email}>{user?.email ?? ''}</Text>
            {!!user?.phone && <Text style={styles.email}>{user.phone}</Text>}
          </View>
        </View>

        <Text style={styles.section}>Account</Text>
        <View style={styles.card}>
          <Row label="Change email" onPress={() => router.push('/change-email')} />
          <View style={styles.divider} />
          <Row label="Change password" onPress={() => router.push('/change-password')} />
          <View style={styles.divider} />
          <Row label="My reports" onPress={() => router.push('/my-reports')} />
          <View style={styles.divider} />
          <Row label="Edit profile" onPress={() => router.push('/profile')} />
        </View>

        <Text style={styles.section}>Appearance</Text>
        <View style={styles.card}>
          {MODES.map((option, i) => {
            const active = mode === option.value;
            return (
              <View key={option.value}>
                {i > 0 && <View style={styles.divider} />}
                <Pressable
                  onPress={() => setMode(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}
                >
                  <Text style={[styles.rowLabel, active && { color: colors.primary, fontWeight: '700' }]}>
                    {option.label}
                  </Text>
                  {active && <Text style={styles.tick}>✓</Text>}
                </Pressable>
              </View>
            );
          })}
        </View>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>CIVIS</Text>
            <Text style={styles.rowValue}>Civic Infrastructure Vision</Text>
          </View>
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <CivisButton title="Sign out" variant="outline" onPress={signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      ...shadow,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: colors.onPrimary, fontSize: 24, fontWeight: '700' },
    name: { ...typography.body, color: colors.text, fontWeight: '700' },
    email: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
    section: {
      ...typography.caption,
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: 16,
    },
    rowLabel: { ...typography.body, color: colors.text },
    rowValue: { ...typography.caption, color: colors.textMuted },
    divider: { height: 1, backgroundColor: colors.border, marginLeft: spacing.md },
    chev: { fontSize: 24, color: colors.textMuted },
    tick: { fontSize: 16, fontWeight: '700', color: colors.primary },
  });
