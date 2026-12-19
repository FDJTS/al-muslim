import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  NotificationBackend,
  NotificationOptions,
  NotificationPermissionState,
  NotificationStatus,
  ScheduledNotification,
} from './types';

const ios = Capacitor.getPlatform() === 'ios';
const DEFAULT_CHANNEL = 'prayer-times';

interface Channel {
  id: string;
  name: string;
  description: string;
}

/** Shared by the Android and iOS local notification bridges. */
interface NativeState {
  permission: 'granted' | 'denied' | 'prompt';
  enabled: boolean;
  exact?: boolean;
  sdk?: number;
  release?: string;
  device?: string;
  pending: number;
  next?: number;
  lastShown?: number;
  lastScheduled?: number;
  error?: string;
  channelBlocked?: boolean;
  batteryRestricted?: boolean;
}

interface PrayerNotificationsPlugin {
  status(): Promise<NativeState>;
  requestPermission(): Promise<NativeState>;
  schedule(options: {
    channel: Channel;
    items: { id: number; at: number; title: string; body: string }[];
  }): Promise<{ scheduled: number; exact?: boolean }>;
  cancel(): Promise<void>;
  test(options: { channel: Channel; title: string; body: string }): Promise<void>;
  openSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  openBatterySettings(): Promise<void>;
}

/**
 * The app's own scheduler: alarms set with the system and notifications shown
 * by the app, with no third-party code in between.
 */
const PrayerNotifications = registerPlugin<PrayerNotificationsPlugin>('PrayerNotifications');

function channelFor(options: NotificationOptions): Channel {
  return { id: DEFAULT_CHANNEL, ...options.channel };
}

/** The last failure talking to the system, kept for the status screen. */
let lastError: string | null = null;

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * What is currently scheduled with the system, so that returning to the app
 * does not cancel and recreate dozens of identical alarms every time.
 */
let scheduled: { key: string; items: string[] } | null = null;

const fingerprint = (item: ScheduledNotification) => `${item.id}@${item.at.getTime()}|${item.title}|${item.body}`;

/** True when `items` is what is already scheduled, minus any that have since been delivered. */
function alreadyScheduled(key: string, items: string[]): boolean {
  if (!scheduled || scheduled.key !== key || items.length > scheduled.items.length) return false;
  const offset = scheduled.items.length - items.length;
  return items.every((item, index) => item === scheduled!.items[offset + index]);
}

/**
 * Schedules locally. The OS controls delivery and plays the configured sound.
 */
export const nativeNotifications: NotificationBackend = {
  deliversWhenClosed: true,
  horizonDays: 12,
  limit: 60,

  async permission(): Promise<NotificationPermissionState> {
    try {
      const state = await PrayerNotifications.status();
      lastError = null;
      return state.permission;
    } catch (error) {
      lastError = describe(error);
      return 'unsupported';
    }
  },

  async requestPermission(): Promise<NotificationPermissionState> {
    try {
      const state = await PrayerNotifications.requestPermission();
      lastError = null;
      return state.permission;
    } catch (error) {
      lastError = describe(error);
      return 'unsupported';
    }
  },

  async replaceSchedule(items, options) {
    try {
      if (items.length === 0) {
        scheduled = null;
        await PrayerNotifications.cancel();
        return;
      }

      const channel = channelFor(options);
      const fingerprints = items.map(fingerprint);
      const key = JSON.stringify(channel);
      if (alreadyScheduled(key, fingerprints)) return;

      scheduled = null;
      const result = await PrayerNotifications.schedule({
        channel,
        items: items.map((item) => ({ id: item.id, at: item.at.getTime(), title: item.title, body: item.body })),
      });
      if (result.scheduled !== items.length) throw new Error('Incomplete notification schedule');
      scheduled = { key, items: fingerprints };
      lastError = null;
    } catch (error) {
      lastError = describe(error);
      throw error;
    }
  },

  async sendTest(item, options) {
    await PrayerNotifications.test({ channel: channelFor(options), title: item.title, body: item.body });
  },

  async status(): Promise<NotificationStatus> {
    try {
      const state = await PrayerNotifications.status();
      return {
        platform: ios ? 'ios' : 'android',
        permission: state.permission,
        pending: state.pending,
        next: state.next ? new Date(state.next) : null,
        lastShown: state.lastShown ? new Date(state.lastShown) : null,
        lastScheduled: state.lastScheduled ? new Date(state.lastScheduled) : undefined,
        exactTiming: state.exact,
        channelBlocked: state.channelBlocked,
        batteryRestricted: state.batteryRestricted,
        device: ios ? undefined : `${state.device} · Android ${state.release} (API ${state.sdk})`,
        error: state.error ?? lastError ?? undefined,
      };
    } catch (error) {
      return {
        platform: ios ? 'ios' : 'android',
        permission: 'unsupported',
        pending: 0,
        next: null,
        lastShown: null,
        error: describe(error),
      };
    }
  },

  openExactAlarmSettings: ios
    ? undefined
    : async () => {
        await PrayerNotifications.openExactAlarmSettings().catch(() => undefined);
      },

  async openSettings() {
    try {
      await PrayerNotifications.openSettings();
      return true;
    } catch {
      return false;
    }
  },

  openBatterySettings: ios
    ? undefined
    : async () => {
        await PrayerNotifications.openBatterySettings().catch(() => undefined);
      },
};
