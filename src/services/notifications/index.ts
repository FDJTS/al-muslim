import type { I18n } from '@/i18n';
import { desktopNotifications } from '@/desktop/notifications';
import { isNative } from '../platform';
import { nativeNotifications } from './native';
import type { NotificationBackend, NotificationOptions } from './types';
import { webNotifications } from './web';

export type {
  NotificationBackend,
  NotificationOptions,
  NotificationPermissionState,
  NotificationStatus,
  ScheduledNotification,
} from './types';

export const notifications: NotificationBackend =
  typeof window !== 'undefined' && window.alMuslimDesktop
    ? desktopNotifications
    : isNative
      ? nativeNotifications
      : webNotifications;

const scheduleListeners = new Set<() => void>();

/** Tells the screens that show the notification status that the schedule was just rewritten. */
export function notifyScheduleChanged(): void {
  scheduleListeners.forEach((listener) => listener());
}

export function onScheduleChanged(listener: () => void): () => void {
  scheduleListeners.add(listener);
  return () => scheduleListeners.delete(listener);
}

/** The chosen sound, with the channel names the system settings show for it. */
export function notificationOptions(i18n: I18n, sound: NotificationOptions['sound']): NotificationOptions {
  return {
    sound,
    channel: {
      name: i18n.t('notification.channelName'),
      description: i18n.t('notification.channelDescription'),
    },
    adhanChannel: {
      name: i18n.t('notification.adhanChannelName'),
      description: i18n.t('notification.adhanChannelDescription'),
    },
  };
}
