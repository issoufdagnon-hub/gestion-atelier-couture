// repository.js : lecture et écriture des données de l'atelier.
import { ouvrirBase, MAGASINS, NOM_BASE, VERSION_BASE } from './database.js';

export const STATUTS_COMMANDE = [
  { valeur: 'recu', libelle: 'Reçu' },
  { valeur: 'en_cours', libelle: 'En cours' },
  { valeur: 'pret', libelle: 'Prêt' },
  { valeur: 'livre', libelle: 'Livré' },
];

// Paiement d'une commande.
export const PAIEMENTS = [
  { valeur: 'non_paye', libelle: 'Non payé' },
  { valeur: 'avance', libelle: 'Avance' },
  { valeur: 'paye', libelle: 'Payé' },
];

export const MESURES = [
  { cle: 'tourPoitrine', libelle: 'Tour de poitrine' },
  { cle: 'tourTaille', libelle: 'Tour de taille' },
  { cle: 'tourHanches', libelle: 'Tour de hanches' },
  { cle: 'longueur', libelle: 'Longueur' },
  { cle: 'epaule', libelle: 'Épaule' },
  { cle: 'manche', libelle: 'Manche' },
  { cle: 'entrejambe', libelle: 'Entrejambe' },
];

const maintenant = () => new Date().toISOString();

// Journal : chaque action importante est enregistrée, dans la même transaction.
async function journaliser(tx, action, entite, entiteId, detail = '') {
  await tx.objectStore('journal').add({
    id: crypto.randomUUID(),
    dateHeure: maintenant(),
    action,
    entite,
    entiteId,
    detail,
  });
}

// Numéro de dépôt lisible et unique, du type D-261230-0012.
// Le dernier nombre vient d'un compteur gardé dans la base (jamais deux fois le même).
async function nouveauNumeroDepot(tx) {
  const parametres = tx.objectStore('parametres');
  const index = tx.objectStore('commandes').index('numeroDepot');
  const d = new Date();
  const date = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  let compteur = ((await parametres.get('compteurDepot'))?.valeur || 0) + 1;
  let numero = `D-${date}-${String(compteur).padStart(4, '0')}`;
  // Sécurité pour les anciens numéros tirés au hasard : on saute ceux déjà pris.
  while (await index.getKey(numero)) {
    compteur += 1;
    numero = `D-${date}-${String(compteur).padStart(4, '0')}`;
  }
  await parametres.put({ cle: 'compteurDepot', valeur: compteur });
  return numero;
}

// === CLIENTS ===

export async function lireClients() {
  const db = await ouvrirBase();
  const clients = await db.getAll('clients');
  return clients.filter((c) => c.actif !== false).sort((a, b) => a.nom.localeCompare(b.nom));
}

export async function ajouterClient({ nom, telephone = '', mesures = {}, notes = '' }) {
  const db = await ouvrirBase();
  const client = {
    id: crypto.randomUUID(),
    nom: nom.trim(),
    telephone: telephone.trim(),
    mesures,
    notes,
    dateCreation: maintenant(),
    actif: true,
  };
  const tx = db.transaction(['clients', 'journal'], 'readwrite');
  await tx.objectStore('clients').add(client);
  await journaliser(tx, 'creation', 'client', client.id, client.nom);
  await tx.done;
  return client;
}

export async function modifierClient(id, changements) {
  const db = await ouvrirBase();
  const tx = db.transaction(['clients', 'journal'], 'readwrite');
  const existant = await tx.objectStore('clients').get(id);
  if (!existant) throw new Error('Client introuvable.');
  const maj = { ...existant, ...changements, dateModification: maintenant() };
  await tx.objectStore('clients').put(maj);
  await journaliser(tx, 'modification', 'client', id, Object.keys(changements).join(', '));
  await tx.done;
  return maj;
}

// Supprime une cliente de la liste. Ses données restent dans la base et dans
// les sauvegardes (rien n'est effacé pour de bon), mais elle n'apparaît plus.
export async function supprimerClient(id) {
  return modifierClient(id, { actif: false, dateSuppression: maintenant() });
}

// === COMMANDES (dépôts de vêtements) ===

export async function lireCommandes() {
  const db = await ouvrirBase();
  const commandes = await db.getAll('commandes');
  return commandes.sort((a, b) => b.dateDepot.localeCompare(a.dateDepot));
}

