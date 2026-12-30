import { useEffect, useState } from 'react';
import { lireClients, lireCommandes, lireRendezVous, lireJournal, STATUTS_COMMANDE } from '../db/repository.js';
import { rendezVousARappeler } from '../modules/rappels.js';
import Sauvegarde from './Sauvegarde.jsx';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

export default function Accueil({ allerA, ouvrirFiche }) {
  const [donnees, setDonnees] = useState(null);
  const [rafraichir, setRafraichir] = useState(0);

  useEffect(() => {
    (async () => {
      const [clients, commandes, rdv, journal] = await Promise.all([
        lireClients(), lireCommandes(), lireRendezVous(), lireJournal(8),
      ]);
      const jour = aujourdhui();
      setDonnees({
        nbClients: clients.length,
        enRetard: commandes.filter((c) => c.statut !== 'livre' && c.echeance && c.echeance < jour),
        pretsALivrer: commandes.filter((c) => c.statut === 'pret'),
        rdvDuJour: rdv.filter((r) => r.statut === 'prevu' && r.dateHeure.slice(0, 10) === jour),
        rappelsAFaire: rendezVousARappeler(rdv),
        journal,
      });
    })();
  }, [rafraichir]);

  if (!donnees) return <p>Chargement…</p>;

  const libelleStatut = (v) => STATUTS_COMMANDE.find((s) => s.valeur === v)?.libelle || v;

  return (
    <section>
      <div className="cartes">
        <div className="carte"><span>{donnees.nbClients}</span>Clients</div>
        <div className="carte alerte"><span>{donnees.enRetard.length}</span>En retard</div>
        <div className="carte"><span>{donnees.pretsALivrer.length}</span>Prêts à livrer</div>
        <div className="carte"><span>{donnees.rdvDuJour.length}</span>RDV aujourd'hui</div>
      </div>

      <h2>Rappels à envoyer (24 h)</h2>
      {donnees.rappelsAFaire.length === 0 ? <p className="vide">Aucun rappel à envoyer.</p> : (
        <ul className="liste">
          {donnees.rappelsAFaire.map((r) => (
            <li key={r.id}>
              <span>{new Date(r.dateHeure).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} · {r.motif || 'Rendez-vous'}</span>
              <button className="principal" onClick={() => allerA && allerA('rdv')}>Ouvrir les rendez-vous</button>
            </li>
          ))}
        </ul>
      )}

      <h2>Commandes en retard</h2>
      {donnees.enRetard.length === 0 ? <p className="vide">Aucune.</p> : (
        <ul className="liste">
          {donnees.enRetard.map((c) => (
            <li key={c.id} className="ligne-cliquable" onClick={() => ouvrirFiche?.(c.clientId)}><strong>{c.numeroDepot}</strong> · {c.vetement} · récupération prévue le {c.echeance} · {libelleStatut(c.statut)}</li>
          ))}
        </ul>
      )}

      <h2>Rendez-vous du jour</h2>
      {donnees.rdvDuJour.length === 0 ? <p className="vide">Aucun.</p> : (
        <ul className="liste">
          {donnees.rdvDuJour.map((r) => (
            <li key={r.id}>{new Date(r.dateHeure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · {r.motif || 'Rendez-vous'}</li>
          ))}
        </ul>
      )}

      <Sauvegarde apresRestauration={() => setRafraichir((n) => n + 1)} />

      <h2>Dernières actions</h2>
      <ul className="liste petit">
        {donnees.journal.map((j) => (
          <li key={j.id}>{new Date(j.dateHeure).toLocaleString('fr-FR')} · {j.action} {j.entite} · {j.detail}</li>
        ))}
      </ul>
    </section>
  );
}
