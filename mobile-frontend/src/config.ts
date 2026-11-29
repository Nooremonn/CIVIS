import Constants from 'expo-constants';

const stripSlash = (url: string) => url.replace(/\/+$/, '');

// Expo Go loads the bundle from your laptop, so the phone already knows the laptop's
// IP (the "host" part of hostUri). Using the same host for the API means no hardcoded
// IPs: run the backend on port 5000 and it just works on the same Wi-Fi.
function devHost(): string {
  const constants = Constants as any;
  const hostUri: string | undefined =
    Constants.expoConfig?.hostUri ??
    constants.expoGoConfig?.debuggerHost ??
    constants.manifest2?.extra?.expoClient?.hostUri;

  const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : '';
  if (!host || host === 'localhost' || host === '127.0.0.1') return '127.0.0.1';
  return host;
}

// Override with EXPO_PUBLIC_API_URL in mobile-frontend/.env when needed
// (for example a tunnel or a deployed server).
export const BACKEND_URL = stripSlash(
  process.env.EXPO_PUBLIC_API_URL?.trim() || `http://${devHost()}:5000`
);

// true = the app runs on fake data and needs no backend at all.
export const USE_MOCKS = process.env.EXPO_PUBLIC_USE_MOCKS === 'true';
