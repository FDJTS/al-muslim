import type { NotificationBackend, NotificationPermissionState } from '@/services/notifications/types';

const bridge = () => window.alMuslimDesktop!;
async function permission(): Promise<NotificationPermissionState> {
  return (await bridge().alarms()).supported ? 'granted' : 'unsupported';
}

export const desktopNotifications: NotificationBackend = {
  deliversWhenClosed: false,
  horizonDays: 7,
  limit: 140,
  permission,
  requestPermission: permission,
  replaceSchedule(items, options) {
    return bridge().schedule(
      items.map((item) => ({
        id: item.id,
        title: item.title,
        label: item.label,
        body: item.body,
        at: item.at.getTime(),
        sound: item.advance && options.sound === 'adhan' ? ('default' as const) : options.sound,
      })),
    );
  },
  sendTest(item, options) {
    return bridge().test({ ...item, at: Date.now(), sound: options.sound });
  },
  async status() {
    const state = await bridge().alarms();
    return {
      platform: 'desktop',
      permission: state.supported ? 'granted' : 'unsupported',
      pending: state.pending,
      next: state.next === null ? null : new Date(state.next),
      lastShown: state.lastShown === null ? null : new Date(state.lastShown),
      lastScheduled: state.lastScheduled ? new Date(state.lastScheduled) : undefined,
      error: state.error,
    };
  },
};
