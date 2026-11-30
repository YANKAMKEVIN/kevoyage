// @ts-check
/** Formats de dates et de nombres en français, noms de pays. */
import { etat } from './state.js';
import { wallDay } from './temps.js';

// Les dates s'affichent depuis l'heure murale (heure vécue sur place, écrite en UTC, voir temps.js) : fuseau UTC ici.
const UTC = 'UTC';
export const fmtDay = new Intl.DateTimeFormat('fr-FR', {weekday: 'short', day: 'numeric', month: 'long', timeZone: UTC});
export const fmtHour = new Intl.DateTimeFormat('fr-FR', {hour: '2-digit', minute: '2-digit', timeZone: UTC});
export const fmtMonth = new Intl.DateTimeFormat('fr-FR', {month: 'long', year: 'numeric', timeZone: UTC});
export const fmtShort = new Intl.DateTimeFormat('fr-FR', {day: 'numeric', month: 'short', timeZone: UTC});
try { const dn = new Intl.DisplayNames(['fr'], {type: 'region'}); etat.regionName = iso => { try { return dn.of(iso) || iso; } catch (e) { return iso; } }; } catch (e) {}
export const nf = new Intl.NumberFormat('fr-FR');

/** « 1 étape », « 2 étapes ». @param {number} n @param {string} one @param {string} [many] */
export const plural = (n, one, many = one + 's') => (Math.abs(n) >= 2 ? many : one);

/** Dates du voyage d'après les heures murales de la première et de la dernière photo :
 * un seul jour (« Le lun. 1 juin 2026 »), une même année (« Du … au … 2026 »), ou à cheval sur deux années.
 * @param {number} w0 @param {number} w1 */
export function datesLine(w0, w1) {
  const y0 = new Date(w0).getUTCFullYear(), y1 = new Date(w1).getUTCFullYear();
  if (wallDay(w0) === wallDay(w1)) return 'Le ' + fmtDay.format(w0) + ' ' + y1;
  if (y0 === y1) return 'Du ' + fmtDay.format(w0) + ' au ' + fmtDay.format(w1) + ' ' + y1;
  return 'Du ' + fmtDay.format(w0) + ' ' + y0 + ' au ' + fmtDay.format(w1) + ' ' + y1;
}

/** Cases du résumé : valeur affichée et libellé accordé.
 * @param {{days:number,km:string,isos:string[]}} sm @param {number} nStops @param {number} nPhotos @returns {[string,string][]} */
export function statsCells(sm, nStops, nPhotos) {
  const nPays = sm.isos.length || 1;
  return [
    [nf.format(sm.days), plural(sm.days, 'jour')],
    [sm.km, 'km parcourus'],
    [nf.format(nStops), plural(nStops, 'étape')],
    [nf.format(nPhotos), plural(nPhotos, 'photo')],
    [nf.format(nPays), 'pays'],
  ];
}