export async function ajouterCommande({ clientId, vetement = '', modele = '', tissu = '', echeance = '', prix = 0, paiement = 'non_paye', avance = 0, notes = '', photoModele = '', photoTissu = '' }) {
  const db = await ouvrirBase();
  const tx = db.transaction(['commandes', 'journal', 'parametres', 'photos'], 'readwrite');
  // Chaque photo est gardée dans le magasin « photos » ; la commande garde son identifiant.
  const photos = {};
  for (const [genre, image] of [['modele', photoModele], ['tissu', photoTissu]]) {
    if (!image) continue;
    const id = crypto.randomUUID();
    await tx.objectStore('photos').add({ id, genre, image, dateCreation: maintenant() });
    photos[genre] = id;
  }
  const commande = {
    id: crypto.randomUUID(),
    numeroDepot: await nouveauNumeroDepot(tx),
    clientId,
    vetement: (vetement || '').trim(),
    modele: (modele || '').trim(),
    tissu: (tissu || '').trim(),
    photos,
    echeance,
    prix: Number(prix) || 0,
    paiement,
    avance: paiement === 'avance' ? Number(avance) || 0 : 0,
    statut: 'recu',
    notes,
    dateDepot: maintenant(),
    historiqueStatut: [{ statut: 'recu', dateHeure: maintenant() }],
  };
  await tx.objectStore('commandes').add(commande);
  await journaliser(tx, 'creation', 'commande', commande.id, commande.numeroDepot);
  await tx.done;
  return commande;
}

// Modifie une commande depuis la fiche cliente. photoModele / photoTissu :
// une nouvelle image (data URL) remplace l'ancienne, '' la retire, undefined n'y touche pas.
export async function modifierCommande(id, changements, { photoModele, photoTissu } = {}) {
  const db = await ouvrirBase();
  const tx = db.transaction(['commandes', 'journal', 'photos'], 'readwrite');
  const commande = await tx.objectStore('commandes').get(id);
  if (!commande) throw new Error('Commande introuvable.');
  const photos = { ...(commande.photos || {}) };
  for (const [genre, image] of [['modele', photoModele], ['tissu', photoTissu]]) {
    if (image === undefined) continue;
    const ancienne = photos[genre] ? await tx.objectStore('photos').get(photos[genre]) : null;
    if (ancienne && ancienne.image === image) continue;
    if (ancienne) await tx.objectStore('photos').delete(ancienne.id);
    delete photos[genre];
    if (image) {
      const idPhoto = crypto.randomUUID();
      await tx.objectStore('photos').add({ id: idPhoto, genre, image, dateCreation: maintenant() });
      photos[genre] = idPhoto;
    }
  }
  const maj = { ...commande, ...changements, photos, dateModification: maintenant() };
  if (maj.paiement !== 'avance') maj.avance = 0;
  maj.prix = Number(maj.prix) || 0;
  maj.avance = Number(maj.avance) || 0;
  if (changements.statut && changements.statut !== commande.statut) {
    maj.historiqueStatut = [...(commande.historiqueStatut || []), { statut: changements.statut, dateHeure: maintenant() }];
  }
  await tx.objectStore('commandes').put(maj);
  await journaliser(tx, 'modification', 'commande', id, commande.numeroDepot);
  await tx.done;
  return maj;
}

export async function changerStatutCommande(id, statut) {
  const db = await ouvrirBase();
  const tx = db.transaction(['commandes', 'journal'], 'readwrite');
  const commande = await tx.objectStore('commandes').get(id);
  if (!commande) throw new Error('Commande introuvable.');
  const maj = {
    ...commande,
    statut,
    historiqueStatut: [...(commande.historiqueStatut || []), { statut, dateHeure: maintenant() }],
  };
  await tx.objectStore('commandes').put(maj);
  await journaliser(tx, 'statut', 'commande', id, `${commande.numeroDepot} : ${statut}`);
  await tx.done;
  return maj;
}

export async function lirePhoto(id) {
  if (!id) return null;
  const db = await ouvrirBase();
  return (await db.get('photos', id))?.image || null;
}

// === RENDEZ-VOUS ===

export async function lireRendezVous() {
  const db = await ouvrirBase();
  const rdv = await db.getAll('rendezVous');
  return rdv.sort((a, b) => a.dateHeure.localeCompare(b.dateHeure));
}

