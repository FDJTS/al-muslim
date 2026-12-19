import index from '@/data/quran/divisions.json';
import surahs from '@/data/quran/surahs.json';
import { TOTAL_AYAHS, type AyahRef } from './types';

export type Division = 'juz' | 'hizb' | 'page';
export const divisions: Readonly<Record<Division, readonly number[]>> = index;
export const sajdaLocations = new Set(index.sajda);

const chapterStarts: number[] = [];
let start = 1;
for (const surah of surahs) {
  chapterStarts.push(start);
  start += surah.ayahs;
}

/** One-based section containing this one-based ordinal. */
export function sectionAt(starts: readonly number[], ordinal: number): number {
  if (!Number.isInteger(ordinal) || ordinal < 1 || ordinal > TOTAL_AYAHS)
    throw new RangeError('Invalid ayah ordinal');
  let lo = 0,
    hi = starts.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (starts[mid]! <= ordinal) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function verseAt(ordinal: number): AyahRef {
  const surah = sectionAt(chapterStarts, ordinal);
  return { surah, ayah: ordinal - chapterStarts[surah - 1]! + 1 };
}

export function readingUrl(ref: AyahRef) {
  return '/quran/' + ref.surah + '?ayah=' + ref.ayah;
}
