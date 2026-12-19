// Draw the original strings with a local font. Do not normalise diacritics or split graphemes.
export function linesOfVerse(text: string, fits: (text: string) => boolean) {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? current + ' ' + word : word;
    if (current && !fits(next)) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  lines.push(current);
  if (lines.join(' ') !== text || !lines.every(fits)) throw new Error('Cannot safely render this text');
  return lines;
}
export async function downloadVerse(verse: string, chapter: string, surah: number, ayah: number) {
  const font = '58px "Amiri Quran"';
  const fonts = await document.fonts.load(font, verse);
  if (!fonts.length) throw new Error('Font unavailable');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.font = font;
  const lines = linesOfVerse(verse, (text) => ctx.measureText(text).width <= 1030);
  canvas.width = 1200;
  canvas.height = 370 + lines.length * 156;
  ctx.fillStyle = '#f5f6f3';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.font = '500 34px "IBM Plex Sans Arabic"';
  ctx.fillStyle = '#205747';
  ctx.fillText('سورة ' + chapter + '  ·  ' + ayah, 600, 100);
  ctx.font = font;
  ctx.fillStyle = '#17241e';
  for (const [index, line] of lines.entries()) ctx.fillText(line, 600, 265 + 156 * index);
  ctx.direction = 'ltr';
  ctx.fillStyle = '#205747';
  ctx.font = '30px "IBM Plex Sans"';
  ctx.fillText(
    'Al-Muslim   ·   Tanzil Project   ·   tanzil.net   ·   ' + surah + ':' + ayah,
    600,
    canvas.height - 86,
  );
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('Export failed');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'al-muslim-' + surah + '-' + ayah + '.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
