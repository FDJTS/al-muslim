// Isolated protocol tests using disposable keys and byte fixtures, never release builds.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { statement } from '../desktop/out/update.cjs';

const cli = fileURLToPath(new URL('./assemble-release.mjs', import.meta.url));
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const encoded = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const exe = 'Al-Muslim-3.0.0-win-x64.exe';

function fixture(t, mutate = () => {}) {
  const parent = resolve(tmpdir());
  const root = mkdtempSync(join(parent, 'al-muslim-assembler-'));
  assert.equal(dirname(root), parent);
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const input = join(root, 'input');
  const output = join(root, 'output');
  mkdirSync(input);
  for (const [folder, os, targets] of [
    ['desktop-windows-2025', 'Windows', ['win-x64.exe']],
    ['desktop-macos-26', 'macOS', ['mac-x64.dmg', 'mac-x64.zip', 'mac-arm64.dmg', 'mac-arm64.zip']],
    ['desktop-ubuntu-24.04', 'Linux', ['linux-x64.deb', 'linux-x64.rpm', 'linux-x64.AppImage']],
    ['al-muslim-android-signed', '', ['apk', 'aab']],
  ]) {
    const dir = join(input, folder);
    mkdirSync(dir);
    const files = {};
    for (const target of targets) {
      const name = os ? 'Al-Muslim-3.0.0-' + target : 'al-muslim-v3.0.0.' + target;
      files[name] = 'test bytes for ' + target;
      if (os) {
        const hash = sha(files[name]);
        files[name + '.sig'] = sign(null, statement(name, hash), privateKey).toString('base64') + '\n';
        files[name + '.sha256'] = hash + '  ' + name + '\n';
      }
    }
    const inventory = (os ? 'desktop-' + os : 'al-muslim-v3.0.0') + '.npm.cdx.json';
    files[inventory] = JSON.stringify({ bomFormat: 'CycloneDX', metadata: { component: { version: '3.0.0' } },
      components: [{ type: 'library', name: 'test' }] });
    mutate(files, os, inventory);
    const marker = os === 'Windows' ? ' *' : '  ';
    const lines = Object.entries(files).map(([name, bytes]) => sha(bytes) + marker + name + '\n');
    files[os ? 'SHA256SUMS-' + os : 'SHA256SUMS'] = lines.join('');
    for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes);
  }
  function run(key = encoded) {
    return spawnSync(process.execPath, [cli, input, output], {
      encoding: 'utf8', env: { DESKTOP_UPDATE_PUBLIC_KEY: key }, timeout: 10000,
    });
  }
  function reject(pattern, key) {
    const result = run(key);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, pattern);
    assert.ok(!existsSync(output));
  }
  return { output, input, run, reject };
}

test('assembles exactly 30 files with reproducible hashes and refuses to overwrite them', t => {
  const { run, output } = fixture(t);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const names = readdirSync(output).filter(name => name !== 'SHA256SUMS').sort();
  assert.equal(names.length, 30);
  const expected = names.map(name => sha(readFileSync(join(output, name))) + '  ' + name + '\n').join('');
  assert.equal(readFileSync(join(output, 'SHA256SUMS'), 'utf8'), expected);
  assert.equal(run().status, 1);
  assert.equal(readFileSync(join(output, 'SHA256SUMS'), 'utf8'), expected);
});

test('requires a trusted key and rejects a changed installer even with rebuilt manifests', t => {
  const { reject } = fixture(t, (files, os) => {
    if (os !== 'Windows') return;
    files[exe] += 'changed';
    files[exe + '.sha256'] = sha(files[exe]) + '  ' + exe;
  });
  reject(/DESKTOP_UPDATE_PUBLIC_KEY/, '');
  reject(/Invalid signed update/);
});

test('rejects stale inventory even with a valid manifest', t => {
  fixture(t, (files, os, inventory) => {
    if (!os) files[inventory] = files[inventory].replace('3.0.0', '3.0.0-rc.1');
  }).reject(/Invalid inventory/);
});

test('a valid detached signature cannot excuse a different sidecar filename', t => {
  fixture(t, (files, os) => {
    if (os === 'Windows') files[exe + '.sha256'] = sha(files[exe]) + '  another.exe\n';
  }).reject(/Invalid signed update/);
});

test('rejects incomplete, duplicate and unsafe entries, modified bytes and extra files', t => {
  const { input, reject } = fixture(t);
  const dir = join(input, 'desktop-windows-2025');
  const manifest = join(dir, 'SHA256SUMS-Windows');
  const original = readFileSync(manifest, 'utf8');
  writeFileSync(manifest, original.slice(original.indexOf('\n') + 1));
  reject(/Incomplete/);
  writeFileSync(manifest, original + original);
  reject(/duplicate/);
  writeFileSync(manifest, original.replace(exe, '../' + exe));
  reject(/Invalid or duplicate/);
  writeFileSync(manifest, original);
  writeFileSync(join(dir, exe), 'changed');
  reject(/Checksum mismatch/);
  writeFileSync(join(dir, 'extra'), 'extra');
  reject(/unexpected entries/);
});

test('refuses a linked artifact directory', t => {
  const { input, reject } = fixture(t);
  const folder = join(input, 'desktop-windows-2025');
  const target = join(dirname(input), 'linked-artifact');
  renameSync(folder, target);
  symlinkSync(target, folder, process.platform === 'win32' ? 'junction' : 'dir');
  reject(/real directory/);
});
