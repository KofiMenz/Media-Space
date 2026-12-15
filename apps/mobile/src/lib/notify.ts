import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Booking } from './types';

const HISTORY_KEY = 'mediaspace-notifications';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('mediaspace', {
        name: 'Media Space',
        importance: AndroidImportance.DEFAULT,
      });
    }
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function notifyUser(title: string, body: string): Promise<void> {
  const item: AppNotification = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    body,
    createdAt: new Date().toISOString(),
    read: false,
  };
  try {
    const history = await getHistory();
    history.unshift(item);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
    Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null }).catch(() => {});
  } catch {
    // notifications are best-effort
  }
}

export async function getHistory(): Promise<AppNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as AppNotification[]) : [];
  } catch {
    return [];
  }
}

export async function markAllRead(): Promise<void> {
  try {
    const history = await getHistory();
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history.map((n) => ({ ...n, read: true }))));
  } catch {
    // ignore
  }
}

export function unreadCount(history: AppNotification[]): number {
  return history.filter((n) => !n.read).length;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'awaiting owner approval',
  approved: 'approved — ready for payment',
  paid: 'paid & confirmed',
  rejected: 'was declined by the owner',
  cancelled: 'was cancelled',
};

/** Fire local notifications when booking statuses change between polls. */
export function diffBookingStatuses(previous: Booking[], next: Booking[]): void {
  const prev = new Map(previous.map((b) => [b.id, b.status]));
  for (const b of next) {
    const old = prev.get(b.id);
    if (old && old !== b.status) {
      const label = STATUS_LABEL[b.status] || b.status;
      const board = b.board_company ? ` for ${b.board_company}` : '';
      notifyUser('Booking update', `Your booking${board} ${label}.`);
    }
  }
}
