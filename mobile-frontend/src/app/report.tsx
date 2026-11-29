import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CivisButton } from '../components/civis-button';
import { setDraft } from '../services/draftStore';
import { colors, radius, spacing, typography } from '../theme/civis';

// Stops waiting for GPS after `ms` so the camera screen never hangs.
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

export default function ReportCameraScreen() {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!permission) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permText}>
          CIVIS needs your camera to photograph the hazard. Photos must be taken live, not chosen from
          the gallery.
        </Text>
        <View style={{ width: '100%', marginTop: spacing.lg }}>
          <CivisButton title="Allow camera" onPress={requestPermission} />
          <View style={{ height: spacing.sm }} />
          <CivisButton title="Go back" variant="outline" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const handleCapture = async () => {
    if (busy || !cameraRef.current) return;
    setError('');
    setBusy(true);
    try {
      const loc = await Location.requestForegroundPermissionsAsync();
      if (loc.status !== 'granted') {
        setError('Location permission is required so the report has a position. Enable it in Settings.');
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setError('Location services are off. Turn on GPS in your phone settings and try again.');
        return;
      }

      // Timestamp is taken at the moment of capture
      const capturedAt = new Date().toISOString();
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) throw new Error('Could not capture the photo.');

      let coords;
      try {
        const pos = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
          12000
        );
        coords = pos.coords;
      } catch {
        // GPS was slow: fall back to the last known position
        const last = await Location.getLastKnownPositionAsync();
        if (!last) {
          setError('Could not get your location. Move to an open area and try again.');
          return;
        }
        coords = last.coords;
      }

      setDraft({
        photoUri: photo.uri,
        latitude: coords.latitude,
        longitude: coords.longitude,
        capturedAt,
      });
      router.push('/detection');
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />

      <View pointerEvents="none" style={styles.reticleWrap}>
        <View style={styles.reticle} />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn} accessibilityLabel="Close camera">
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        <View style={styles.tip}>
          <Text style={styles.tipText}>Point at the hazard and keep it in the centre</Text>
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable
          onPress={handleCapture}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          style={styles.shutterOuter}
        >
          {busy ? <ActivityIndicator color={colors.primary} /> : <View style={styles.shutterInner} />}
        </Pressable>
        <Text style={styles.hint}>Location and time are captured automatically</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  permTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  permText: { ...typography.body, color: colors.textMuted, textAlign: 'center', lineHeight: 22 },
  reticleWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticle: {
    width: '72%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    borderStyle: 'dashed',
  },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.md },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: '#fff', fontSize: 18 },
  tip: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  tipText: { color: '#fff', ...typography.caption },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  shutterOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff' },
  hint: { color: '#fff', ...typography.caption, marginTop: spacing.sm },
  error: {
    color: '#fff',
    backgroundColor: colors.danger,
    ...typography.caption,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    textAlign: 'center',
    overflow: 'hidden',
  },
});