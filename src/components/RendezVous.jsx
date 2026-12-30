import { useEffect, useState } from 'react';
import {
  lireClients, lireRendezVous, ajouterRendezVous, changerStatutRendezVous, marquerRappelEnvoye,
} from '../db/repository.js';
import { messageRappel, lienWhatsApp, lienSms } from '../modules/rappels.js';

const vide = { clientId: '', date: '', heure: '', motif: '' };

export default function RendezVous() {
  const [clients, setClients] = useState([]);
  const [rdv, setRdv] = useState([]);
  const [formulaire, setFormulaire] = useState(vide);
  const [erreur, setErreur] = useState('');

  const charger = async () => {
    setClients(await lireClients());
    setRdv(await lireRendezVous());
  };
  useEffect(() => { charger(); }, []);

  const trouverClient = (id) => clients.find((c) => c.id === id);
  const nomClient = (id) => trouverClient(id)?.nom || '—';

  const enregistrer = async (e) => {
    e.preventDefault();
    if (!formulaire.clientId) return setErreur('Choisis un client.');
    if (!formulaire.date || !formulaire.heure) return setErreur('Indique la date et l\'heure.');
    try {
      await ajouterRendezVous({
        clientId: formulaire.clientId,
        dateHeure: `${formulaire.date}T${formulaire.heure}`,
        motif: formulaire.motif,
      });
      setFormulaire(vide);
      setErreur('');
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const changer = async (id, statut) => {
    await changerStatutRendezVous(id, statut);
    await charger();
  };

  // Ouvre WhatsApp ou SMS avec le message prêt, puis note l'envoi.
  const rappeler = async (r, canal) => {
    const client = trouverClient(r.clientId);
    if (!client) return;
    const message = messageRappel(client, r);
    const lien = canal === 'whatsapp' ? lienWhatsApp(client.telephone, message) : lienSms(client.telephone, message);
    if (!lien) return setErreur(`Pas de numéro de téléphone pour ${client.nom}.`);
    window.open(lien, '_blank');
    await marquerRappelEnvoye(r.id, canal);
    await charger();
  };

  const aVenir = rdv.filter((r) => r.statut === 'prevu');
  const passes = rdv.filter((r) => r.statut !== 'prevu').slice(-5).reverse();

  return (
    <section>
      <form className="formulaire" onSubmit={enregistrer}>
        <h2>Nouveau rendez-vous</h2>
        <label>Client
          <select value={formulaire.clientId} onChange={(e) => setFormulaire({ ...formulaire, clientId: e.target.value })}>
            <option value="">— choisir —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </label>
        <div className="grille-2">
          <label>Date
            <input type="date" value={formulaire.date} onChange={(e) => setFormulaire({ ...formulaire, date: e.target.value })} />
          </label>
          <label>Heure
            <input type="time" value={formulaire.heure} onChange={(e) => setFormulaire({ ...formulaire, heure: e.target.value })} />
          </label>
        </div>
        <label>Motif (prise de mesures, essayage, retrait…)
          <input value={formulaire.motif} onChange={(e) => setFormulaire({ ...formulaire, motif: e.target.value })} />
        </label>
        {erreur && <p className="erreur">{erreur}</p>}
        <button type="submit" className="principal">Ajouter</button>
      </form>

      <h2>À venir</h2>
      {aVenir.length === 0 ? <p className="vide">Aucun rendez-vous prévu.</p> : (
        <ul className="liste">
          {aVenir.map((r) => (
            <li key={r.id} className="commande">
              <div><strong>{new Date(r.dateHeure).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</strong> · {nomClient(r.clientId)}</div>
              {r.motif && <div className="petit">{r.motif}</div>}
              {r.rappelEnvoye && <div className="petit">Rappel envoyé par {r.rappelEnvoye.canal} le {new Date(r.rappelEnvoye.dateHeure).toLocaleDateString('fr-FR')}</div>}
              <div className="statuts">
                <button onClick={() => rappeler(r, 'whatsapp')}>Rappel WhatsApp</button>
                <button onClick={() => rappeler(r, 'sms')}>Rappel SMS</button>
              </div>
              <div className="statuts">
                <button onClick={() => changer(r.id, 'fait')}>Fait</button>
                <button onClick={() => changer(r.id, 'annule')}>Annulé</button>
                <button onClick={() => changer(r.id, 'absent')}>Client absent</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {passes.length > 0 && (
        <>
          <h2>Derniers traités</h2>
          <ul className="liste petit">
            {passes.map((r) => (
              <li key={r.id}>{new Date(r.dateHeure).toLocaleDateString('fr-FR')} · {nomClient(r.clientId)} · {r.statut}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
