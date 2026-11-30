// Petit serveur local : npm start puis http://localhost:8000
// (l'appli est découpée en modules JavaScript, que les navigateurs refusent d'ouvrir en file://).
// Les tests navigateur l'importent (tests/serveur.mjs) pour servir l'appli dans leur propre processus.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

/** Répond avec un fichier du dépôt (jamais en dehors). @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res */
export async function handler(req, res) {
  const path = normalize(decodeURIComponent(new URL(req.url || '/', 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'x-kevoyage': '1' }).end(body);
  } catch { res.writeHead(404).end('introuvable'); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const PORT = Number(process.env.PORT || 8000);
  createServer(handler).listen(PORT, () => console.log(`KEVOYAGE : http://localhost:${PORT}`));
}
