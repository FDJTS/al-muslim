import { createServer } from 'node:http';
import { once } from 'node:events';
import { extname, join, relative, resolve, sep } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';

const contentTypes = {
  '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.txt':'text/plain',
  '.html':'text/html', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp',
  '.woff2':'font/woff2', '.webmanifest':'application/manifest+json', '.xml':'application/xml',
};

// Whitelist the actual build files, never interpolate a client URL into a file path.
// Loading both dist trees in advance makes a release switch atomic even on Windows.
export function loadSite(directory, prefix = '') {
  const root = resolve(directory);
  const files = new Map();
  for (const entry of readdirSync(root,{ recursive:true, withFileTypes:true })) {
    if (!entry.isFile() || !Object.hasOwn(contentTypes,extname(entry.name))) continue;
    const path = join(entry.parentPath,entry.name);
    const key = prefix+'/'+relative(root,path).split(sep).join('/');
    files.set(key,readFileSync(path));
  }
  if (!files.has(prefix+'/index.html')) throw new Error('Build the site first: '+root);
  return files;
}

export async function serveLocal(files) {
  const server = createServer((req, res) => {
    let path = req.url.split('?')[0];
    if (path.endsWith('/')) path += 'index.html';
    const data = files.get(path);
    if (!data || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': contentTypes[extname(path)],
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options':'nosniff',
    });
    res.end(data);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return {
    origin:`http://127.0.0.1:${server.address().port}`,
    deploy(next) { files = next; },
    close() { server.close(); server.closeAllConnections(); },
  };
}
