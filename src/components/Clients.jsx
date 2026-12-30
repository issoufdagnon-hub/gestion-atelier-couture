import { useEffect, useState } from 'react';
import {
  lireClients, lireCommandes, lireRendezVous, marquerRappelEnvoye, modifierCommande,
  PAIEMENTS, STATUTS_COMMANDE,
} from '../db/repository.js';
import { correspond } from '../modules/texte.js';
import {
  lienWhatsApp, lienSms, messageRappel, messageRappelRecuperation, rappelDeLaCliente, resteAPayer,
} from '../modules/rappels.js';

const dateCourte = (ymd) => (ymd ? new Date(`${ymd.slice(0, 10)}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '');
const libelle = (liste, v) => liste.find((x) => x.valeur === v)?.libelle || v;

// Liste des clientes : ticket, récupération, paiement, et un rappel à envoyer
// à côté de chacune quand son rendez-vous ou sa récupération est dans 2 jours ou moins.
export default function Clients({ ouvrirFiche }) {
  const [clients, setClients] = useState(null);
  const [commandes, setCommandes] = useState([]);
  const [rdvs, setRdvs] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [erreur, setErreur] = useState('');

  const charger = async () => {
    const [c, cmd, r] = await Promise.all([lireClients(), lireCommandes(), lireRendezVous()]);
    setCommandes(cmd);
    setRdvs(r);
    setClients(c);
  };
  useEffect(() => { charger(); }, []);

  // Dernière commande de chaque cliente (les commandes sont triées de la plus récente à la plus ancienne).
  const derniere = (id) => commandes.find((c) => c.clientId === id) || null;

  const envoyerRappel = async (e, client, rappel, canal) => {
    e.stopPropagation();
    setErreur('');
    const texte = rappel.genre === 'rdv' ? messageRappel(client, rappel.rdv) : messageRappelRecuperation(client, rappel.commande);
    const lien = canal === 'whatsapp' ? lienWhatsApp(client.telephone, texte) : lienSms(client.telephone, texte);
    if (!lien) return setErreur(`Pas de numéro de téléphone pour ${client.nom}.`);
    if (canal === 'whatsapp') window.open(lien, '_blank');
    else window.location.href = lien;
    if (rappel.genre === 'rdv') await marquerRappelEnvoye(rappel.rdv.id, canal);
    else await modifierCommande(rappel.commande.id, { rappelRecuperation: { canal, dateHeure: new Date().toISOString() } });
    await charger();
  };

  if (!clients) return <p>Chargement…</p>;

  // Recherche par nom, téléphone ou numéro de ticket, sans accents ni espaces.
  const filtres = clients.filter((c) =>
    correspond(recherche, c.nom, c.telephone, ...commandes.filter((x) => x.clientId === c.id).map((x) => x.numeroDepot))
  );

  return (
    <section>
      <div className="barre">
        <input placeholder="Nom, téléphone ou ticket" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <button className="principal" onClick={() => ouvrirFiche('nouveau')}>+ Cliente</button>
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
      {filtres.length === 0 ? <p className="vide">{recherche ? 'Aucune cliente trouvée.' : 'Aucune cliente.'}</p> : (
        <ul className="liste">
          {filtres.map((c) => {
            const cmd = derniere(c.id);
            const rappel = rappelDeLaCliente(c.id, rdvs, commandes);
            const reste = cmd ? resteAPayer(cmd) : 0;
            const sansMesures = !Object.values(c.mesures || {}).some((v) => v);
            return (
              <li key={c.id} className="ligne-cliquable" onClick={() => ouvrirFiche(c.id)}>
                <div className="ligne-titre">
                  <strong>{c.nom}</strong>
                  {cmd && <span className="ticket-petit">{cmd.numeroDepot}</span>}
                </div>
                <span>{c.telephone}</span>
                {cmd && (
                  <span className="petit">
                    {cmd.vetement || 'Habit'} · {libelle(STATUTS_COMMANDE, cmd.statut)}
                    {cmd.echeance ? ` · récupération ${dateCourte(cmd.echeance)}` : ''}
                    {' · '}{libelle(PAIEMENTS, cmd.paiement || 'non_paye')}
                    {reste > 0 && cmd.paiement !== 'non_paye' ? ` (reste ${reste.toLocaleString('fr-FR')} FCFA)` : ''}
                  </span>
                )}
                {sansMesures && <em className="alerte-texte">mesures manquantes</em>}
                {rappel && (
                  <div className="rappel" onClick={(e) => e.stopPropagation()}>
                    <span>
                      Rappel : {rappel.genre === 'rdv' ? 'rendez-vous' : 'récupération'} le {dateCourte(rappel.date)}
                    </span>
                    <div className="statuts">
                      <button onClick={(e) => envoyerRappel(e, c, rappel, 'whatsapp')}>WhatsApp</button>
                      <button onClick={(e) => envoyerRappel(e, c, rappel, 'sms')}>SMS</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
