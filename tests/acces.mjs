// Accessibilité et commandes, dans un vrai navigateur (Chromium) :
// noms accessibles, ordre de tabulation, focus visible, « Ajouter mes photos » au clavier, Espace et flèches,
// vitesse annoncée, double téléchargement du carnet, imports déposés pendant un import,
// puis au doigt sur iPhone SE (cibles de 44 px, étape touchée, bouton d'ajout).
// Lancer : npm run acces
import { chromium, devices } from 'playwright';
import { startServer } from './serveur.mjs';
import { mkdirSync } from 'node:fs';
import { withExif } from './exif.mjs';

const server = await startServer();
const URL = server.url;
const OUT = process.env.SMOKE_SHOTS || 'test-results';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${msg}`); if (!ok) fails.push(msg); };
const ready = page => page.waitForFunction(() => window.__kv && __kv.etat.ready, null, { timeout: 30000 });
const watch = page => { const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); return errs; };
/** Nom de l'étape montrée par le polaroïd, ou '' entre deux étapes. */
const shown = page => page.evaluate(() => document.getElementById('card').classList.contains('hide') ? '' : document.getElementById('cimg').alt);
/** Choix de fichier ouvert par l'action : l'écoute est posée à l'ouverture de la page (Chromium n'intercepte la boîte
 * de dialogue qu'une fois l'écoute active, sinon la première peut passer inaperçue). @param {any} page @param {() => Promise<any>} act */
async function chooser(page, act) {
  const n = page.__choosers.length;
  await act();
  for (let i = 0; i < 50 && page.__choosers.length === n; i++) await sleep(100);
  return page.__choosers[n] || null;
}
const listen = page => { page.__choosers = []; page.on('filechooser', fc => page.__choosers.push(fc)); };
const pause = page => page.evaluate(() => { if (__kv.etat.playing) document.getElementById('play').click(); });

/** Photos JPEG peintes dans le navigateur, avec EXIF. @param {{date:string,lat:number,lon:number}[]} exifs */
async function makePhotos(page, exifs, tag) {
  const b64s = await page.evaluate(n => Array.from({ length: n }, (_, i) => {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const g = cv.getContext('2d');
    g.fillStyle = `hsl(${i * 67 % 360},70%,55%)`; g.fillRect(0, 0, 320, 240);
    return cv.toDataURL('image/jpeg', .8).split(',')[1];
  }), exifs.length);
  return b64s.map((b, i) => ({ name: `${tag}-${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: withExif(Buffer.from(b, 'base64'), exifs[i]) }));
}

