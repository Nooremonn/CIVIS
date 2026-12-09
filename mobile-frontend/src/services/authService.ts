import { BACKEND_URL, USE_MOCKS } from '../config';
import { SignupInput, User } from '../types/auth';
import { loadSession, saveSession } from './sessionStore';

export const MOCK_OTP = '123456';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const unreachable = () =>
  `Cannot reach the server at ${BACKEND_URL}. Check the backend is running and your phone is on the same Wi-Fi.`;

// React Native reports aborted/timeout requests as "Fetch has been cancelled",
// which is impossible to act on without naming the server, so all failures do.
function explain(e: any): Error {
  const message = String(e?.message ?? '');
  if (e?.name === 'AbortError' || /cancel|abort/i.test(message)) return new Error(unreachable());
  if (e instanceof TypeError || /network request failed/i.test(message)) return new Error(unreachable());
  return e instanceof Error ? e : new Error(message || 'Something went wrong.');
}

async function request<T>(path: string, body?: object, token?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body ?? {}),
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
    throw explain(e);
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

type MailResult = { message: string; email: string; mailDelivered: boolean; devOtp?: string };

export async function login(email: string, password: string): Promise<User> {
  if (!USE_MOCKS) {
    const data = await request<{ token: string; user: BackendUser }>('/auth/login', { email, password });
    return toUser(data.user, data.token);
  }
  await wait(800);
  if (password.length < 6) throw new Error('Invalid email or password');
  return { id: 'mock-user-1', fullName: 'Demo Citizen', email };
}

export async function signup(
  input: SignupInput
): Promise<{ email: string; message?: string; mailDelivered?: boolean; devOtp?: string }> {
  if (!USE_MOCKS) {
    const data = await request<MailResult>('/auth/register', {
      name: input.fullName,
      email: input.email,
      phone: input.phone,
      password: input.password,
    });
    return {
      email: data.email,
      message: data.message,
      mailDelivered: data.mailDelivered,
      devOtp: data.devOtp,
    };
  }
  await wait(800);
  return { email: input.email, mailDelivered: false };
}

export async function verifyOtp(email: string, code: string): Promise<User> {
  if (!USE_MOCKS) {
    const data = await request<{ token: string; user: BackendUser }>('/auth/verify-otp', {
      email,
      otp: code,
    });
    return toUser(data.user, data.token);
  }
  await wait(700);
  if (code !== MOCK_OTP) throw new Error('Incorrect OTP');
  return { id: 'mock-user-1', fullName: 'Demo Citizen', email };
}

export async function resendOtp(
  email: string
): Promise<{ message?: string; mailDelivered?: boolean; devOtp?: string }> {
  if (!USE_MOCKS) {
    return request<{ message: string; mailDelivered: boolean; devOtp?: string }>('/auth/resend-otp', {
      email,
    });
  }
  await wait(500);
  return { mailDelivered: false };
}

// ---------- password reset / change ----------
export async function forgotPassword(email: string): Promise<MailResult> {
  if (!USE_MOCKS) {
    return request<MailResult>('/auth/forgot-password', { email });
  }
  await wait(700);
  return { message: `Reset code sent to ${email}`, email, mailDelivered: false };
}

// Checks the emailed reset code before the new-password screen is shown.
export async function verifyResetOtp(
  email: string,
  otp: string
): Promise<{ message: string; email: string }> {
  if (!USE_MOCKS) {
    return request<{ message: string; email: string }>('/auth/verify-reset-otp', { email, otp });
  }
  await wait(600);
  if (otp !== MOCK_OTP) throw new Error('Incorrect code');
  return { message: 'Code verified.', email };
}

export async function resetPassword(
  email: string,
  otp: string,
  password: string
): Promise<{ message: string }> {
  if (!USE_MOCKS) {
    return request<{ message: string }>('/auth/reset-password', { email, otp, password });
  }
  await wait(700);
  if (otp !== MOCK_OTP) throw new Error('Incorrect code');
  return { message: 'Password updated. You can log in now.' };
}

// Step 1: a 6-digit code goes to the signed-in address.
export async function requestPasswordChangeOtp(): Promise<MailResult> {
  if (!USE_MOCKS) {
    const session = await loadSession();
    if (!session?.token) throw new Error('Your session expired. Please sign in again.');
    return request<MailResult>('/auth/change-password/request', {}, session.token);
  }
  await wait(600);
  const session = await loadSession();
  return {
    message: `Code sent to ${session?.email ?? 'your email'}`,
    email: session?.email ?? '',
    mailDelivered: false,
    devOtp: MOCK_OTP,
  };
}

// Step 2: the code is checked before the app shows the new-password screen.
export async function verifyPasswordChangeOtp(otp: string): Promise<{ message: string; email: string }> {
  if (!USE_MOCKS) {
    const session = await loadSession();
    if (!session?.token) throw new Error('Your session expired. Please sign in again.');
    return request<{ message: string; email: string }>(
      '/auth/change-password/verify',
      { otp },
      session.token
    );
  }
  await wait(600);
  if (otp !== MOCK_OTP) throw new Error('Incorrect code');
  return { message: 'Code verified.', email: (await loadSession())?.email ?? '' };
}

// Step 3: the verified code plus the new password.
export async function changePassword(
  otp: string,
  newPassword: string
): Promise<{ message: string }> {
  if (!USE_MOCKS) {
    const session = await loadSession();
    if (!session?.token) throw new Error('Your session expired. Please sign in again.');
    return request<{ message: string }>(
      '/auth/change-password',
      { otp, newPassword },
      session.token
    );
  }
  await wait(600);
  if (otp !== MOCK_OTP) throw new Error('Incorrect code');
  return { message: 'Password changed.' };
}

// ---------- account email change ----------
// The code goes to the NEW address; confirming it switches the account and keeps the session.
export async function requestEmailChange(email: string): Promise<MailResult> {
  if (!USE_MOCKS) {
    const session = await loadSession();
    if (!session?.token) throw new Error('Your session expired. Please sign in again.');
    return request<MailResult>('/auth/change-email', { email }, session.token);
  }
  await wait(600);
  return { message: `Code sent to ${email}`, email, mailDelivered: false, devOtp: MOCK_OTP };
}

export async function verifyEmailChange(otp: string): Promise<User> {
  if (!USE_MOCKS) {
    const session = await loadSession();
    if (!session?.token) throw new Error('Your session expired. Please sign in again.');
    const data = await request<{ token: string; user: BackendUser }>(
      '/auth/change-email/verify',
      { otp },
      session.token
    );
    const user = toUser(data.user, data.token);
    await saveSession(user); // stays signed in, now under the new address
    return user;
  }
  await wait(600);
  if (otp !== MOCK_OTP) throw new Error('Incorrect code');
  const session = await loadSession();
  return { id: session?.id ?? 'mock-user-1', fullName: session?.fullName ?? 'Demo Citizen', email: 'new@civis.dev' };
}
