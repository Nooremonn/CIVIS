import { BACKEND_URL } from '../config';
import { loadSession } from './sessionStore';

export type NotificationType = 'welcome' | 'login' | 'report' | 'status' | 'account';

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  reportId?: string;
  read: boolean;
  createdAt: string;
};

type BackendNotification = {
  _id: string;
  type: NotificationType;
  title: string;
  body?: string;
  reportId?: string;
  read: boolean;
  createdAt: string;
};

async function authToken(): Promise<string> {
  const session = await loadSession();
  if (!session?.token) throw new Error('Your session expired. Please sign in again.');
  return session.token;
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function toNotification(n: BackendNotification): AppNotification {
  return {
    id: n._id,
    type: n.type,
    title: n.title,
    body: n.body ?? '',
    reportId: n.reportId,
    read: !!n.read,
    createdAt: n.createdAt,
  };
}

// Everything shown in the app comes from the server: it is written when the real
// event happens (sign in, report submitted, status moved, password/email changed).
export async function listNotifications(): Promise<{
  unread: number;
  notifications: AppNotification[];
}> {
  const token = await authToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${BACKEND_URL}/notifications?limit=50`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data?.message ?? `Could not load notifications (${res.status})`);
    return {
      unread: Number(data?.unread) || 0,
      notifications: ((data?.notifications ?? []) as BackendNotification[]).map(toNotification),
    };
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

export async function unreadCount(): Promise<number> {
  const token = await authToken();
  const res = await fetch(`${BACKEND_URL}/notifications/unread-count`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await readJson(res);
  if (!res.ok) return 0;
  return Number(data?.unread) || 0;
}

export async function markAllRead(): Promise<void> {
  const token = await authToken();
  await fetch(`${BACKEND_URL}/notifications/read`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const mins = Math.floor((Date.now() - then) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
