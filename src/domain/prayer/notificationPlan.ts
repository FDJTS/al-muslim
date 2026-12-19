import type { CivilDate } from '../time';
import { OBLIGATORY_PRAYER_IDS, type DayTimes, type ObligatoryPrayerId } from './types';

export interface PlannedNotification {
  /** Stable per day and prayer, so rescheduling replaces instead of duplicating. */
  id: number;
  prayer: ObligatoryPrayerId;
  advance?: boolean;
  at: Date;
  /** The civil day the prayer belongs to at the user's location (Friday's Dhuhr is Jumu'ah). */
  date: CivilDate;
}

export interface NotificationPlanInput {
  from: Date;
  days: ReadonlyArray<{ date: CivilDate; times: DayTimes }>;
  enabled: Readonly<Record<ObligatoryPrayerId, boolean>>;
  /** Platforms cap the number of pending notifications (iOS allows 64). */
  limit: number;
  leadMinutes?: number;
}

export function planNotifications({
  from,
  days,
  enabled,
  limit,
  leadMinutes = 0,
}: NotificationPlanInput): PlannedNotification[] {
  const plan: PlannedNotification[] = [];
  for (const { date, times } of days) {
    OBLIGATORY_PRAYER_IDS.forEach((prayer, index) => {
      if (!enabled[prayer]) return;
      const at = times[prayer];
      if (at <= from) return;
      const id = ((date.year % 100) * 10000 + date.month * 100 + date.day) * 10 + index;
      const advance = new Date(+at - leadMinutes * 60000);
      if (leadMinutes > 0 && advance > from) plan.push({ id: id + 5, prayer, at: advance, date, advance: true });
      plan.push({ id, prayer, at, date });
    });
  }
  return plan.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, limit);
}
