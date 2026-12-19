import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { digestFile, publicKey, statement } from './update.cjs';

async function run() {
  const expected = publicKey(process.env.DESKTOP_UPDATE_PUBLIC_KEY ?? '');
  const signing = createPrivateKey({
    key: Buffer.from(process.env.DESKTOP_UPDATE_SIGNING_KEY ?? '', 'base64'),
    type: 'pkcs8', format: 'der',
  });
  if (!createPublicKey(signing).equals(expected)) throw new Error('Mismatched update key pair');
  const bundled = publicKey(await readFile(join(__dirname, 'update-key.txt'), 'utf8'));
  if (!bundled.equals(expected)) throw new Error('Signing key differs from packaged verification key');
  const pkg = JSON.parse(await readFile(join(__dirname, '..', '..', 'package.json'), 'utf8'));
  const root = join(__dirname, '..', 'artifacts');
  const files = (await readdir(root)).filter(file =>
    file.startsWith('Al-Muslim-' + pkg.version + '-') &&
    /^Al-Muslim-\d+\.\d+\.\d+(?:-rc\.\d+)?-(?:win-x64\.exe|mac-(?:x64|arm64)\.(?:dmg|zip)|linux-x64\.(?:AppImage|deb|rpm))$/.test(file));
  if (!files.length) throw new Error('No installers found');
  for (const file of files) {
    const path = join(root, file);
    const digest = await digestFile(path);
    const signature = sign(null, statement(file, digest), signing).toString('base64');
    await writeFile(path + '.sig', signature + '\n');
    await writeFile(path + '.sha256', digest + '  ' + file + '\n');
    console.log('Signed', file);
  }
}

void run().catch(() => {
  console.error('Signing failed. Verify the Ed25519 key pair and installer names.');
  process.exitCode = 1;
});
