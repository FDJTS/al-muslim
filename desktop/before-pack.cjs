const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { publicKey } = require('./out/update.cjs');

module.exports = async () => {
  // Only the public key goes inside the ASAR. Clear any stale key on an unsigned build.
  const key = process.env.DESKTOP_UPDATE_PUBLIC_KEY;
  const encoded = key ? publicKey(key).export({ type: 'spki', format: 'der' }).toString('base64') : '';
  await writeFile(join(__dirname, 'out', 'update-key.txt'), encoded);
};
