// Réglages du test de fumée (tests/smoke.mjs) pour kevoyage
export default {
  start: ['#demo'], mustSee: ['#exp'], keys: ['ArrowRight','ArrowLeft'], mouse: true,
  minFps: 8,
  // commandes de lecture visibles en entier dès l'ouverture, sans défiler (avant, en paysage sur téléphone,
  // la carte faisait 420 px de haut pour un écran de 360 à 412 px : lecture et barre de position sous le bord)
  firstScreen: ['#play', '#scrub', '#speed'],
};
