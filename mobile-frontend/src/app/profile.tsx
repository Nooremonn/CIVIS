import { useMemo, useEffect, useState  } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { clearSession, loadSession } from '../services/sessionStore';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { User } from '../types/auth';

export default function ProfileScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    loadSession().then(setUser);
  }, []);

  const handleLogout = async () => {
    await clearSession();
    router.dismissAll();
    router.replace('/');
  };

  const initial = (user?.fullName ?? 'C').charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader title="Profile" />

      <View style={styles.content}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName ?? 'Citizen'}</Text>
        <Text style={styles.phone}>{user?.email ?? ''}</Text>

        <View style={styles.card}>
          <Pressable style={styles.item} onPress={() => router.push('/my-reports')}>
            <Text style={styles.itemText}>My Reports</Text>
            <Text style={styles.chev}>›</Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.item} onPress={() => router.push('/notifications')}>
            <Text style={styles.itemText}>Notifications</Text>
            <Text style={styles.chev}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.footer}>
        <CivisButton title="Log out" variant="outline" onPress={handleLogout} />
        <Text style={styles.version}>CIVIS v1.0 (development build)</Text>
      </View>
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
  content: { flex: 1, alignItems: 'center', padding: spacing.lg },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.onPrimary, fontSize: 42, fontWeight: '700' },
  name: { ...typography.heading, color: colors.text, marginTop: spacing.md },
  phone: { ...typography.body, color: colors.textMuted, marginTop: 2 },
  card: { alignSelf: 'stretch', backgroundColor: colors.surface, borderRadius: radius.lg, marginTop: spacing.lg, borderWidth: 1, borderColor: colors.border },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md },
  itemText: { ...typography.body, color: colors.text },
  chev: { fontSize: 22, color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  footer: { padding: spacing.lg },
  version: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.md },
});