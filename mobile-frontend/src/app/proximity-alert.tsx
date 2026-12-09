import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { radius, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

// STATIC MOCK CONTENT: later this will be triggered by real location + nearby reports.
export default function ProximityAlertScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <View style={styles.center}>
        <View style={styles.icon}>
          <Text style={{ fontSize: 48 }}>⚠️</Text>
        </View>
        <Text style={styles.title}>Hazard ahead</Text>
        <View style={styles.card}>
          <Text style={styles.hazard}>Open / Damaged Manhole</Text>
          <Text style={styles.muted}>About 150 m ahead on your route</Text>
          <Text style={styles.muted}>Reported 2 hours ago · Status: Pending</Text>
        </View>
        <Text style={styles.body}>Please slow down and take extra care while passing this location.</Text>
      </View>
      <CivisButton title="Dismiss" onPress={() => router.back()} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 104, height: 104, borderRadius: 52, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  title: { ...typography.title, color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.lg, width: '100%', borderWidth: 1, borderColor: colors.border, gap: 4 },
  hazard: { ...typography.heading, color: colors.danger },
  muted: { ...typography.caption, color: colors.textMuted },
  body: { ...typography.body, color: colors.text, textAlign: 'center', marginTop: spacing.lg, lineHeight: 24 },
});