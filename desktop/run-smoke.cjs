// Clean up the isolated profile only after Chromium releases its file handles.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = fs.realpathSync(os.tmpdir());
const profile = fs.mkdtempSync(path.join(root, 'al-muslim-smoke-'));
try {
  const result = spawnSync(require('electron'), [path.join(__dirname, 'smoke.cjs'), profile], {
    stdio: 'inherit', windowsHide: true, timeout: process.env.DESKTOP_POWER_PROFILE === '1' ? 290_000 : 150_000,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (path.dirname(profile) === root && fs.realpathSync(profile) === profile &&
      /^al-muslim-smoke-[A-Za-z0-9]{6}$/.test(path.basename(profile))) {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6 });
  } else {
    throw new Error('Unexpected profile directory');
  }
}
