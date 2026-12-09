import { useMemo, useCallback, useState  } from 'react';
import { CivisHeader } from '../components/civis-header';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import {
  AppNotification,
  listNotifications,
  markAllRead,
  timeAgo,
} from '../services/notificationService';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

const ICONS: Record<AppNotification['type'], string> = {
  welcome: '🎉',
  login: '🔐',
  report: '📸',
  status: '🔄',
  account: '🔒',
};

// Nothing here is hardcoded: every row is written by the server when a real event
// happens on the account (sign in, report submitted, status moved, account change).
export default function NotificationsScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const { notifications } = await listNotifications();
      setItems(notifications);
      if (notifications.some((n) => !n.read)) {
        await markAllRead().catch(() => {});
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch (e: any) {
      setError(e?.message ?? 'Could not load notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh when the screen opens and every 15s while it stays open, so new events
  // (a report finished, a status change) show up without leaving the screen.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 15000);
      return () => clearInterval(timer);
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader title="Notifications" />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>Nothing yet</Text>
              <Text style={styles.emptyBody}>
                Sign in, submit a hazard report or change your account and it will appear here straight away.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                item.reportId &&
                router.push({ pathname: '/report-details', params: { id: item.reportId } })
              }
              disabled={!item.reportId}
              style={({ pressed }) => [styles.card, pressed && item.reportId ? styles.pressed : null]}
            >
              <View style={styles.iconWrap}>
                <Text style={styles.icon}>{ICONS[item.type] ?? '🔔'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {!!item.body && <Text style={styles.cardBody}>{item.body}</Text>}
                <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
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
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.75 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 19 },
  cardTitle: { ...typography.body, fontWeight: '600', color: colors.text },
  cardBody: { ...typography.body, fontSize: 14, color: colors.textMuted, marginTop: 2, lineHeight: 20 },
  time: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  empty: { alignItems: 'center', paddingTop: spacing.xl, paddingHorizontal: spacing.lg },
  emptyIcon: { fontSize: 40, marginBottom: spacing.sm },
  emptyTitle: { ...typography.heading, color: colors.text },
  emptyBody: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
  },
});
