import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { loadSession } from '../services/sessionStore';
import { radius, spacing } from '../theme/civis';
import { useThemeMode, useThemeColors, type Palette } from '../theme/theme';

const LOGO = require('../../assets/images/logo-mark.png');

// The emblem's own colours, used for the ring so the mark keeps its brand look in both themes.
const RING = ['#0F2E3D', '#1F6F72', '#2E7A63', '#5C97A6'];

export default function WelcomeScreen() {
  const [checking, setChecking] = useState(true);
  const { isDark } = useThemeMode();
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  useEffect(() => {
    loadSession().then((user) => {
      if (user) router.replace('/home');
      else setChecking(false);
    });
  }, []);

  if (checking) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.blob, styles.blobMist]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobSky]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobSea]} pointerEvents="none" />

      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Header: name, account */}
          <View style={styles.header}>
            <View style={styles.headerSpacer} />


            <Pressable
              onPress={() => router.push('/login')}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Ionicons name="person" size={20} color={colors.onPrimary} />
            </Pressable>
          </View>

          {/* Hero emblem: fixed in place, no motion */}
          <View style={styles.hero}>
            <LinearGradient
              colors={RING as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ring}
            >
              <View style={styles.ringInner}>
                <Image source={LOGO} style={styles.heroLogo} resizeMode="contain" />
              </View>
            </LinearGradient>
          </View>

          {/* Name + tagline */}
          <View style={styles.nameBlock}>
            <Text style={styles.wordmark}>CIVIS</Text>
            <Text style={styles.title}>Citizen Reporter</Text>
            <Text style={styles.tagline}>Report it. Track it. Watch it get fixed.</Text>
          </View>

          {/* Actions */}
          <View style={styles.ctaBlock}>
            <Pressable
              onPress={() => router.push('/signup')}
              accessibilityRole="button"
              accessibilityLabel="Get started"
              style={({ pressed }) => [styles.ctaWrap, pressed && styles.pressed]}
            >
              <LinearGradient
                colors={[colors.buttonFrom, colors.buttonTo]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.cta}
              >
                <Text style={styles.ctaText}>GET STARTED</Text>
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={() => router.push('/login')}
              accessibilityRole="link"
              style={styles.signinLink}
            >
              <Text style={styles.signinText}>I already have an account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (colors: Palette, isDark: boolean) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: {
      flexGrow: 1,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      justifyContent: 'space-between',
    },

    // Soft washes of the emblem's own colours behind the card
    blob: { position: 'absolute', borderRadius: 999 },
    blobMist: {
      width: 260,
      height: 260,
      top: -90,
      right: -90,
      backgroundColor: isDark ? '#122A30' : '#DCEBEA',
      opacity: 0.9,
    },
    blobSky: {
      width: 220,
      height: 220,
      top: 220,
      left: -90,
      backgroundColor: isDark ? '#122630' : '#CFE0E2',
      opacity: 0.85,
    },
    blobSea: {
      width: 260,
      height: 260,
      bottom: -110,
      right: -70,
      backgroundColor: isDark ? '#132B26' : '#D8E6DC',
      opacity: 0.8,
    },

    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    headerSpacer: { width: 48, height: 48 },
    brandName: { fontSize: 15, fontWeight: '800', letterSpacing: 5, color: colors.text },
    headerAction: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    hero: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.lg, minHeight: 320 },
    ring: { padding: 10, borderRadius: 999 },
    ringInner: {
      width: 232,
      height: 232,
      borderRadius: 999,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 4,
      borderColor: '#FFFFFF',
    },
    heroLogo: { width: 200, height: 200 },

    nameBlock: { alignItems: 'center' },
    wordmark: { fontSize: 40, fontWeight: '800', letterSpacing: 8, color: colors.primary, marginBottom: 4 },
    title: { fontSize: 31, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    tagline: { fontSize: 14, fontWeight: '600', color: colors.textMuted, marginTop: 6 },

    ctaBlock: { marginTop: spacing.lg },
    ctaWrap: { borderRadius: radius.pill, overflow: 'hidden' },
    cta: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 19,
      borderRadius: radius.pill,
    },
    ctaText: { color: colors.onPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 2.6 },
    pressed: { opacity: 0.85 },

    signinLink: { alignItems: 'center', paddingVertical: spacing.md },
    signinText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMuted,
      textDecorationLine: 'underline',
    },
  });