const browser = await chromium.launch();
try {
  // ---------- ordinateur : clavier ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const errs = watch(page); listen(page);
    await page.goto(URL); await ready(page);

    const noName = await page.evaluate(() => [...document.querySelectorAll('button, input:not([type=hidden]):not([hidden]), [tabindex="0"]')]
      .filter(el => el.checkVisibility())
      .filter(el => !(el.getAttribute('aria-label') || el.textContent?.trim() || /** @type {any} */ (el).labels?.length || el.querySelector('input[aria-label]')))
      .map(el => el.id || el.tagName));
    check(noName.length === 0, `chaque commande a un nom accessible (${noName.join(', ') || 'aucune sans nom'})`);

    // ordre de tabulation : tout ce qu'on peut faire à la souris se fait au clavier
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
    const seen = [];
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => { const a = document.activeElement; return a ? (a.id || (a.classList.contains('stop') ? 'stop' : a.tagName)) : ''; }));
    }
    const need = ['play', 'scrub', 'speed', 'title', 'add', 'demo', 'exp', 'stop', 'stop-0'];
    const missing = need.filter(id => !seen.includes(id));
    check(missing.length === 0, `tabulation : lecture, position, vitesse, titre, ajout, démo, carnet et étapes atteints (manque : ${missing.join(', ') || 'rien'})`);
    check(seen.indexOf('add') < seen.indexOf('demo'), 'tabulation : « Ajouter mes photos » vient avant « Voir la démo »');

    // focus visible sur chaque bouton atteint au clavier
    const noRing = [];
    for (const id of ['play', 'speed', 'add', 'demo', 'exp']) {
      await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
      for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(id => document.activeElement?.id === id, id)) break; }
      const ring = await page.evaluate(id => { const el = document.getElementById(id); if (!el) return false; const cs = getComputedStyle(el); return el === document.activeElement && el.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2; }, id);
      if (!ring) noRing.push(id);
    }
    check(noRing.length === 0, `contour de focus visible (au moins 2 px) sur lecture, vitesse, ajout, démo, carnet (sans : ${noRing.join(', ') || 'aucun'})`);

    // « Ajouter mes photos » s'ouvre au clavier (Entrée et Espace)
    await page.focus('#add');
    const fc1 = await chooser(page, () => page.keyboard.press('Enter'));
    check(!!fc1 && fc1.isMultiple(), '« Ajouter mes photos » : Entrée ouvre le choix de plusieurs photos');
    await page.focus('#add');
    const fc2 = await chooser(page, () => page.keyboard.press('Space'));
    check(!!fc2, '« Ajouter mes photos » : Espace ouvre aussi le choix des photos');

    // Espace : lecture / pause depuis la page
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
    await pause(page);
    await page.keyboard.press('Space');
    const on = await page.evaluate(() => __kv.etat.playing);
    await page.keyboard.press('Space');
    check(on && !(await page.evaluate(() => __kv.etat.playing)), 'Espace lance puis arrête la lecture');

    // flèches : étape suivante, précédente
    await page.evaluate(() => { __kv.etat.t = 0; __kv.etat.hash = null; });
    const names = await page.evaluate(() => __kv.etat.stops.map(s => s.name));
    await page.keyboard.press('ArrowRight'); const a1 = await shown(page);
    await page.keyboard.press('ArrowRight'); const a2 = await shown(page);
    await page.keyboard.press('ArrowLeft'); const a3 = await shown(page);
    check(a1 === names[0] && a2 === names[1] && a3 === names[0], `flèches : ${a1} → ${a2} → ${a3}`);
    for (let i = 0; i < names.length + 2; i++) await page.keyboard.press('ArrowRight');
    check(await shown(page) === names[names.length - 1], `flèche droite au bout : reste sur la dernière étape (${names[names.length - 1]})`);
    await page.evaluate(() => { const s = __kv.etat.seq.find(q => q.kind === 'stay' && q.s.i === 3); __kv.etat.t = s.t0 + 1.5; __kv.etat.hash = null; });
    await page.keyboard.press('ArrowLeft');
    check(await shown(page) === names[3] && await page.evaluate(() => { const s = __kv.etat.seq.find(q => q.kind === 'stay' && q.s.i === 3); return Math.abs(__kv.etat.t - s.t0) < 0.1; }), 'flèche gauche au milieu d\'une étape : revient à son début');
    await page.focus('#title');
    const tBefore = await page.evaluate(() => __kv.etat.t);
    await page.keyboard.press('ArrowLeft');
    check(await page.evaluate(t => __kv.etat.t === t, tBefore), 'flèches dans le titre : le curseur du texte bouge, pas le voyage');
    await page.focus('#scrub');
    await page.keyboard.press('ArrowRight');
    check(await page.evaluate(t => __kv.etat.t > t && __kv.etat.t - t < 1, tBefore), 'flèches sur la barre de position : petit pas, pas de saut d\'étape');

    // Entrée sur une étape de la liste
    await page.focus('.stop:nth-child(5)');
    await page.keyboard.press('Enter');
    check(await shown(page) === names[4], `Entrée sur l'étape 5 : polaroïd de ${names[4]}`);

    // vitesse annoncée aux lecteurs d'écran
    await page.click('#speed');
    check(await page.getAttribute('#speed', 'aria-label') === 'Vitesse ×2', 'vitesse annoncée : « Vitesse ×2 »');
    await page.click('#speed'); await page.click('#speed');
    check(await page.getAttribute('#speed', 'aria-label') === 'Vitesse ×1', 'vitesse annoncée : retour à « Vitesse ×1 »');

    // deux téléchargements du carnet de suite : le bouton retrouve son libellé
    const label = await page.innerText('#exp');
    const [d1] = await Promise.all([page.waitForEvent('download'), page.click('#exp')]);
    await page.waitForFunction(() => document.getElementById('exp').textContent === 'Carnet téléchargé');
    const [d2] = await Promise.all([page.waitForEvent('download'), page.click('#exp')]);
    await page.waitForFunction(() => document.getElementById('exp').textContent === 'Carnet téléchargé');
    check(!!d1 && !!d2, 'deux carnets téléchargés de suite');
    await sleep(3400);
    check(await page.innerText('#exp') === label, `après deux téléchargements, le bouton redit « ${label} » (lu : « ${await page.innerText('#exp')} »)`);

    // photos déposées pendant un import : elles attendent la fin du précédent
    await page.evaluate(() => {
      /** @type {any} */ (window).__busy = [];
      const n = document.getElementById('busyn');
      new MutationObserver(() => /** @type {any} */ (window).__busy.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true });
    });
    const lot1 = await makePhotos(page, [
      { date: '2026:06:01 10:30:00', lat: 38.7223, lon: -9.1393 }, { date: '2026:06:02 10:30:00', lat: 38.7223, lon: -9.1393 },
      { date: '2026:06:03 17:00:00', lat: 41.1579, lon: -8.6291 }, { date: '2026:06:04 17:00:00', lat: 41.1579, lon: -8.6291 },
    ], 'a');
    const lot2 = await makePhotos(page, [
      { date: '2026:06:05 20:00:00', lat: 40.4168, lon: -3.7038 }, { date: '2026:06:06 20:00:00', lat: 40.4168, lon: -3.7038 },
    ], 'b');
    await page.setInputFiles('#files', lot1);
    await page.setInputFiles('#files', lot2);
    await page.waitForFunction(() => __kv.etat.photos.length === 6 && !document.getElementById('busy').classList.contains('on'), null, { timeout: 60000 });
    const seq = await page.evaluate(() => /** @type {any} */ (window).__busy.filter(Boolean));
    const firstOf2 = seq.findIndex(s => / sur 2$/.test(s)), lastOf4 = seq.map(s => / sur 4$/.test(s)).lastIndexOf(true);
    check(firstOf2 > lastOf4 && lastOf4 >= 0, `deux imports de suite : le second attend la fin du premier (${seq.join(', ')})`);
    const st = await page.evaluate(() => ({ stops: __kv.etat.stops.map(s => s.name), ids: new Set(__kv.etat.photos.map(p => p.id)).size, demo: __kv.etat.isDemo }));
    check(!st.demo && st.ids === 6 && st.stops.length === 3, `les 6 photos des deux imports forment un seul voyage (${st.stops.join(', ')})`);
    // nom tapé puis « Voir la démo » aussitôt (avant la sauvegarde différée) : le nom est gardé
    check(await page.evaluate(() => __kv.keepStatus()) === 'ok', 'voyage des deux imports gardé');
    await page.fill('#stop-1', 'Porto, chez Ana');
    await page.click('#demo');
    await page.waitForFunction(() => __kv.etat.isDemo && __kv.etat.ready);
    await page.reload(); await ready(page);
    const back = await page.evaluate(() => ({ demo: __kv.etat.isDemo, stops: __kv.etat.stops.map(s => s.name) }));
    check(!back.demo && back.stops[1] === 'Porto, chez Ana', `nom tapé juste avant « Voir la démo » : retrouvé après rechargement (${back.stops.join(', ')})`);
    check(errs.length === 0, `aucune erreur (${errs.slice(0, 2).join(' | ')})`);
    await ctx.close();
  }

  // ---------- téléphone : au doigt ----------
  {
    const ctx = await browser.newContext({ ...devices['iPhone SE'] });
    const page = await ctx.newPage(); const errs = watch(page); listen(page);
    await page.goto(URL); await ready(page);
    const small = await page.evaluate(() => [...document.querySelectorAll('#play, #speed, #scrub, #add, #demo, #exp')]
      .map(el => { const r = el.getBoundingClientRect(); return { id: el.id, w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(r => r.w < 44 || r.h < 44));
    check(small.length === 0, `cibles d'au moins 44 × 44 px au doigt (trop petites : ${small.map(s => `${s.id} ${s.w}×${s.h}`).join(', ') || 'aucune'})`);
    const ctrl = await page.evaluate(() => Math.round(document.querySelector('.ctrl').getBoundingClientRect().height));
    check(ctrl <= 62, `la barre de commandes ne grandit pas (${ctrl} px)`);
    await pause(page);
    const names = await page.evaluate(() => __kv.etat.stops.map(s => s.name));
    await page.locator('.stop').nth(2).scrollIntoViewIfNeeded();
    await page.locator('.stop').nth(2).tap();
    check(await shown(page) === names[2], `étape 3 touchée du doigt : polaroïd de ${names[2]}`);
    // la barre de position se saisit au doigt, même un peu au-dessus de la piste
    await page.locator('#scrub').scrollIntoViewIfNeeded();
    const box = await page.locator('#scrub').boundingBox();
    const before = await page.evaluate(() => __kv.etat.t);
    if (box) await page.touchscreen.tap(box.x + box.width * 0.8, box.y + 6);
    const after = await page.evaluate(() => __kv.etat.t / __kv.etat.T);
    check(!!box && after > 0.6 && after !== before, `barre de position touchée à 6 px du bord haut : va à ${(after * 100).toFixed(0)} % du voyage`);
    await page.locator('#add').scrollIntoViewIfNeeded();
    const fc = await chooser(page, () => page.locator('#add').tap());
    check(!!fc, '« Ajouter mes photos » touché du doigt : choix des photos');
    await page.screenshot({ path: `${OUT}/acces-iphone.png` });
    check(errs.length === 0, `aucune erreur sur iPhone SE (${errs.slice(0, 2).join(' | ')})`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (fails.length) { console.log(`\n${fails.length} échec(s) :\n- ${fails.join('\n- ')}`); process.exit(1); }
console.log('\nAccessibilité et commandes : tout est bon.');
