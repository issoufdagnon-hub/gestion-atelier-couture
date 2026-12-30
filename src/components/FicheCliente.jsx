import { useEffect, useState } from 'react';
import {
  lireClients, lireCommandes, lireRendezVous, lirePhoto,
  ajouterClient, modifierClient, supprimerClient,
  ajouterCommande, modifierCommande, marquerRappelEnvoye,
  MESURES, PAIEMENTS, STATUTS_COMMANDE,
} from '../db/repository.js';
import {
  lienWhatsApp, lienSms, messageFacture, messageRappel, messageRappelRecuperation,
  rappelDeLaCliente, resteAPayer,
} from '../modules/rappels.js';
import ChampPhoto from './ChampPhoto.jsx';
import Miniature from './Miniature.jsx';

const CLIENT_VIDE = { nom: '', telephone: '', mesures: {}, notes: '' };
const COMMANDE_VIDE = {
  vetement: '', modele: '', prix: '', paiement: 'non_paye', avance: '', echeance: '', statut: 'recu',
  photoModele: '', photoTissu: '',
};

const dateCourte = (iso) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString('fr-FR') : '');
const fcfa = (n) => `${Number(n || 0).toLocaleString('fr-FR')} FCFA`;
const libelle = (liste, v) => liste.find((x) => x.valeur === v)?.libelle || v;

// Ouvre WhatsApp (nouvel onglet) ou l'appli SMS avec le message prêt.
function envoyer(canal, telephone, message) {
  const lien = canal === 'whatsapp' ? lienWhatsApp(telephone, message) : lienSms(telephone, message);
  if (!lien) return false;
  if (canal === 'whatsapp') window.open(lien, '_blank');
  else window.location.href = lien;
  return true;
}

