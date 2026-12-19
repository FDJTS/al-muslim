// electron-builder invokes this hook on each binary, including the embedded NSIS uninstaller.
const { execFileSync } = require('node:child_process');

exports.sign = async function sign({ path, hash }) {
  if (process.platform !== 'win32' || hash !== 'sha256' || !process.env.SIGNTOOL_AZURE ||
      !process.env.AZURE_DLIB || !process.env.AZURE_METADATA) throw new Error('Invalid signing context');
  execFileSync(process.env.SIGNTOOL_AZURE, [
    'sign', '/fd', 'SHA256', '/tr', 'http://timestamp.acs.microsoft.com', '/td', 'SHA256',
    '/dlib', process.env.AZURE_DLIB, '/dmdf', process.env.AZURE_METADATA, path,
  ], { stdio:'inherit', windowsHide:true });
};
