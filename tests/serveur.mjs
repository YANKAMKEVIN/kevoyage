// Serveur des tests navigateur, dans le processus du test : port pris au hasard entre 5200 et 5999
// (machine partagée), nouveau tirage si le port est occupé, et vérification que la page servie est bien Kevoyage.
// Jamais de serveur existant réutilisé : si l'écoute échoue, on n'ouvre pas la page d'un autre projet.
import { createServer } from 'node:http';
import { handler } from '../tools/serve.mjs';

/** @returns {Promise<{port:number, url:string, close:()=>Promise<void>}>} */
export async function startServer(page = 'index.html') {
  for (let essai = 0; essai < 40; essai++) {
    const port = 5200 + Math.floor(Math.random() * 800);
    const server = createServer(handler);
    const ok = await new Promise(res => {
      server.once('error', () => res(false));
      server.listen(port, '127.0.0.1', () => res(true));
    });
    if (!ok) continue;
    const url = `http://127.0.0.1:${port}/${page}`;
    const r = await fetch(url);
    const html = await r.text();
    if (r.headers.get('x-kevoyage') !== '1' || !html.includes('<title>Kevoyage</title>')) {
      server.close();
      throw new Error(`la page servie sur le port ${port} n'est pas Kevoyage`);
    }
    return { port, url, close: () => new Promise(res => { server.closeAllConnections?.(); server.close(() => res()); }) };
  }
  throw new Error('aucun port libre entre 5200 et 5999');
}
