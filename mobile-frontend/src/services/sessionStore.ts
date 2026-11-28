import * as SecureStore from 'expo-secure-store';
import { User } from '../types/auth';

const KEY = 'civis_session';

export async function saveSession(user: User) {
  await SecureStore.setItemAsync(KEY, JSON.stringify(user));
}

export async function loadSession(): Promise<User | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export async function clearSession() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // ignore
  }
}