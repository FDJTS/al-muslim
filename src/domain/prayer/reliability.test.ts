import { expect, it } from 'vitest';
import { calculateDayTimes } from './calculate';
import { CALCULATION_METHOD_IDS } from './methods';
import { PRAYER_IDS } from './types';
import { planNotifications } from './notificationPlan';
import { addDays, civilDateInZone } from '../time';

const input = {
  date: { year: 2026, month: 12, day: 18 },
  coordinates: { latitude: 30.05, longitude: 31.25 },
  method: 'Egyptian',
  madhab: 'shafi',
} as const;
const times = calculateDayTimes(input)!;
// Sources, coordinates and measured differences are documented in docs/prayer-validation.md.
// This checks for unreviewed shifts relative to published times. It is not a guarantee for another day or location.
const egypt = { method: 'Egyptian', zone: '+02:00' } as const;
const singapore = {
  city: 'Singapore',
  method: 'Singapore',
  latitude: 1.293,
  longitude: 103.8558,
  zone: '+08:00',
} as const;
it.each([
  {
    city: 'Cairo',
    ...egypt,
    ...input.coordinates,
    day: '2026-12-18',
    official: ['05:12', '06:45', '11:51', '14:39', '16:58', '18:21'],
  },
  {
    city: 'Cairo',
    ...egypt,
    ...input.coordinates,
    day: '2026-12-19',
    official: ['05:13', '06:46', '11:52', '14:40', '16:58', '18:21'],
  },
  {
    city: 'Alexandria',
    ...egypt,
    latitude: 31.2,
    longitude: 29.95,
    day: '2026-12-19',
    official: ['05:20', '06:54', '11:57', '14:42', '17:01', '18:25'],
  },
  {
    city: 'Aswan',
    ...egypt,
    latitude: 24.0875,
    longitude: 32.8989,
    day: '2026-12-19',
    official: ['04:58', '06:25', '11:45', '14:45', '17:05', '18:24'],
  },
  {
    city: 'Riyadh',
    method: 'UmmAlQura',
    latitude: 24.6408,
    longitude: 46.7727,
    zone: '+03:00',
    day: '2026-12-18',
    official: ['05:08', '06:31', '11:50', '14:49', '17:09', '18:39'],
  },
  { ...singapore, day: '2026-01-01', official: ['05:44', '07:08', '13:10', '16:34', '19:11', '20:25'] },
  { ...singapore, day: '2026-03-20', official: ['05:52', '07:09', '13:14', '16:14', '19:17', '20:25'] },
  { ...singapore, day: '2026-06-21', official: ['05:37', '07:01', '13:08', '16:33', '19:13', '20:28'] },
  { ...singapore, day: '2026-09-22', official: ['05:38', '06:54', '12:59', '16:00', '19:01', '20:10'] },
  { ...singapore, day: '2026-12-18', official: ['05:37', '07:01', '13:03', '16:27', '19:04', '20:19'] },
  { ...singapore, day: '2026-12-21', official: ['05:38', '07:02', '13:05', '16:29', '19:05', '20:20'] },
] as const)(
  'compares all six $city entries against the published timetable on $day',
  ({ day, method, latitude, longitude, zone, official }) => {
    const date = civilDateInZone(new Date(day + 'T12:00:00Z'), 'UTC');
    const calculated = calculateDayTimes({ ...input, date, method, coordinates: { latitude, longitude } })!;
    for (const [index, id] of PRAYER_IDS.entries()) {
      const reference = Date.parse(day + 'T' + official[index] + ':00' + zone);
      expect(Math.abs(+calculated[id] - reference) / 60000, id).toBeLessThanOrEqual(2);
    }
  },
);

it.each([
  { date: { year: 2026, month: 4, day: 23 }, change: 60 },
  { date: { year: 2026, month: 10, day: 29 }, change: -60 },
])('keeps alerts at the calculated instants across Cairo’s $change minute clock change', ({ date, change }) => {
  const zone = 'Africa/Cairo';
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
  const wallMinutes = (instant: Date) => {
    const value = clock.format(instant);
    return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  };
  const days = [date, addDays(date, 1)].map((d) => ({ date: d, times: calculateDayTimes({ ...input, date: d })! }));
  const alerts = planNotifications({
    from: new Date(+days[0]!.times.fajr - 3600000),
    days,
    enabled: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    limit: 20,
    leadMinutes: 15,
  });
  expect(alerts).toHaveLength(20);
  for (const [index, alert] of alerts.entries()) {
    const day = days[Math.floor(index / 10)]!;
    expect(civilDateInZone(alert.at, zone)).toEqual(day.date);
    expect(+alert.at).toBe(+day.times[alert.prayer] - (index % 2 === 0 ? 900000 : 0));
  }
  for (const id of PRAYER_IDS) {
    const before = days[0]!.times[id];
    const after = days[1]!.times[id];
    const drift = (+after - +before) / 60000 - 1440;
    expect(Math.abs(drift), id).toBeLessThan(3);
    expect(wallMinutes(after) - wallMinutes(before), id).toBe(change + drift);
  }
});
it.each(CALCULATION_METHOD_IDS)('applies custom offsets only once in %s', (method) => {
  const original = calculateDayTimes({ ...input, method })!;
  const changed = calculateDayTimes({ ...input, method, offsets: { dhuhr: -2 } })!;
  for (const id of PRAYER_IDS) expect(+changed[id] - +original[id]).toBe(id === 'dhuhr' ? -120000 : 0);
});
it('rejects offsets outside the supported range and overlapping times', () => {
  for (const offsets of [{ fajr: 61 }, { fajr: 60, sunrise: -60 }, { dhuhr: 0.5 }])
    expect(calculateDayTimes({ ...input, offsets })).toBeNull();
});
it('preserves the actual prayer alert after adding an earlier reminder and avoids duplicate IDs', () => {
  const config = {
    from: new Date(+times.fajr - 3600000),
    days: [{ date: input.date, times }],
    enabled: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    limit: 60,
    leadMinutes: 15,
  };
  const events = planNotifications(config);
  expect(new Set(events.map((e) => e.id)).size).toBe(10);
  expect(events[0]?.advance).toBe(true);
  expect(+events[0]!.at).toBe(+times.fajr - 900000);
  const near = planNotifications({ ...config, from: new Date(+times.fajr - 60000), limit: 1 });
  expect(near).toEqual([events[1]]);
  expect(near[0]?.at).toEqual(times.fajr);
  expect(near[0]?.advance).toBeUndefined();
});
