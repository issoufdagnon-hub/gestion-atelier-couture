// repository.js : lecture et écriture des données de l'atelier.
import { ouvrirBase } from './database.js';

export const STATUTS_COMMANDE = [
  { valeur: 'recu', libelle: 'Reçu' },
  { valeur: 'en_cours', libelle: 'En cours' },
  { valeur: 'pret', libelle: 'Prêt' },
  { valeur: 'livre', libelle: 'Livré' },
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

// Génère un numéro de dépôt lisible, du type D-260630-0412.
function nouveauNumeroDepot() {
  const d = new Date();
  const aa = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const jj = String(d.getDate()).padStart(2, '0');
  const alea = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `D-${aa}${mm}${jj}-${alea}`;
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

// === COMMANDES (dépôts de vêtements) ===

export async function lireCommandes() {
  const db = await ouvrirBase();
  const commandes = await db.getAll('commandes');
  return commandes.sort((a, b) => b.dateDepot.localeCompare(a.dateDepot));
}

export async function ajouterCommande({ clientId, vetement, modele, tissu = '', echeance = '', prix = 0, notes = '' }) {
  const db = await ouvrirBase();
  const commande = {
    id: crypto.randomUUID(),
    numeroDepot: nouveauNumeroDepot(),
    clientId,
    vetement: vetement.trim(),
    modele: modele.trim(),
    tissu: tissu.trim(),
    referencePhoto: '',
    echeance,
    prix: Number(prix) || 0,
    statut: 'recu',
    notes,
    dateDepot: maintenant(),
    historiqueStatut: [{ statut: 'recu', dateHeure: maintenant() }],
  };
  const tx = db.transaction(['commandes', 'journal'], 'readwrite');
  await tx.objectStore('commandes').add(commande);
  await journaliser(tx, 'creation', 'commande', commande.id, commande.numeroDepot);
  await tx.done;
  return commande;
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
