import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CivisButton } from '../components/civis-button';
import { CivisHeader } from '../components/civis-header';
import { spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';

export default function SubmittedScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SafeAreaView style={styles.container}>
      <CivisHeader />
      <View style={styles.center}>
        <View style={styles.check}>
          <Text style={styles.checkText}>✓</Text>
        </View>
        <Text style={styles.title}>Report submitted</Text>
        <Text style={styles.body}>
          Thank you for helping your city. Your report is now Pending and has been routed to the relevant
          department.
        </Text>
      </View>
      <View style={styles.footer}>
        <CivisButton
          title="View my report"
          onPress={() => router.replace({ pathname: '/report-details', params: { id } })}
        />
        <View style={{ height: spacing.sm }} />
        <CivisButton title="Back to home" variant="outline" onPress={() => router.replace('/home')} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  check: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  checkText: { color: colors.onPrimary, fontSize: 52, fontWeight: '700' },
  title: { ...typography.title, color: colors.text },
  body: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm, lineHeight: 24 },
  footer: { paddingBottom: spacing.md },
});