import { expect, it } from 'vitest';
import { calculateDayTimes } from './calculate';
import { CALCULATION_METHOD_IDS } from './methods';
import { PRAYER_IDS } from './types';
import { planNotifications } from './notificationPlan';

const input = {
  date: { year: 2026, month: 12, day: 18 },
  coordinates: { latitude: 30.05, longitude: 31.25 },
  method: 'Egyptian',
  madhab: 'shafi',
} as const;
const times = calculateDayTimes(input)!;
// Snapshots for 18 Dec 2026. See docs/qa-matrix.md for links and the actual differences.
// This checks for unreviewed shifts relative to published times. It is not a guarantee for another day or location.
it.each([
  {
    city: 'Cairo',
    method: 'Egyptian',
    latitude: 30.05,
    longitude: 31.25,
    zone: '+02:00',
    official: ['05:12', '06:45', '11:51', '14:39', '16:58', '18:21'],
  },
  {
    city: 'Riyadh',
    method: 'UmmAlQura',
    latitude: 24.6408,
    longitude: 46.7727,
    zone: '+03:00',
    official: ['05:08', '06:31', '11:50', '14:49', '17:09', '18:39'],
  },
  {
    city: 'Singapore',
    method: 'Singapore',
    latitude: 1.293,
    longitude: 103.8558,
    zone: '+08:00',
    official: ['05:37', '07:01', '13:03', '16:27', '19:04', '20:19'],
  },
] as const)(
  'compares all six $city entries against the published timetable on 18 Dec 2026',
  ({ method, latitude, longitude, zone, official }) => {
    const calculated = calculateDayTimes({ ...input, method, coordinates: { latitude, longitude } })!;
    for (const [index, id] of PRAYER_IDS.entries()) {
      const reference = Date.parse('2026-12-18T' + official[index] + ':00' + zone);
      expect(Math.abs(+calculated[id] - reference) / 60000, id).toBeLessThanOrEqual(2);
    }
  },
);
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
