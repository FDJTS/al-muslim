import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import checksums from './fixtures/content-sha256.json';

// Byte digests from 4f5de945, compared with independent clean generator runs.
// See DATA_SOURCES.md. Never rewrite the manifest automatically in CI.
const manifest: Readonly<Record<string, string>> = checksums;
const numbers = Array.from({ length: 114 }, (_, i) => i + 1);
function verified(path: string): string {
  const data = readFileSync(path);
  expect(createHash('sha256').update(data).digest('hex'), path).toBe(manifest[path]);
  return data.toString('utf8');
}

function readEdition(folder: string): string[] {
  const files = readdirSync(folder).filter((name) => name.endsWith('.json'));
  expect(files.sort()).toEqual(numbers.map((number) => `${number}.json`).sort());
  const entries = numbers.flatMap((id) => JSON.parse(verified(`${folder}/${id}.json`)) as string[]);
  expect(entries).toHaveLength(6236);
  return entries;
}

describe('bundled text integrity', () => {
  it('matches all Tanzil 1.1 files and the independent ayah digest', () => {
    const ayahs = readEdition('public/data/quran');
    expect(createHash('sha256').update(ayahs.join('\n')).digest('hex')).toBe(
      '5c704585f250a4a6cdff4312d316de13959dca45f01ea7e67b8f22e156721244',
    );
    verified('src/data/quran/basmalah.json');
    verified('src/data/quran/surahs.json');
    verified('public/data/quran/NOTICE.txt');
  });

  it('matches both Al-Mukhtasar editions including the original gaps', () => {
    const hash = createHash('sha256');
    for (const language of ['ar', 'en']) {
      for (const entry of readEdition(`public/data/tafsir/${language}`)) hash.update(entry).update('\0');
    }
    expect(hash.digest('hex')).toBe('4ed3ea1a7dcbe7d4e257995bd1de67af3ccb42f6d1447fa64587afd78d73d989');
    verified('public/data/tafsir/NOTICE.txt');
  });

  it('preserves the reviewed city list and time zones', () => {
    verified('public/data/cities.json');
  });
});
