import { Notification } from 'electron';
import type { Alarm, AlarmStatus } from './contracts.cjs';
import { validAlarm } from './security.cjs';

export class Alarms {
  private items: Alarm[] = [];
  private timer?: NodeJS.Timeout;
  private testTimer?: NodeJS.Timeout;
  private lastShown: number | null = null;
  private lastScheduled?: number;
  private error?: string;

  constructor(private readonly play: (name: string) => Promise<boolean>, private readonly showWindow: () => void) {}

  status(): AlarmStatus {
    return {
      supported: Notification.isSupported(), pending: this.items.length, next: this.items[0]?.at ?? null,
      lastShown: this.lastShown, lastScheduled: this.lastScheduled, error: this.error,
    };
  }

  replace(items: Alarm[]) {
    if (!Array.isArray(items) || items.length > 160 || !items.every(validAlarm)) throw new Error('Invalid schedule');
    this.items = items.filter(item => item.at > Date.now()).sort((a, b) => a.at - b.at);
    this.lastScheduled = Date.now();
    this.tick();
  }

  test(alarm: Alarm) {
    if (!validAlarm(alarm)) throw new Error('Invalid notification');
    clearTimeout(this.testTimer);
    this.testTimer = setTimeout(() => this.notify(alarm), 3000);
  }

  tick() {
    clearTimeout(this.timer);
    const now = Date.now();
    // A suspended machine can wake hours later. Never play stale calls on resume.
    while (this.items[0] && this.items[0].at <= now) {
      const item = this.items.shift()!;
      if (now - item.at < 60_000) this.notify(item);
    }
    const next = this.items[0];
    if (next) this.timer = setTimeout(() => this.tick(), Math.min(next.at - now, 86_400_000));
  }

  private async notify(item: Alarm) {
    try {
      const playing = item.sound === 'adhan' && await this.play(item.label);
      if (!Notification.isSupported()) throw new Error();
      const notification = new Notification({
        title: item.title, body: item.body, silent: item.sound === 'silent' || playing,
      });
      notification.once('click', this.showWindow);
      notification.once('show', () => { this.lastShown = Date.now(); this.error = undefined; });
      notification.once('failed', () => { this.error = 'OS_NOTIFICATION_FAILED'; });
      notification.show();
    } catch { this.error = 'OS_NOTIFICATION_FAILED'; }
  }
}
