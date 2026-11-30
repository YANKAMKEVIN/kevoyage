# Kevoyage

Carnet de voyage animé dans le navigateur : les photos d'un voyage (date et lieu lus dans l'EXIF) deviennent une carte animée et un carnet HTML à partager. **Modules ES sans étape de construction**, JavaScript typé par `// @ts-check` + JSDoc (`tsc` strict), canvas 2D, d3 pour la carte, exifr pour l'EXIF. Publié sur GitHub Pages depuis la racine de `main` (chemins relatifs, aucun build).

Kevin décide du produit : ne pas changer ce que voit le voyageur (regroupement en étapes, seuils, textes, choix pour les photos sans date) sans son accord, sauf bug avéré décrit dans le commit.

## Règles

1. Une tâche n'est finie que si `npm test` est vert (types, unitaires, fumée, parcours complet, accessibilité, robustesse, charge). Avant une fusion, la CI GitHub (« CI Kevoyage ») doit être verte.
2. Fichiers courts, une responsabilité chacun (le plus gros module fait ~200 lignes) ; la logique sans DOM (`trip.js`, `geo.js`, `temps.js`, `meta.js`, `store.js`, `carnet.js`, `fmt.js`) est testée sous Node dans `tests/unit/`.
3. **Sauvegarde** (IndexedDB, `src/idb.js`, `src/store.js`) : deux numéros. Changer le format du voyage incrémente `SAVE_VERSION` et ajoute une étape à `migrate()` ; changer le schéma de la base incrémente `DB_VERSION` avec une montée sans perte. Toujours un test (fake-indexeddb sous Node, et la base de la version précédente rouverte dans `npm run robustesse`). Un voyage abîmé est mis de côté (`courant.abimee`), jamais relu à moitié ni écrasé en silence ; un échec de sauvegarde est dit au voyageur.
4. Le **carnet téléchargé** embarque tous les modules en un seul script (`src/bundle.js`) : un module ajouté doit marcher hors ligne, sans serveur (`npm run partie` ouvre le carnet en `file://`, réseau coupé sauf les polices).
5. **Perf mobile** : rien n'est redessiné à l'arrêt, la boucle s'arrête quand l'onglet est caché, DPR plafonné à 2, photos réduites à 1000 px, miniatures faites seulement pour les photos montrées. `npm run robustesse` et `npm run charge` (3000 photos) le vérifient.
6. **Clavier et doigt** : chaque commande s'atteint avec Tab et a un contour de focus visible ; Espace lit ou arrête, les flèches changent d'étape ; cibles d'au moins 44 px au doigt. Tout nouveau bouton est ajouté à `npm run acces`.
7. Fuseaux : l'ordre du voyage suit l'instant réel, l'affichage suit l'heure **vécue sur place** (`src/temps.js`) ; jamais le fuseau du navigateur (les tests tournent exprès à New York et à Paris).
8. Machine partagée : les tests navigateur servent l'appli dans leur propre processus (`tests/serveur.mjs`, port au hasard entre 5200 et 5999, page vérifiée) ; jamais de serveur existant réutilisé.
9. Ne jamais désactiver ni sauter un test pour obtenir du vert. Commits petits, en français. La version (`package.json` et `src/dom.js`, vérifiée par un test) augmente à chaque PR.

## Commandes

```bash
npm ci
npm start              # http://localhost:8000
npm test               # tout
npm run types          # tsc strict sur src/
npm run unit           # tests Node (node:test)
npm run smoke          # fumée : ordinateur, iPhone SE, Pixel 7
npm run partie         # parcours complet : démo, import, rechargement, carnet hors ligne
npm run acces          # clavier, lecteurs d'écran, au doigt
npm run robustesse     # vitesse, onglet caché, stockage plein/privé, base de la 1.2, 300 photos
npm run charge         # 3000 photos : import, mémoire, sauvegarde, rechargement
```

`window.__kv` expose l'état aux tests (`etat`, `ingest`, `keep`, `keepStatus`, `restore`).

## Arborescence

```
index.html, style.css      page et styles (le carnet réutilise la même page en lecture seule)
src/main.js                démarrage          src/state.js   état partagé
src/trip.js, geo.js        étapes, trajets, séquence animée, résumé (sans DOM)
src/temps.js, meta.js      heures vécues sur place, lecture EXIF
src/store.js, idb.js, keep.js   format versionné, IndexedDB par paquets, sauvegarde
src/map.js, hud.js, playback.js, thumbs.js   carte, panneau, lecture et clavier, miniatures
src/photos.js, demo.js     import, démo du Japon
src/exporter.js, carnet.js, bundle.js   carnet téléchargé
tests/unit/                Node            tests/*.mjs   Chromium (Playwright)
```