export async function ajouterRendezVous({ clientId, dateHeure, motif = '' }) {
  const db = await ouvrirBase();
  const rdv = {
    id: crypto.randomUUID(),
    clientId,
    dateHeure,
    motif: motif.trim(),
    statut: 'prevu',
    dateCreation: maintenant(),
  };
  const tx = db.transaction(['rendezVous', 'journal'], 'readwrite');
  await tx.objectStore('rendezVous').add(rdv);
  await journaliser(tx, 'creation', 'rendezVous', rdv.id, dateHeure);
  await tx.done;
  return rdv;
}

export async function changerStatutRendezVous(id, statut) {
  const db = await ouvrirBase();
  const tx = db.transaction(['rendezVous', 'journal'], 'readwrite');
  const rdv = await tx.objectStore('rendezVous').get(id);
  if (!rdv) throw new Error('Rendez-vous introuvable.');
  const maj = { ...rdv, statut };
  await tx.objectStore('rendezVous').put(maj);
  await journaliser(tx, 'statut', 'rendezVous', id, statut);
  await tx.done;
  return maj;
}

// Enregistre qu'un rappel a été envoyé (le message part depuis le téléphone de l'utilisatrice).
export async function marquerRappelEnvoye(id, canal) {
  const db = await ouvrirBase();
  const tx = db.transaction(['rendezVous', 'journal'], 'readwrite');
  const rdv = await tx.objectStore('rendezVous').get(id);
  if (!rdv) throw new Error('Rendez-vous introuvable.');
  const maj = { ...rdv, rappelEnvoye: { canal, dateHeure: maintenant() } };
  await tx.objectStore('rendezVous').put(maj);
  await journaliser(tx, 'rappel', 'rendezVous', id, canal);
  await tx.done;
  return maj;
}

// === JOURNAL ===

export async function lireJournal(limite = 50) {
  const db = await ouvrirBase();
  const entrees = await db.getAll('journal');
  return entrees.sort((a, b) => b.dateHeure.localeCompare(a.dateHeure)).slice(0, limite);
}

// === SAUVEGARDE ===
// Toutes les données de l'atelier dans un seul fichier, à garder hors du téléphone
// (WhatsApp, Google Drive, e-mail). Permet de tout retrouver sur un autre téléphone.

export async function exporterDonnees() {
  const db = await ouvrirBase();
  const donnees = {};
  for (const magasin of MAGASINS) donnees[magasin] = await db.getAll(magasin);
  return {
    appli: NOM_BASE,
    versionBase: VERSION_BASE,
    dateSauvegarde: maintenant(),
    donnees,
  };
}

export async function noterSauvegarde() {
  const db = await ouvrirBase();
  await db.put('parametres', { cle: 'derniereSauvegarde', valeur: maintenant() });
}

export async function lireDerniereSauvegarde() {
  const db = await ouvrirBase();
  return (await db.get('parametres', 'derniereSauvegarde'))?.valeur || null;
}

// Remet les données d'une sauvegarde. Les fiches déjà présentes avec le même
// identifiant sont remplacées par celles de la sauvegarde ; les autres restent.
export async function restaurerDonnees(sauvegarde) {
  if (!sauvegarde || sauvegarde.appli !== NOM_BASE || typeof sauvegarde.donnees !== 'object') {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'appli Atelier couture.");
  }
  if ((sauvegarde.versionBase || 1) > VERSION_BASE) {
    throw new Error("Cette sauvegarde vient d'une version plus récente de l'appli. Mets l'appli à jour d'abord.");
  }
  const db = await ouvrirBase();
  const tx = db.transaction(MAGASINS, 'readwrite');
  const compte = {};
  for (const magasin of MAGASINS) {
    const lignes = Array.isArray(sauvegarde.donnees[magasin]) ? sauvegarde.donnees[magasin] : [];
    // Le compteur de dépôts ne doit jamais reculer, sinon un numéro pourrait revenir.
    for (const ligne of lignes) {
      if (magasin === 'parametres' && ligne.cle === 'compteurDepot') {
        const actuel = (await tx.objectStore('parametres').get('compteurDepot'))?.valeur || 0;
        if (actuel > (ligne.valeur || 0)) continue;
      }
      await tx.objectStore(magasin).put(ligne);
    }
    compte[magasin] = lignes.length;
  }
  await journaliser(tx, 'restauration', 'sauvegarde', '', `${compte.clients || 0} clients, ${compte.commandes || 0} commandes`);
  await tx.done;
  return compte;
}
