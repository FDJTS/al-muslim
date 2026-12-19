import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { linesOfVerse } from './verseImage';
it('wraps every ayah without dropping or normalising a single character', () => {
  let count = 0;
  for (let i = 1; i <= 114; i++) {
    const verses: string[] = JSON.parse(readFileSync('public/data/quran/' + i + '.json', 'utf8'));
    for (const verse of verses) {
      const limit = Math.max(34, ...verse.split(' ').map((word) => word.length));
      const lines = linesOfVerse(verse, (text) => text.length <= limit);
      expect(lines.join(' ')).toBe(verse);
      count++;
    }
  }
  expect(count).toBe(6236);
});
