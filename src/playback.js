// @ts-check
/** Lecture, pause, vitesse, barre de défilement, clavier. */
import { $, VIEWER } from './dom.js';
import { etat } from './state.js';
import { draw } from './map.js';
import { fitTitle } from './hud.js';
import { keepSoon } from './keep.js';

/* ---------- playback ---------- */
const pico = $('pico');
export function setPlay(on) {
  etat.playing = on && etat.stops.length > 0;
  if (etat.playing && etat.t >= etat.T - 0.01) etat.t = 0;
  pico.setAttribute('d', etat.playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 3l12 7-12 7z');
  $('play').setAttribute('aria-label', etat.playing ? 'Pause' : 'Lecture');
  etat.last = performance.now();
}
/** Image suivante : n'avance et ne redessine que pendant la lecture (à l'arrêt, chaque action redessine elle-même),
 * et s'arrête complètement quand l'onglet est caché. @param {number} now */
export function loop(now) {
  etat.raf = 0;
  if (document.hidden) return;
  const dt = Math.min(0.1, (now - etat.last) / 1000); etat.last = now;
  if (etat.playing) {
    etat.t += dt * etat.speed; if (etat.t >= etat.T) { etat.t = etat.T; setPlay(false); }
    draw(); etat.frames++;
  }
  etat.raf = requestAnimationFrame(loop);
}
/** Lance la boucle si elle ne tourne pas. */
export function startLoop() {
  if (etat.raf || document.hidden) return;
  etat.last = performance.now();
  etat.raf = requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (etat.raf) cancelAnimationFrame(etat.raf); etat.raf = 0; }
  else { startLoop(); draw(); }
});
$('play').addEventListener('click', () => setPlay(!etat.playing));
$('speed').addEventListener('click', () => { etat.speed = etat.speed === 1 ? 2 : etat.speed === 2 ? 4 : 1; $('speed').textContent = '×' + etat.speed; $('speed').setAttribute('aria-label', 'Vitesse ×' + etat.speed); });
$('scrub').addEventListener('input', e => { etat.t = /** @type {any} */ (e.target).value / 1000 * etat.T; etat.hash = null; draw(); });
document.addEventListener('keydown', e => {
  const tg = /** @type {any} */ (e.target);
  if (tg.tagName === 'INPUT' && tg.type !== 'range') return;
  if (e.code === 'Space' && tg.tagName !== 'BUTTON') { e.preventDefault(); setPlay(!etat.playing); }
  // flèches : étape précédente ou suivante (le curseur de position garde ses flèches à lui)
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && tg.tagName !== 'INPUT' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault(); jumpStop(e.key === 'ArrowRight' ? 1 : -1);
  }
});
/** Va au début de l'étape suivante (dir 1) ou précédente (dir -1). Au milieu d'une étape, « précédente » revient d'abord à son début. @param {1|-1} dir */
export function jumpStop(dir) {
  const stays = etat.seq.filter(q => q.kind === 'stay');
  if (!stays.length) return;
  let cur = -1;
  for (let i = 0; i < stays.length; i++) if (stays[i].t0 <= etat.t + 0.005) cur = i;
  let to;
  if (dir > 0) to = Math.min(stays.length - 1, cur + 1);
  else to = cur >= 0 && etat.t - stays[cur].t0 > 0.6 ? cur : Math.max(0, cur - 1);
  etat.t = stays[to].t0 + 0.01; etat.hash = null; draw();
}
$('title').addEventListener('input', () => { etat.hash = null; fitTitle(); $('title').dataset.auto = ''; keepSoon(); });
if (VIEWER) $('title').readOnly = true;
