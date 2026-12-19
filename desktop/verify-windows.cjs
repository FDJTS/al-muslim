// Independent post-build checks for the local Windows candidate. Never launches the installer.
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const asar = require('@electron/asar');
const { getCurrentFuseWire, FuseV1Options } = require('@electron/fuses');
const { digestFile } = require('./out/update.cjs');

const root = path.resolve(__dirname, '..');
const output = path.join(__dirname, 'artifacts');
const unpacked = path.join(output, 'win-unpacked');
const archive = path.join(unpacked, 'resources', 'app.asar');
const { version } = require('../package.json');

function verifyArchive() {
  const expected = ['ASSET_CREDITS.md', 'DATA_SOURCES.md', 'LICENSE', 'NOTICE', 'THIRD_PARTY_LICENSES.md'];
  for (const dir of ['dist', 'desktop/widget', 'brand/desktop', 'desktop/out']) {
    for (const relative of fs.readdirSync(path.join(root, dir), { recursive: true })) {
      if (dir === 'desktop/out' && (!/^[\w-]+\.cjs$|^update-key\.txt$/.test(relative) || relative === 'sign.cjs')) continue;
      const name = path.join(dir, relative);
      if (fs.statSync(path.join(root, name)).isFile()) expected.push(name);
    }
  }
  const bundled = asar.listPackage(archive).map(item => item.slice(1)).filter(item => !asar.statFile(archive, item).files);
  assert.deepEqual(bundled.sort(), [...expected, 'package.json'].sort(), 'Unexpected ASAR entries');
  const pkg = JSON.parse(asar.extractFile(archive, 'package.json').toString());
  assert.equal(pkg.name, require('../package.json').name);
  assert.equal(pkg.version, version);
  assert.equal(pkg.main, 'desktop/out/main.cjs');
  for (const file of expected) {
    const bytes = fs.readFileSync(path.join(root, file));
    assert.ok(asar.extractFile(archive, file).equals(bytes), 'ASAR differs from current build at ' + file);
  }
  console.log('Verified ASAR files', expected.length, 'plus package name, version and entry point');
  console.log('Bundled update key', asar.extractFile(archive, path.join('desktop', 'out', 'update-key.txt')).length > 0);
}

async function verifyFuses() {
  const wire = await getCurrentFuseWire(path.join(unpacked, 'Al-Muslim.exe'));
  assert.equal(wire.version, '1');
  for (const [option, enabled] of Object.entries({
    RunAsNode: false,
    EnableNodeOptionsEnvironmentVariable: false,
    EnableNodeCliInspectArguments: false,
    EnableEmbeddedAsarIntegrityValidation: true,
    OnlyLoadAppFromAsar: true,
    GrantFileProtocolExtraPrivileges: false,
  })) {
    assert.equal(String.fromCharCode(wire[FuseV1Options[option]]), enabled ? '1' : '0', option);
  }
  console.log('Verified six Electron security fuses');
}

async function verify() {
  assert.match(version, /^\d+\.\d+\.\d+(?:-rc\.\d+)?$/);
  const stem = 'Al-Muslim-' + version + '-win-x64';
  const installer = path.join(output, stem + '.exe');
  const bytes = fs.statSync(installer).size;
  assert.ok(bytes > 0);
  verifyArchive();
  await verifyFuses();
  const sbom = execSync('npm sbom --sbom-format=cyclonedx --package-lock-only', {
    cwd: root, maxBuffer: 16 * 1024 * 1024, windowsHide: true,
  });
  const inventory = JSON.parse(sbom);
  assert.equal(inventory.bomFormat, 'CycloneDX');
  assert.equal(inventory.metadata.component.version, version);
  assert.ok(inventory.components.length);
  fs.writeFileSync(path.join(output, stem + '.dependencies.cdx.json'), sbom);
  console.log('CycloneDX npm components', inventory.components.length);
  const hash = await digestFile(installer);
  fs.writeFileSync(installer + '.sha256', hash + '  ' + path.basename(installer) + '\n');
  console.log(installer, bytes, 'bytes', hash);
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
