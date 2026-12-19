// Offline only. Verify CI provenance and native platform signatures separately.
// npm run desktop:compile && node scripts/assemble-release.mjs <input> <new-output>
import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, open, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { authentic, digestFile, publicKey } from '../desktop/out/update.cjs';
import pkg from '../package.json' with { type: 'json' };

const version = '3.0.0';
const android = 'al-muslim-v' + version;
const artifacts = [
  desktop('windows-2025', 'Windows', ['win-x64.exe']),
  desktop('ubuntu-24.04', 'Linux', ['linux-x64.AppImage', 'linux-x64.deb', 'linux-x64.rpm']),
  desktop('macos-26', 'macOS', ['mac-arm64.dmg', 'mac-arm64.zip', 'mac-x64.dmg', 'mac-x64.zip']),
  { folder: 'al-muslim-android-signed', manifest: 'SHA256SUMS', installers: [],
    files: [android + '.apk', android + '.aab', android + '.npm.cdx.json'] },
];

function desktop(runner, os, targets) {
  const installers = targets.map(target => 'Al-Muslim-' + version + '-' + target);
  const files = installers.flatMap(name => [name, name + '.sig', name + '.sha256']);
  files.push('desktop-' + os + '.npm.cdx.json');
  return { folder: 'desktop-' + runner, manifest: 'SHA256SUMS-' + os, installers, files };
}

async function exactDirectory(path, expected) {
  if (!(await lstat(path)).isDirectory()) throw new Error('Expected a real directory: ' + path);
  const names = await readdir(path);
  if (names.length !== expected.length || !expected.every(name => names.includes(name))) {
    throw new Error('Missing or unexpected entries in ' + path);
  }
}

async function checkFile(path, limit) {
  const stat = await lstat(path);
  if (!stat.isFile() || stat.nlink !== 1 || !stat.size || stat.size > limit) {
    throw new Error('Invalid file, link or size: ' + path);
  }
}

async function readManifest(dir, { manifest, files }) {
  await exactDirectory(dir, [...files, manifest]);
  const path = join(dir, manifest);
  await checkFile(path, 16384);
  const missing = new Set(files);
  const hashes = new Map();
  for (const line of (await readFile(path, 'utf8')).replace(/\r?\n$/, '').split(/\r?\n/)) {
    // Coreutils may use a binary marker on Windows. Never use a manifest entry as a path.
    const match = /^([a-f0-9]{64}) [ *]([A-Za-z0-9][\w.-]*)$/.exec(line);
    if (!match || !missing.delete(match[2])) throw new Error('Invalid or duplicate entry in ' + manifest);
    hashes.set(match[2], match[1]);
  }
  if (missing.size) throw new Error('Incomplete ' + manifest);
  return hashes;
}

async function assemble(input, output, key) {
  await exactDirectory(input, artifacts.map(a => a.folder));
  if (output.startsWith(input + sep)) throw new Error('Choose an output outside the input directory');
  const sums = new Map();
  const created = [];
  await mkdir(output, { mode: 0o700 }); // Exclusive. Never reuse an existing directory.
  try {
    for (const artifact of artifacts) {
      const dir = join(input, artifact.folder);
      const hashes = await readManifest(dir, artifact);
      for (const name of artifact.files) {
        const source = join(dir, name);
        const target = join(output, name);
        const inventory = name.endsWith('.cdx.json');
        const limit = inventory ? 16 * 1024 ** 2 : /\.(sig|sha256)$/.test(name) ? 1024 : 512 * 1024 ** 2;
        await checkFile(source, limit);
        await copyFile(source, target, constants.COPYFILE_EXCL);
        created.push(target);
        const hash = await digestFile(target);
        if (hash !== hashes.get(name)) throw new Error('Checksum mismatch: ' + name);
        sums.set(name, hash);
        if (inventory) {
          const bom = JSON.parse(await readFile(target, 'utf8'));
          if (bom?.bomFormat !== 'CycloneDX' || bom.metadata?.component?.version !== version ||
              !Array.isArray(bom.components) || !bom.components.length) {
            throw new Error('Invalid inventory: ' + name);
          }
        }
      }
      for (const name of artifact.installers) {
        const hash = sums.get(name);
        const checksum = await readFile(join(output, name + '.sha256'), 'utf8');
        const signature = await readFile(join(output, name + '.sig'), 'utf8');
        if (checksum.trimEnd() !== hash + '  ' + name || !authentic(name, hash, signature.trimEnd(), key)) {
          throw new Error('Invalid signed update: ' + name);
        }
      }
    }
    await exactDirectory(output, [...sums.keys()]);
    const lines = [...sums.keys()].sort().map(name => sums.get(name) + '  ' + name + '\n');
    const manifest = join(output, 'SHA256SUMS');
    const handle = await open(manifest, 'wx');
    created.push(manifest);
    try {
      await handle.writeFile(lines.join(''));
    } finally {
      await handle.close();
    }
  } catch (error) {
    await Promise.all(created.map(path => unlink(path)));
    await rmdir(output);
    throw error;
  }
  console.log('Assembled ' + sums.size + ' files and SHA256SUMS in ' + output);
}

try {
  const [input, output] = process.argv.slice(2);
  if (process.argv.length !== 4 || !input || !output) {
    throw new Error('Usage: node scripts/assemble-release.mjs <input> <new-output>');
  }
  if (pkg.version !== version) throw new Error('Expected a 3.0.0 checkout');
  const encoded = process.env.DESKTOP_UPDATE_PUBLIC_KEY;
  if (!encoded) throw new Error('Set DESKTOP_UPDATE_PUBLIC_KEY to the trusted public key');
  const key = publicKey(encoded);
  if (key.export({ format: 'der', type: 'spki' }).toString('base64') !== encoded) {
    throw new Error('Invalid DESKTOP_UPDATE_PUBLIC_KEY');
  }
  await assemble(resolve(input), resolve(output), key);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
