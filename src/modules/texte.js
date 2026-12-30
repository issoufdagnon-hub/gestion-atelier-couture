// texte.js : outils de recherche tolérants (sans majuscules, sans accents, chiffres seuls).

// « Traoré » devient « traore » : on enlève les accents et les majuscules.
export function normaliser(texte = '') {
  return String(texte)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// « 76 12 34 56 » devient « 76123456 ».
export function chiffres(texte = '') {
  return String(texte).replace(/\D/g, '');
}

// Vrai si la recherche se trouve dans un des textes (nom, téléphone, numéro…).
// Les chiffres sont comparés sans espaces ni tirets, le reste sans accents.
export function correspond(recherche, ...champs) {
  const r = normaliser(recherche);
  if (!r) return true;
  const rChiffres = chiffres(recherche);
  return champs.some((champ) => {
    if (champ == null) return false;
    if (normaliser(champ).includes(r)) return true;
    return rChiffres.length > 0 && rChiffres === r.replace(/[\s\-.]/g, '') && chiffres(champ).includes(rChiffres);
  });
}
