// photos.js : réduit une photo avant de la garder dans le téléphone.
// Une photo d'appareil fait souvent 3 à 5 Mo ; réduite à 1280 pixels de côté
// en JPEG, elle pèse environ 100 à 250 Ko, ce qui garde la base et les
// sauvegardes légères.

export const COTE_MAX = 1280;
export const QUALITE = 0.7;

function chargerImage(fichier) {
  return new Promise((ok, echec) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); echec(new Error("Cette image n'a pas pu être ouverte.")); };
    img.src = url;
  });
}

export async function reduirePhoto(fichier, coteMax = COTE_MAX, qualite = QUALITE) {
  if (!fichier || !fichier.type?.startsWith('image/')) throw new Error('Choisis une image.');
  const img = await chargerImage(fichier);
  const echelle = Math.min(1, coteMax / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const largeur = Math.max(1, Math.round((img.naturalWidth || img.width) * echelle));
  const hauteur = Math.max(1, Math.round((img.naturalHeight || img.height) * echelle));
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext('2d');
  ctx.fillStyle = '#fff'; // fond blanc pour les images transparentes
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.drawImage(img, 0, 0, largeur, hauteur);
  return toile.toDataURL('image/jpeg', qualite);
}

// Taille approximative d'une image gardée, en Ko.
export function tailleKo(dataUrl = '') {
  return Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4 / 1024);
}
