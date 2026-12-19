// v2 generated a second copy of a recording with no redistribution grant.
// Remove only that exact generated file. Refuse to package unknown replacements.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';

const generated = new URL('../android/app/src/main/res/raw/adhan.mp3', import.meta.url);
const oldDigest = 'c9ae6f1f750a5f6c7248e64ba9364ce327d3fe2671a4aec6043b1fc4c8f37db2';
if (existsSync(generated) && createHash('sha256').update(readFileSync(generated)).digest('hex') === oldDigest) {
  unlinkSync(generated);
}
if (existsSync(generated) || existsSync(new URL('../dist/audio/adhan.mp3', import.meta.url))) {
  throw new Error('Do not package adhan.mp3 without redistribution clearance. Check the web build and Android raw resources.');
}
