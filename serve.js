// Servidor estático para probar en local: node serve.js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
createServer(async (req, res) => {
  try {
    const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!path.startsWith(root) || path.includes(`${sep}.`)) throw new Error('fuera');
    const file = path.endsWith(sep) ? join(path, 'index.html') : path;
    const body = await readFile(file);
    res.writeHead(200, { 'cache-control': 'no-store', 'content-type': `${types[extname(file)] || 'application/octet-stream'}; charset=utf-8` });
    res.end(body);
  } catch { res.writeHead(404); res.end('No encontrado'); }
}).listen(8137, '127.0.0.1', () => console.log('http://localhost:8137'));
