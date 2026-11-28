import { BACKEND_URL, USE_MOCKS } from '../config';
import { SignupInput, User } from '../types/auth';

export const MOCK_OTP = '123456';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- helper: send JSON to the backend ----------
async function post<T>(path: string, body: object): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      // empty or non-JSON response
    }
    if (!res.ok) throw new Error(data?.message ?? `Request failed (${res.status})`);
    return data as T;
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The server took too long to respond.');
    if (e instanceof TypeError) {
      throw new Error('Cannot reach the server. Check it is running and you are on the same Wi-Fi.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// The backend calls it "name"; the app calls it "fullName".
type BackendUser = { id: string; name: string; email: string; phone?: string };
const toUser = (u: BackendUser, token: string): User => ({
  id: u.id,
  fullName: u.name,
  email: u.email,
  phone: u.phone,
  token,
});

// ---------- the functions the screens call ----------
export async function login(email: string, password: string): Promise<User> {
  if (!USE_MOCKS) {
    const data = await post<{ token: string; user: BackendUser }>('/auth/login', { email, password });
    return toUser(data.user, data.token);
  }
  await wait(800);
  if (password.length < 6) throw new Error('Invalid email or password');
  return { id: 'mock-user-1', fullName: 'Demo Citizen', email };
}

export async function signup(input: SignupInput): Promise<{ email: string }> {
  if (!USE_MOCKS) {
    const data = await post<{ email: string }>('/auth/register', {
      name: input.fullName,
      email: input.email,
      phone: input.phone,
      password: input.password,
    });
    return { email: data.email };
  }
  await wait(800);
  return { email: input.email };
}

export async function verifyOtp(email: string, code: string): Promise<User> {
  if (!USE_MOCKS) {
    const data = await post<{ token: string; user: BackendUser }>('/auth/verify-otp', { email, otp: code });
    return toUser(data.user, data.token);
  }
  await wait(700);
  if (code !== MOCK_OTP) throw new Error('Incorrect OTP');
  return { id: 'mock-user-1', fullName: 'Demo Citizen', email };
}

export async function resendOtp(email: string): Promise<void> {
  if (!USE_MOCKS) {
    await post('/auth/resend-otp', { email });
    return;
  }
  await wait(500);
}