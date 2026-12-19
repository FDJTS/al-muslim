const { writeFile } = require('node:fs/promises');
const { realpathSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { publicKey } = require('./out/update.cjs');

// Guard the legacy glob dependency in the packaging toolchain (GHSA-c6wh-w8c3-cv3g).
// Check both the build paths and their resolved workspace/temp roots.
function checkBuildPaths(paths) {
  for (const path of paths) {
    if (/[{}]/.test(path)) throw new Error('Choose a build or temporary directory without braces');
  }
}

module.exports = async ({ appOutDir, outDir, packager }) => {
  const roots = [process.cwd(), __dirname, tmpdir()];
  checkBuildPaths([...roots, ...roots.map(path => realpathSync(path)),
    packager.appDir, appOutDir, outDir, packager.projectDir].filter(Boolean));
  // Only the public key goes inside the ASAR. Clear any stale key on an unsigned build.
  const key = process.env.DESKTOP_UPDATE_PUBLIC_KEY;
  const encoded = key ? publicKey(key).export({ type: 'spki', format: 'der' }).toString('base64') : '';
  await writeFile(join(__dirname, 'out', 'update-key.txt'), encoded);
};
module.exports.checkBuildPaths = checkBuildPaths;
