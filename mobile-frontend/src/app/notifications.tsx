import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, radius, spacing, typography } from '../theme/civis';

// STATIC MOCK DATA: replace with a real notifications API later.
const NOTIFICATIONS = [
  { id: '1', title: 'Report in progress', body: 'Your pothole report is now being handled by the Municipal Roads Department.', time: '1 day ago' },
  { id: '2', title: 'Report resolved', body: 'The broken streetlight you reported has been fixed. Thank you!', time: '4 days ago' },
  { id: '3', title: 'Welcome to CIVIS', body: 'Report hazards in seconds and track them until they are resolved.', time: '1 week ago' },
];

export default function NotificationsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Go back" style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Notifications</Text>
      </View>

      <FlatList
        data={NOTIFICATIONS}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
        ListHeaderComponent={
          <Pressable onPress={() => router.push('/proximity-alert')} style={styles.demoBtn}>
            <Text style={styles.demoText}>Preview proximity alert (demo)</Text>
          </Pressable>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
            <Text style={styles.time}>{item.time}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 32, color: colors.primary, marginTop: -4 },
  title: { ...typography.heading, color: colors.text, marginLeft: spacing.xs },
  demoBtn: { borderWidth: 1.5, borderColor: colors.primary, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', marginBottom: spacing.md },
  demoText: { ...typography.button, color: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  cardTitle: { ...typography.body, fontWeight: '600', color: colors.text },
  cardBody: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 22 },
  time: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
});