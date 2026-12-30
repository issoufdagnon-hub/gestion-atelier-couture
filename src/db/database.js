// database.js : structure de la base IndexedDB de l'atelier de couture.
// Le noyau (clients, commandes, rendez-vous) est stable. Les modules ajoutent
// de nouveaux champs ou de nouveaux magasins sans casser l'existant.
//
// POUR CHANGER LA STRUCTURE PLUS TARD :
// 1. augmenter VERSION_BASE (1 -> 2),
// 2. ajouter un bloc « if (ancienneVersion < 2) { ... } » à la fin de upgrade(),
// 3. ne jamais modifier les blocs déjà publiés : ils ne tournent qu'une fois
//    sur chaque téléphone, et les recréer ferait planter l'appli.
import { openDB } from 'idb';

export const NOM_BASE = 'gestion-atelier-couture';
export const VERSION_BASE = 2;
export const MAGASINS = ['clients', 'commandes', 'rendezVous', 'journal', 'parametres', 'photos'];

let connexion = null;

export function ouvrirBase() {
  if (!connexion) {
    connexion = openDB(NOM_BASE, VERSION_BASE, {
      upgrade(db, ancienneVersion) {
        if (ancienneVersion < 1) {
          // Clients : identité et mesures actuelles (champ "mesures").
          const clients = db.createObjectStore('clients', { keyPath: 'id' });
          clients.createIndex('nom', 'nom');

          // Commandes : un vêtement déposé, avec son numéro de dépôt, son statut et son modèle.
          const commandes = db.createObjectStore('commandes', { keyPath: 'id' });
          commandes.createIndex('clientId', 'clientId');
          commandes.createIndex('statut', 'statut');
          commandes.createIndex('numeroDepot', 'numeroDepot', { unique: true });

          // Rendez-vous : prise de mesures, essayage, retrait.
          const rendezVous = db.createObjectStore('rendezVous', { keyPath: 'id' });
          rendezVous.createIndex('dateHeure', 'dateHeure');
          rendezVous.createIndex('clientId', 'clientId');

          // Journal : chaque création ou modification, pour retrouver qui a changé quoi.
          const journal = db.createObjectStore('journal', { keyPath: 'id' });
          journal.createIndex('dateHeure', 'dateHeure');

          // Paramètres : compteurs et réglages de l'atelier.
          db.createObjectStore('parametres', { keyPath: 'cle' });
        }
        if (ancienneVersion < 2) {
          // Photos : modèle demandé et tissu de chaque dépôt, gardées à part
          // pour que la liste des commandes reste rapide à charger.
          db.createObjectStore('photos', { keyPath: 'id' });
        }
        // Prochaine version : if (ancienneVersion < 3) { ... }
      },
      // Une nouvelle version de l'appli est ouverte ailleurs : on libère la base
      // pour qu'elle puisse se mettre à jour, puis on recharge la page.
      blocking() {
        connexion?.then((db) => db.close());
        connexion = null;
        if (typeof location !== 'undefined') location.reload();
      },
      terminated() {
        connexion = null;
      },
    }).catch((err) => {
      connexion = null;
      throw err;
    });
  }
  return connexion;
}

// Demande au téléphone de ne pas effacer la base quand la mémoire est pleine.
export async function demanderStockagePersistant() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* navigateur sans cette fonction : on continue */
  }
  return false;
}
