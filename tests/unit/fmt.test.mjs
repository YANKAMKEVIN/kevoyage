// Textes du panneau : dates du voyage et résumé accordé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datesLine, plural, statsCells } from '../../src/fmt.js';

const w = (y, m, d, h = 12) => Date.UTC(y, m - 1, d, h);
const norm = s => s.replace(/ | /g, ' ');

test('dates : un seul jour, même année, deux années', () => {
  assert.equal(datesLine(w(2026, 6, 1, 9), w(2026, 6, 1, 22)), 'Le lun. 1 juin 2026');
  assert.equal(datesLine(w(2026, 5, 2), w(2026, 5, 12)), 'Du sam. 2 mai au mar. 12 mai 2026');
  assert.equal(datesLine(w(2025, 12, 28), w(2026, 1, 3)), 'Du dim. 28 décembre 2025 au sam. 3 janvier 2026', 'réveillon : l\'année de départ est écrite');
});

test('dates : heures murales lues en UTC, quel que soit le fuseau du navigateur', () => {
  // 23 h 30 et 0 h 30 sur place : deux jours, même si le navigateur est ailleurs
  assert.match(datesLine(w(2026, 6, 1, 23.5), w(2026, 6, 2, 0.5)), /^Du lun\. 1 juin au mar\. 2 juin 2026$/);
});

test('accords : 0 et 1 au singulier, 2 et plus au pluriel', () => {
  assert.equal(plural(0, 'étape'), 'étape');
  assert.equal(plural(1, 'photo'), 'photo');
  assert.equal(plural(2, 'jour'), 'jours');
  assert.equal(plural(3, 'pays', 'pays'), 'pays');
});

test('résumé : un voyage d\'une photo dit « 1 étape », « 1 photo », « 1 jour »', () => {
  const cells = statsCells({ days: 1, km: '0', isos: ['FR'] }, 1, 1);
  assert.deepEqual(cells.map(c => c[1]), ['jour', 'km parcourus', 'étape', 'photo', 'pays']);
  assert.deepEqual(cells.map(c => c[0]), ['1', '0', '1', '1', '1']);
});

test('résumé : grands nombres avec séparateur de milliers, pays au moins 1', () => {
  const cells = statsCells({ days: 3653, km: '9 722', isos: [] }, 2, 3000);
  assert.deepEqual(cells.map(c => norm(c[0])), ['3 653', '9 722', '2', '3 000', '1']);
  assert.deepEqual(cells.map(c => c[1]), ['jours', 'km parcourus', 'étapes', 'photos', 'pays']);
});
