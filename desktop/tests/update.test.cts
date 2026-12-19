import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  authentic, findUpdate, installer, newer, publicKey, saveVerifiedUpdate, statement, trustedAsset, updateChannel,
} from '../update.cjs';

test('stores and package managers retain control even if a verification key is present', () => {
  const direct = { platform: 'linux', packaged: true, hasKey: true, store: false, appImage: false };
  assert.equal(updateChannel(direct), 'managed');
  assert.equal(updateChannel({ ...direct, appImage: true }), 'ready');
  for (const platform of ['win32', 'darwin']) {
    const build = { ...direct, platform };
    assert.equal(updateChannel({ ...build, store: true }), 'managed');
    assert.equal(updateChannel({ ...build, hasKey: false }), 'unconfigured');
    assert.equal(updateChannel({ ...build, packaged: false }), 'unconfigured');
    assert.equal(updateChannel(build), 'ready');
  }
});

test('only a strictly newer stable release is eligible, including moving from RC to stable', () => {
  assert.ok(newer('3.0.0', '3.0.0-rc.1'));
  assert.ok(newer('3.10.0', '3.9.1'));
  for (const version of ['2.9.9', '3.0.0', '3.0.1-beta.1', '30.0', '03.0.2', '999999999.0.0', '../4.0.0']) {
    assert.equal(newer(version, '3.0.0'), false);
  }
});

test('asset URLs reject untrusted redirects and unrecognised platform or architecture', () => {
  assert.ok(trustedAsset(new URL('https://release-assets.githubusercontent.com/asset')));
  for (const url of ['http://github.com', 'https://github.com.evil.invalid', 'https://github.com:4430',
    'https://example.org@github.com', 'file:///tmp/setup']) {
    assert.equal(trustedAsset(new URL(url)), false);
  }
  assert.throws(() => installer('4.0.0', 'darwin', '../x64'));
  assert.throws(() => installer('../4', 'darwin', 'arm64'));
  assert.throws(() => installer('3.0.0', 'android', 'arm64'));
  assert.equal(installer('4.0.0', 'linux', 'x64'), 'Al-Muslim-4.0.0-linux-x64.AppImage');
  assert.equal(installer('4.0.0', 'win32', 'x64'), 'Al-Muslim-4.0.0-win-x64.exe');
  assert.equal(installer('4.0.0', 'darwin', 'arm64'), 'Al-Muslim-4.0.0-mac-arm64.dmg');
});

test('Linux build targets match the signed x64 installer names', async () => {
  const config = await readFile('electron-builder.yml', 'utf8');
  const linux = config.split(/^linux:\s*$/m)[1]?.split(/^\S/m, 1)[0] ?? '';
  const pattern = linux.match(/^  artifactName: (.+)$/m)?.[1];
  assert.ok(pattern);
  const targets = [...linux.matchAll(/- target: (\w+)\s+arch: \[([^\]]+)\]/g)];
  assert.deepEqual(targets.map(match => [match[1], match[2]]), [['AppImage', 'x64'], ['deb', 'x64'], ['rpm', 'x64']]);
  const file = (ext: string) => pattern.replace('${version}', '3.0.1').replace('${ext}', ext);
  assert.equal(file('AppImage'), installer('3.0.1', 'linux', 'x64'));
  assert.equal(file('deb'), 'Al-Muslim-3.0.1-linux-x64.deb');
  assert.equal(file('rpm'), 'Al-Muslim-3.0.1-linux-x64.rpm');
});

test('a real Ed25519 signature binds the digest, version, OS and architecture', () => {
  const pair = generateKeyPairSync('ed25519');
  const key = publicKey(pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'));
  const file = installer('3.0.1', 'win32', 'x64');
  const digest = createHash('sha256').update('integrity regression fixture').digest('hex');
  const signature = sign(null, statement(file, digest), pair.privateKey).toString('base64');
  assert.ok(authentic(file, digest, signature, key));
  assert.equal(authentic(file, digest, signature.slice(1), key), false);
  assert.equal(authentic(file, '0'.repeat(64), signature, key), false);
  assert.equal(authentic(installer('3.0.2', 'win32', 'x64'), digest, signature, key), false);
  assert.equal(authentic(installer('3.0.1', 'win32', 'arm64'), digest, signature, key), false);
  assert.equal(authentic(file, digest, signature, generateKeyPairSync('ed25519').publicKey), false);
});

test('release protocol validates metadata, streamed file size and the saved digest', async t => {
  // Network responses are local fixtures. All crypto, stream and filesystem operations run.
  const pair = generateKeyPairSync('ed25519');
  const file = installer('3.0.1', process.platform, process.arch);
  const bytes = Buffer.from('Al-Muslim update integrity test');
  const digest = createHash('sha256').update(bytes).digest('hex');
  const signature = sign(null, statement(file, digest), pair.privateKey).toString('base64');
  const dir = await mkdtemp(join(tmpdir(), 'al-muslim-verify-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let payload = bytes;
  let checksum = digest;
  const api = 'https://api.github.com/repos/fut0r/al-muslim/releases/latest';
  const expectedURL = 'https://github.com/fut0r/al-muslim/releases/download/v3.0.1/' + file;
  const asset = {
    name: file, size: bytes.length, state: 'uploaded', digest: 'sha256:' + digest,
    browser_download_url: 'https://invalid.example/asset',
  };
  let assets = [asset];
  let redirect = false;
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (input, options) => {
    assert.equal(options?.credentials, 'omit');
    const request = String(input);
    if (request === api) {
      assert.equal(options?.redirect, 'error');
      return Response.json({
        tag_name: 'v3.0.1', draft: false, prerelease: false,
        assets,
      });
    }
    assert.equal(options?.redirect, 'manual');
    if (request === expectedURL + '.sha256') return new Response(checksum + '  ' + file);
    if (request === expectedURL + '.sig') return new Response(signature);
    assert.equal(request, expectedURL);
    if (redirect) return Response.redirect('https://example.org/untrusted');
    return new Response(payload);
  };
  const update = await findUpdate('3.0.0', pair.publicKey);
  assert.ok(update);
  const destination = join(dir, file);
  const save = () => saveVerifiedUpdate(update, destination, dir);
  await assert.rejects(saveVerifiedUpdate(update, destination + '.txt', dir), /extension/);
  await save();
  await assert.rejects(save(), { code: 'EEXIST' });
  assert.deepEqual(await readFile(destination), bytes);
  assert.deepEqual(await readdir(dir), [file]);
  await rm(destination);
  redirect = true;
  await assert.rejects(save(), /asset unavailable/);
  redirect = false;
  payload = Buffer.alloc(bytes.length);
  await assert.rejects(save(), /Corrupt download/);
  payload = bytes.subarray(0, 5);
  await assert.rejects(save(), /Corrupt download/);
  payload = Buffer.alloc(bytes.length + 1);
  await assert.rejects(save(), /Unexpected content length/);
  assert.deepEqual(await readdir(dir), []);
  assets = [asset, asset];
  await assert.rejects(findUpdate('3.0.0', pair.publicKey), /ambiguous/);
  assets = [{ ...asset, state: 'starter' }];
  await assert.rejects(findUpdate('3.0.0', pair.publicKey), /Missing/);
  assets = [{ ...asset, digest: 'sha256:' + '0'.repeat(64) }];
  await assert.rejects(findUpdate('3.0.0', pair.publicKey), /signature/);
  assets = [asset];
  checksum = '0'.repeat(64);
  await assert.rejects(findUpdate('3.0.0', pair.publicKey));
});
