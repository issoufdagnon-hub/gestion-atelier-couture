// database.js : structure de la base IndexedDB de l'atelier de couture.
// Le noyau (clients, commandes, rendez-vous) est stable. Les modules ajoutent
// de nouveaux champs ou de nouveaux magasins sans casser l'existant.
import { openDB } from 'idb';

export const NOM_BASE = 'gestion-atelier-couture';
export const VERSION_BASE = 1;

export function ouvrirBase() {
  return openDB(NOM_BASE, VERSION_BASE, {
    upgrade(db) {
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
    },
  });
}
