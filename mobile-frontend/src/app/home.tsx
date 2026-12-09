import { useMemo, useCallback, useEffect, useRef, useState  } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { statusColor } from '../components/status-badge';
import { listReports } from '../services/reportService';
import { unreadCount } from '../services/notificationService';
import { loadSession } from '../services/sessionStore';
import { radius, shadow, spacing, typography } from '../theme/civis';
import { useThemeColors, type Palette } from '../theme/theme';
import { HAZARD_LABELS, Report, STATUS_LABELS } from '../types/report';

const LOGO = require('../../assets/images/logo-mark.png');

// Fallback if permission is denied: Faisalabad city centre
const DEFAULT_REGION = {
  latitude: 31.4504,
  longitude: 73.135,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export default function HomeScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [locating, setLocating] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [firstName, setFirstName] = useState('');
  const [unread, setUnread] = useState(0);

  const goToMe = useCallback(async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      setPermissionDenied(false);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      mapRef.current?.animateToRegion(
        {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        600
      );
    } catch {
      setPermissionDenied(true);
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    goToMe();
    loadSession().then((u) => setFirstName((u?.fullName ?? '').split(' ')[0]));
  }, [goToMe]);

  // Reload pins every time Home comes back into focus (e.g. after submitting a report)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      listReports()
        .then((r) => active && setReports(r))
        .catch(() => {});
      unreadCount()
        .then((n) => active && setUnread(n))
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  const open = reports.filter((r) => r.status !== 'resolved').length;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={DEFAULT_REGION}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {reports.map((r) => (
          <Marker
            key={r.id}
            coordinate={{ latitude: r.latitude, longitude: r.longitude }}
            title={HAZARD_LABELS[r.hazard]}
            description={`${STATUS_LABELS[r.status]} · tap for details`}
            pinColor={statusColor(r.status, colors)}
            onCalloutPress={() => router.push({ pathname: '/report-details', params: { id: r.id } })}
          />
        ))}
      </MapView>

      {/* Top header card */}
      <View style={[styles.header, { top: insets.top + spacing.sm }]}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.brandLogo} resizeMode="contain" />
          <Text style={styles.brandWord}>CIVIS</Text>
        </View>

        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={styles.profileBtn}
          >
            <Text style={styles.profileText}>{(firstName || 'C').charAt(0).toUpperCase()}</Text>
          </Pressable>
          <View style={{ flex: 1, marginLeft: spacing.sm }}>
            <Text style={styles.greeting}>{firstName ? `Hello, ${firstName}` : 'Hello'}</Text>
            <Text style={styles.headerSub}>
              {locating
                ? 'Finding your location…'
                : permissionDenied
                ? 'Location is off'
                : open === 0
                ? 'No open reports'
                : `${open} open ${open === 1 ? 'report' : 'reports'}`}
            </Text>
          </View>
          {locating && <ActivityIndicator color={colors.primary} />}
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={styles.settingsBtn}
          >
            <Text style={styles.settingsText}>⚙</Text>
          </Pressable>
        </View>
      </View>

      {permissionDenied && !locating && (
        <View style={[styles.banner, { top: insets.top + 128 }]}>
          <Text style={styles.bannerText}>
            Location is off, so reports cannot record where a hazard is. Enable it in your phone settings,
            then tap the location button.
          </Text>
        </View>
      )}

      {/* Locate-me button */}
      <Pressable
        onPress={goToMe}
        accessibilityRole="button"
        accessibilityLabel="Centre map on my location"
        style={[styles.locate, { bottom: insets.bottom + 178 }]}
      >
        <Text style={styles.locateText}>◎</Text>
      </Pressable>

      {/* Bottom actions */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.quickRow}>
          <Pressable style={styles.quickBtn} onPress={() => router.push('/my-reports')} accessibilityRole="button">
            <Text style={styles.quickText}>My Reports</Text>
          </Pressable>
          <Pressable style={styles.quickBtn} onPress={() => router.push('/notifications')} accessibilityRole="button">
            <Text style={styles.quickText}>Notifications</Text>
            {unread > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
              </View>
            )}
          </Pressable>
        </View>
        <Pressable
          onPress={() => router.push('/report')}
          accessibilityRole="button"
          accessibilityLabel="Report a hazard"
          style={({ pressed }) => [styles.reportButton, pressed && { backgroundColor: colors.primaryDark }]}
        >
          <Text style={styles.reportText}>Report a hazard</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    ...shadow,
    elevation: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0EE',
  },
  brandLogo: { width: 22, height: 22 },
  brandWord: { fontSize: 12, fontWeight: '800', letterSpacing: 4, color: colors.primary },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  greeting: { ...typography.heading, color: colors.primary },
  headerSub: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  profileBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: { color: colors.onPrimary, fontSize: 18, fontWeight: '700' },
  settingsBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginLeft: spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsText: { fontSize: 20, color: colors.primary },
  banner: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    backgroundColor: '#FEF3C7',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  bannerText: { ...typography.caption, color: '#92400E', lineHeight: 18 },
  locate: {
    position: 'absolute',
    right: spacing.md,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
    elevation: 4,
  },
  locateText: { fontSize: 24, color: colors.primary },
  bottom: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: 0 },
  quickRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  quickBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    ...shadow,
    elevation: 4,
  },
  quickText: { ...typography.button, fontSize: 14, color: colors.primary },
  badge: {
    position: 'absolute',
    top: 6,
    right: 10,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  reportButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 18,
    alignItems: 'center',
    ...shadow,
    shadowOpacity: 0.25,
    elevation: 6,
  },
  reportText: { ...typography.button, fontSize: 18, color: colors.onPrimary },
});