// Fiche d'une cliente : identité, habit, mesures, modèle, prix et paiement, dates et ticket.
// id = 'nouveau' pour une nouvelle cliente.
export default function FicheCliente({ id, fermer }) {
  const nouvelle = id === 'nouveau';
  const [client, setClient] = useState(nouvelle ? CLIENT_VIDE : null);
  const [commandes, setCommandes] = useState([]);
  const [rdvs, setRdvs] = useState([]);
  const [edition, setEdition] = useState(nouvelle ? 'nouvelle' : null); // null, 'nouvelle', 'modifier', 'commande'
  const [formClient, setFormClient] = useState(CLIENT_VIDE);
  const [formCommande, setFormCommande] = useState(COMMANDE_VIDE);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [introuvable, setIntrouvable] = useState(false);

  const charger = async () => {
    if (nouvelle) return;
    const [clients, toutes, rendezVous] = await Promise.all([lireClients(), lireCommandes(), lireRendezVous()]);
    const c = clients.find((x) => x.id === id);
    if (!c) return setIntrouvable(true);
    setClient(c);
    setCommandes(toutes.filter((x) => x.clientId === id)); // plus récente en premier
    setRdvs(rendezVous);
  };
  useEffect(() => { charger(); }, [id]);

  const enCours = commandes[0] || null;
  const anciennes = commandes.slice(1);

  const ouvrirEdition = async (mode) => {
    setErreur(''); setMessage('');
    setFormClient({ ...CLIENT_VIDE, ...client, mesures: { ...(client?.mesures || {}) } });
    if (mode === 'modifier' && enCours) {
      const [photoModele, photoTissu] = await Promise.all([lirePhoto(enCours.photos?.modele), lirePhoto(enCours.photos?.tissu)]);
      setFormCommande({
        ...COMMANDE_VIDE, ...enCours,
        prix: enCours.prix ? String(enCours.prix) : '',
        avance: enCours.avance ? String(enCours.avance) : '',
        photoModele: photoModele || '', photoTissu: photoTissu || '',
      });
    } else {
      setFormCommande(COMMANDE_VIDE);
    }
    setEdition(mode === 'modifier' && !enCours ? 'commande' : mode);
  };

  useEffect(() => { if (nouvelle) { setFormClient(CLIENT_VIDE); setFormCommande(COMMANDE_VIDE); } }, [nouvelle]);

  const majClient = (champ, v) => setFormClient((f) => ({ ...f, [champ]: v }));
  const majMesure = (cle, v) => setFormClient((f) => ({ ...f, mesures: { ...f.mesures, [cle]: v } }));
  const majCommande = (champ, v) => setFormCommande((f) => ({ ...f, [champ]: v }));

  const enregistrer = async (e) => {
    e.preventDefault();
    setErreur('');
    if (!formClient.nom.trim()) return setErreur('Le nom est obligatoire.');
    if (formCommande.paiement === 'avance' && !(Number(formCommande.avance) > 0)) return setErreur("Indique le montant de l'avance.");
    if (formCommande.paiement === 'avance' && Number(formCommande.prix) > 0 && Number(formCommande.avance) > Number(formCommande.prix)) {
      return setErreur("L'avance est plus grande que le prix.");
    }
    const champsCommande = {
      vetement: formCommande.vetement.trim(),
      modele: formCommande.modele.trim(),
      prix: Number(formCommande.prix) || 0,
      paiement: formCommande.paiement,
      avance: Number(formCommande.avance) || 0,
      echeance: formCommande.echeance,
    };
    try {
      let clientId = id;
      if (edition === 'nouvelle') {
        const c = await ajouterClient(formClient);
        clientId = c.id;
      } else {
        await modifierClient(id, {
          nom: formClient.nom.trim(),
          telephone: formClient.telephone.trim(),
          mesures: formClient.mesures,
          notes: formClient.notes,
        });
      }
      if (edition === 'modifier' && enCours) {
        await modifierCommande(enCours.id, { ...champsCommande, statut: formCommande.statut },
          { photoModele: formCommande.photoModele, photoTissu: formCommande.photoTissu });
      } else {
        const cmd = await ajouterCommande({ clientId, ...champsCommande, photoModele: formCommande.photoModele, photoTissu: formCommande.photoTissu });
        setMessage(`Enregistré. Ticket : ${cmd.numeroDepot} (à écrire sur le ticket de la cliente).`);
      }
      if (edition === 'nouvelle') {
        // On remplace l'écran « nouvelle cliente » par sa fiche.
        window.history.replaceState({ vue: { ...(window.history.state?.vue || {}), onglet: 'clients', fiche: clientId } }, '');
        window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
        return;
      }
      await charger();
      setEdition(null);
    } catch (err) {
      setErreur(`Pas enregistré : ${err.message}`);
    }
  };

  const annulerEdition = () => {
    setErreur('');
    if (edition === 'nouvelle') return fermer();
    setEdition(null);
  };

  const supprimer = async () => {
    if (!window.confirm(`Supprimer ${client.nom} de la liste des clientes ? Ses données restent dans les sauvegardes.`)) return;
    await supprimerClient(id);
    fermer();
  };

  const changerStatut = async (statut) => {
    await modifierCommande(enCours.id, { statut });
    await charger();
  };

  const facture = (canal) => {
    setErreur(''); setMessage('');
    if (!envoyer(canal, client.telephone, messageFacture(client, enCours))) setErreur(`Pas de numéro de téléphone pour ${client.nom}.`);
  };

  const rappel = rappelDeLaCliente(id, rdvs, commandes);
  const envoyerRappel = async (canal) => {
    setErreur(''); setMessage('');
    const texte = rappel.genre === 'rdv' ? messageRappel(client, rappel.rdv) : messageRappelRecuperation(client, rappel.commande);
    if (!envoyer(canal, client.telephone, texte)) return setErreur(`Pas de numéro de téléphone pour ${client.nom}.`);
    if (rappel.genre === 'rdv') await marquerRappelEnvoye(rappel.rdv.id, canal);
    else await modifierCommande(rappel.commande.id, { rappelRecuperation: { canal, dateHeure: new Date().toISOString() } });
    await charger();
  };

  if (introuvable) return <p className="vide">Cette cliente n'existe plus. Utilise « Retour ».</p>;
  if (!client) return <p>Chargement…</p>;

  // === FORMULAIRE (nouvelle cliente, modification, nouvelle commande) ===
  if (edition) {
    const titre = edition === 'nouvelle' ? 'Nouvelle cliente' : edition === 'commande' ? `Nouvelle commande · ${client.nom}` : `Modifier · ${client.nom}`;
    return (
      <form className="formulaire" onSubmit={enregistrer}>
        <h2>{titre}</h2>
        {edition !== 'nouvelle' && (
          <p className="petit">
            Enregistrée le {dateCourte(client.dateCreation)}
            {edition === 'modifier' && enCours ? ` · Ticket ${enCours.numeroDepot}` : ' · Le ticket sera donné à l\'enregistrement'}
          </p>
        )}
        {edition === 'nouvelle' && <p className="petit">Date d'enregistrement : aujourd'hui. Le ticket est donné à l'enregistrement.</p>}

        <label>Nom
          <input value={formClient.nom} onChange={(e) => majClient('nom', e.target.value)} />
        </label>
        <label>Téléphone
          <input type="tel" value={formClient.telephone} onChange={(e) => majClient('telephone', e.target.value)} />
        </label>

        <h3>Habit</h3>
        <label>Habit (ex. robe, pantalon, boubou)
          <input value={formCommande.vetement} onChange={(e) => majCommande('vetement', e.target.value)} />
        </label>
        <ChampPhoto titre="Photo de l'habit" valeur={formCommande.photoTissu} onChange={(p) => majCommande('photoTissu', p)} />

        <h3>Mesures (en cm)</h3>
        <div className="grille-mesures">
          {MESURES.map((m) => (
            <label key={m.cle}>{m.libelle}
              <input inputMode="decimal" value={formClient.mesures[m.cle] ?? ''} onChange={(e) => majMesure(m.cle, e.target.value)} />
            </label>
          ))}
        </div>

        <h3>Modèle et notes</h3>
        <label>Modèle demandé
          <input value={formCommande.modele} onChange={(e) => majCommande('modele', e.target.value)} />
        </label>
        <ChampPhoto titre="Photo du modèle" importer valeur={formCommande.photoModele} onChange={(p) => majCommande('photoModele', p)} />
        <label>Notes (préférences, style, remarques)
          <textarea rows="3" value={formClient.notes} onChange={(e) => majClient('notes', e.target.value)} />
        </label>

        <h3>Prix et paiement</h3>
        <label>Prix (FCFA)
          <input inputMode="numeric" value={formCommande.prix} onChange={(e) => majCommande('prix', e.target.value.replace(/\D/g, ''))} />
        </label>
        <div className="statuts" role="radiogroup" aria-label="Paiement">
          {PAIEMENTS.map((p) => (
            <button
              type="button" key={p.valeur} role="radio" aria-checked={formCommande.paiement === p.valeur}
              className={formCommande.paiement === p.valeur ? 'actif' : ''}
              onClick={() => majCommande('paiement', p.valeur)}
            >
              {p.libelle}
            </button>
          ))}
        </div>
        {formCommande.paiement === 'avance' && (
          <label>Montant de l'avance (FCFA)
            <input inputMode="numeric" value={formCommande.avance} onChange={(e) => majCommande('avance', e.target.value.replace(/\D/g, ''))} />
          </label>
        )}
        {formCommande.paiement === 'avance' && Number(formCommande.prix) > 0 && (
          <p className="petit">Reste à payer : {fcfa(Math.max(0, Number(formCommande.prix) - (Number(formCommande.avance) || 0)))}</p>
        )}

        <h3>Récupération</h3>
        <label>Date de récupération
          <input type="date" value={formCommande.echeance} onChange={(e) => majCommande('echeance', e.target.value)} />
        </label>
        {edition === 'modifier' && enCours && (
          <label>État de l'habit
            <select value={formCommande.statut} onChange={(e) => majCommande('statut', e.target.value)}>
              {STATUTS_COMMANDE.map((s) => <option key={s.valeur} value={s.valeur}>{s.libelle}</option>)}
            </select>
          </label>
        )}

        {erreur && <p className="erreur">{erreur}</p>}
        <div className="actions">
          <button type="submit" className="principal">Enregistrer</button>
          <button type="button" onClick={annulerEdition}>Annuler</button>
        </div>
      </form>
    );
  }

  // === FICHE EN LECTURE ===
  const mesuresRemplies = MESURES.filter((m) => client.mesures?.[m.cle]);
  return (
    <section>
      {message && <p className="confirmation">{message}</p>}
      <div className="formulaire">
        <h2>{client.nom}</h2>
        <p className="petit">{client.telephone || 'Pas de téléphone'} · Enregistrée le {dateCourte(client.dateCreation)}</p>
        {enCours ? (
          <>
            <p className="ticket">Ticket <strong>{enCours.numeroDepot}</strong></p>
            <div className="statuts" aria-label="État de l'habit">
              {STATUTS_COMMANDE.map((s) => (
                <button key={s.valeur} className={enCours.statut === s.valeur ? 'actif' : ''} onClick={() => changerStatut(s.valeur)}>
                  {s.libelle}
                </button>
              ))}
            </div>
          </>
        ) : <p className="vide">Pas encore de commande.</p>}

        {rappel && (
          <div className="rappel">
            <p>
              <strong>Rappel à envoyer :</strong>{' '}
              {rappel.genre === 'rdv'
                ? `rendez-vous le ${new Date(rappel.rdv.dateHeure).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`
                : `récupération le ${dateCourte(rappel.date)}`}
            </p>
            <div className="statuts">
              <button onClick={() => envoyerRappel('whatsapp')}>Rappel WhatsApp</button>
              <button onClick={() => envoyerRappel('sms')}>Rappel SMS</button>
            </div>
          </div>
        )}

        {enCours && (
          <>
            <h3>Habit</h3>
            <p>{enCours.vetement || '—'}</p>
            {enCours.photos?.tissu && <div className="miniatures"><Miniature id={enCours.photos.tissu} titre="Habit" /></div>}
          </>
        )}

        <h3>Mesures (en cm)</h3>
        {mesuresRemplies.length === 0 ? <p className="alerte-texte">Mesures manquantes</p> : (
          <div className="grille-mesures lecture">
            {mesuresRemplies.map((m) => <p key={m.cle}><span className="petit">{m.libelle}</span><br />{client.mesures[m.cle]}</p>)}
          </div>
        )}

        {enCours && (
          <>
            <h3>Modèle</h3>
            <p>{enCours.modele || (enCours.photos?.modele ? 'Voir la photo' : '—')}</p>
            {enCours.photos?.modele && <div className="miniatures"><Miniature id={enCours.photos.modele} titre="Modèle" /></div>}
          </>
        )}
        {client.notes && (<><h3>Notes</h3><p>{client.notes}</p></>)}

        {enCours && (
          <>
            <h3>Prix et paiement</h3>
            <p>
              Prix : {fcfa(enCours.prix)} · {libelle(PAIEMENTS, enCours.paiement || 'non_paye')}
              {enCours.paiement === 'avance' ? ` (${fcfa(enCours.avance)})` : ''}
            </p>
            {resteAPayer(enCours) > 0 && <p className="alerte-texte">Reste à payer : {fcfa(resteAPayer(enCours))}</p>}
            <h3>Récupération</h3>
            <p>{enCours.echeance ? dateCourte(enCours.echeance) : 'Date pas encore fixée'}</p>

            <h3>Facture</h3>
            <div className="statuts">
              <button onClick={() => facture('whatsapp')}>Facture WhatsApp</button>
              <button onClick={() => facture('sms')}>Facture SMS</button>
            </div>
          </>
        )}

        {erreur && <p className="erreur">{erreur}</p>}
        <div className="actions colonne">
          <button className="principal" onClick={() => ouvrirEdition('modifier')}>Modifier</button>
          <button onClick={() => ouvrirEdition('commande')}>Nouvelle commande pour cette cliente</button>
          <button className="danger" onClick={supprimer}>Supprimer la cliente</button>
        </div>
      </div>

      {anciennes.length > 0 && (
        <>
          <h2>Commandes précédentes</h2>
          <ul className="liste petit">
            {anciennes.map((c) => (
              <li key={c.id}>
                {c.numeroDepot} · {c.vetement || 'habit'} · {libelle(STATUTS_COMMANDE, c.statut)} · {fcfa(c.prix)} · déposé le {dateCourte(c.dateDepot)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
