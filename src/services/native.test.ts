import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createI18n } from '@/i18n';
import { buildWidgetPayload } from './widgets';

const file = (path: string) => readFileSync(path, 'utf8');
const input = {
  i18n: createI18n('en'),
  now: new Date('2026-03-08T10:00:00Z'),
  location: { latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York' },
  locationLabel: 'New York',
  method: 'Egyptian' as const,
  madhab: 'shafi' as const,
  hour12: true,
  hijriAdjustment: 0,
};

describe('native widget bridge', () => {
  it('uses the app offsets in the same city, including on DST transitions', () => {
    const a = buildWidgetPayload(input);
    const b = buildWidgetPayload({ ...input, offsets: { asr: 5 } });
    expect(a.days[0]?.date).toBe('2026-03-08');
    expect(b.days[0]!.prayers[3]!.at - a.days[0]!.prayers[3]!.at).toBe(300000);
    expect(a.days[0]!.prayers[0]).toEqual(b.days[0]!.prayers[0]);
  });

  it('shares the daily portion without sending names or the private journal to widgets', () => {
    const plan = { id: 'private-id', name: 'private-name', start: '2025-01-01', end: '2025-01-02', read: 6200 };
    const data = buildWidgetPayload({ ...input, location: null, plans: [plan] });
    const day = Object.values(data.calendar)[0]!;
    expect(day.hijri).toMatch(/AH$/);
    expect(day.progress).toContain('6200 / 6236');
    expect(day.portion).toContain('36');
    expect(JSON.stringify(data)).not.toContain('private-');
    expect(data.days).toEqual([]);
  });
});

describe('release safeguards', () => {
  it('never requests install, unrestricted alarms or Doze exemptions', () => {
    const manifest = file('android/app/src/main/AndroidManifest.xml');
    expect(manifest).not.toMatch(/REQUEST_INSTALL_PACKAGES|USE_EXACT_ALARM|REQUEST_IGNORE_BATTERY_OPTIMIZATIONS/);
    expect(manifest).toContain('android.permission.SCHEDULE_EXACT_ALARM');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    expect(manifest.match(/android:exported="true"/g)).toHaveLength(1);
    expect(manifest.match(/android\.appwidget\.provider/g)).toHaveLength(8);
  });

  it('pins actions, creates drafts only, and keeps debug keys outside release jobs', () => {
    for (const filename of readdirSync('.github/workflows').filter((name) => name.endsWith('.yml'))) {
      const yaml = file('.github/workflows/' + filename);
      for (const [, ref] of yaml.matchAll(/uses:\s+(\S+)/g)) {
        // Local calls are resolved at the caller's commit and must opt into workflow_call.
        if (ref === './.github/workflows/ci.yml' || ref === './.github/workflows/desktop.yml') {
          expect(filename).toBe('android.yml');
          expect(file(ref)).toMatch(/^ {2}workflow_call:/m);
        } else {
          expect(ref).toMatch(/@[a-f0-9]{40}$/);
        }
      }
    }
    const android = file('.github/workflows/android.yml');
    expect(android.slice(android.indexOf('  sign:'))).not.toMatch(/app-debug|assembleDebug/);
    expect(android).toContain('--draft');
    expect(android).toContain('ee546b4be0ffed2fc2b1f102e2d17d38d54bc203c8df0a93dad94c6e431a22a0');
    expect(file('.github/workflows/pages.yml')).toContain("github.event_name == 'workflow_dispatch'");
  });

  it('keeps mobile identity and build numbers aligned', () => {
    const version = JSON.parse(file('package.json')).version as string;
    const gradle = file('android/app/build.gradle');
    const xcode = file('ios/App/App.xcodeproj/project.pbxproj');
    for (const config of [gradle, xcode]) expect(config).toContain('io.github.fut0r.almuslim');
    const code = Number(gradle.match(/versionCode (\d+)/)?.[1]);
    expect(code).toBeGreaterThan(20100);
    expect(xcode).toContain('CURRENT_PROJECT_VERSION = ' + code + ';');
    expect(xcode).toContain('MARKETING_VERSION = ' + version.split('-')[0] + ';');
  });
});
