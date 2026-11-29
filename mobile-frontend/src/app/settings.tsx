import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { User } from '../types/auth';
import { clearSession, loadSession } from '../services/sessionStore';
import { colors, radius, shadow, spacing, typography } from '../theme/civis';

function Row({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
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
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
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
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '700' },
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
});
