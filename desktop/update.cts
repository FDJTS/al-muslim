import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto';
import { constants, createWriteStream, createReadStream } from 'node:fs';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';

const project = 'fut0r/al-muslim';
const stable = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
const maxSize = 512 * 1024 * 1024;
const timeout = 30_000;
const redirects = new Set(['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com']);

export function updateChannel(build: {
  platform: string; packaged: boolean; hasKey: boolean; store: boolean; appImage: boolean;
}) {
  if (build.store || (build.platform === 'linux' && !build.appImage)) return 'managed';
  return build.packaged && build.hasKey ? 'ready' : 'unconfigured';
}

export function newer(release: string, current: string) {
  const [version = '', pre] = current.split('-');
  if (!stable.test(release) || !stable.test(version)) return false;
  const local = version.split('.').map(Number);
  for (const [index, value] of release.split('.').entries()) {
    const diff = Number(value) - local[index]!;
    if (diff !== 0) return diff > 0;
  }
  return !!pre;
}

export function installer(version: string, platform: string, arch: string) {
  if (!stable.test(version) || !['x64', 'arm64'].includes(arch)) throw new Error('Invalid target');
  const target = platform === 'win32' ? 'win-' + arch + '.exe' :
    platform === 'darwin' ? 'mac-' + arch + '.dmg' :
    platform === 'linux' ? 'linux-' + arch + '.AppImage' : null;
  if (!target) throw new Error('Unsupported OS');
  return 'Al-Muslim-' + version + '-' + target;
}

export function publicKey(base64: string) {
  const key = createPublicKey({ key: Buffer.from(base64, 'base64'), format: 'der', type: 'spki' });
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected an Ed25519 public key');
  return key;
}

export function statement(filename: string, digest: string) {
  if (!/^[\w.-]+$/.test(filename) || !/^[0-9a-f]{64}$/.test(digest)) throw new Error('Invalid metadata');
  return Buffer.from(['Al-Muslim desktop update v1', filename, digest, ''].join('\n'));
}

export function authentic(filename: string, sha: string, signature: string, key: KeyObject) {
  return /^[a-zA-Z\d+/]{86}==$/.test(signature) &&
    verify(null, statement(filename, sha), key, Buffer.from(signature, 'base64'));
}

export async function digestFile(path: string) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

export function trustedAsset(url: URL) {
  return url.protocol === 'https:' && redirects.has(url.hostname) && !url.port && !url.username && !url.password;
}

async function asset(url: URL, signal: AbortSignal): Promise<Response> {
  for (let hop = 0; hop < 4 && trustedAsset(url); hop++) {
    const response = await fetch(url, { signal, redirect: 'manual', credentials: 'omit' });
    if (response.status === 200) return response;
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (!location || ![301, 302, 303, 307, 308].includes(response.status)) break;
    url = new URL(location, url);
  }
  throw new Error('Release asset unavailable');
}

async function limited(response: Response, max: number) {
  if (!response.ok || !response.body) throw new Error('Cannot fetch release data');
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > max) throw new Error('Oversized release metadata');
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8').trim();
}

export interface Update {
  version: string;
  file: string;
  url: URL;
  size: number;
  digest: string;
}

export async function findUpdate(current: string, key: KeyObject): Promise<Update | null> {
  const signal = AbortSignal.timeout(timeout);
  const response = await fetch('https://api.github.com/repos/' + project + '/releases/latest', {
    signal, redirect: 'error', credentials: 'omit', headers: { Accept: 'application/vnd.github+json' },
  });
  const release = JSON.parse(await limited(response, 2 * 1024 * 1024));
  if (release.draft !== false || release.prerelease !== false || typeof release.tag_name !== 'string' ||
      !release.tag_name.startsWith('v') || !stable.test(release.tag_name.slice(1))) {
    throw new Error('Expected stable release');
  }
  const version = release.tag_name.slice(1);
  if (!newer(version, current)) return null;
  const file = installer(version, process.platform, process.arch);
  const matches = Array.isArray(release.assets) ?
    release.assets.filter((item: { name: string }) => item?.name === file) : [];
  if (matches.length !== 1 || matches[0].state !== 'uploaded') throw new Error('Missing or ambiguous installer');
  const { size, digest: githubDigest } = matches[0];
  if (!Number.isSafeInteger(size) || size <= 0 || size > maxSize) throw new Error('Invalid release size');
  const url = new URL('https://github.com/' + project + '/releases/download/v' + version + '/' + file);
  const [checksum, signature] = await Promise.all(['.sha256', '.sig'].map(async suffix =>
    limited(await asset(new URL(url.href + suffix), signal), 1024)));
  const digest = checksum?.slice(0, 64) ?? '';
  if (checksum !== digest + '  ' + file || (githubDigest != null && githubDigest !== 'sha256:' + digest) ||
      !authentic(file, digest, signature ?? '', key)) {
    throw new Error('Invalid release signature');
  }
  return { version, file, url, size, digest };
}

/** The caller creates a private temporary directory and only exposes a verified file. */
export async function downloadUpdate(update: Update, path: string) {
  const response = await asset(update.url, AbortSignal.timeout(10 * 60_000));
  if (!response.body) throw new Error('Empty download');
  let bytes = 0;
  const limit = new Transform({
    transform(chunk, _encoding, next) {
      bytes += chunk.length;
      if (bytes > update.size) next(new Error('Unexpected content length'));
      else next(null, chunk);
    },
  });
  await pipeline(response.body, limit, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
  if (bytes !== update.size || await digestFile(path) !== update.digest) throw new Error('Corrupt download');
}

export async function saveVerifiedUpdate(update: Update, destination: string, tempRoot: string) {
  if (extname(destination) !== extname(update.file)) throw new Error('Wrong installer extension');
  const directory = await mkdtemp(join(tempRoot, 'al-muslim-update-'));
  try {
    const path = join(directory, 'package');
    await downloadUpdate(update, path);
    await copyFile(path, destination, constants.COPYFILE_EXCL);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}
