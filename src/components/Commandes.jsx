import { useEffect, useState } from 'react';
import { lireClients, lireCommandes, ajouterCommande, changerStatutCommande, STATUTS_COMMANDE } from '../db/repository.js';
import { correspond, chiffres } from '../modules/texte.js';
import ChampPhoto from './ChampPhoto.jsx';
import Miniature from './Miniature.jsx';

const vide = { clientId: '', vetement: '', modele: '', tissu: '', echeance: '', prix: '', notes: '', photoModele: '', photoTissu: '' };

export default function Commandes() {
  const [clients, setClients] = useState([]);
  const [commandes, setCommandes] = useState([]);
  const [ouvert, setOuvert] = useState(false);
  const [formulaire, setFormulaire] = useState(vide);
  const [filtre, setFiltre] = useState('');
  const [recherche, setRecherche] = useState('');
  const [erreur, setErreur] = useState('');
  const [dernierDepot, setDernierDepot] = useState(null);

  const charger = async () => {
    setClients(await lireClients());
    setCommandes(await lireCommandes());
  };
  useEffect(() => { charger(); }, []);

  const nomClient = (id) => clients.find((c) => c.id === id)?.nom || '—';

  const enregistrer = async (e) => {
    e.preventDefault();
    if (!formulaire.clientId) return setErreur('Choisis un client.');
    if (!formulaire.vetement.trim()) return setErreur('Indique le vêtement.');
    if (!formulaire.modele.trim() && !formulaire.photoModele) return setErreur('Indique le modèle demandé par le client, ou ajoute sa photo.');
    try {
      const c = await ajouterCommande(formulaire);
      setRecherche('');
      setDernierDepot(c.numeroDepot);
      setFormulaire(vide);
      setOuvert(false);
      setErreur('');
      await charger();
    } catch (err) {
      setErreur(`Le dépôt n'a pas été enregistré : ${err.message}`);
    }
  };

  const changer = async (id, statut) => {
    await changerStatutCommande(id, statut);
    await charger();
  };

  // Recherche par numéro de ticket (« D-261230-0012 » ou seulement « 12 »), cliente ou vêtement.
  const numeroCourt = (n = '') => String(Number(n.split('-').pop()) || '');
  const trouve = (c) => {
    const r = recherche.trim();
    if (!r) return true;
    if (/^[\d\s-]+$/.test(r)) {
      const n = chiffres(r);
      // Jusqu'à 4 chiffres : le numéro en fin de ticket. Plus long : une partie du ticket.
      return n.length <= 4 ? numeroCourt(c.numeroDepot) === String(Number(n)) : chiffres(c.numeroDepot).includes(n);
    }
    return correspond(r, c.numeroDepot, nomClient(c.clientId), c.vetement, c.modele);
  };
  const affichees = commandes.filter((c) => (filtre === '' || c.statut === filtre) && trouve(c));


  return (
    <section>
      {dernierDepot && <p className="confirmation">Dépôt enregistré : <strong>{dernierDepot}</strong> (à écrire sur le ticket du client)</p>}

      <div className="barre">
        <input
          placeholder="N° de ticket, cliente ou vêtement"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      </div>

      <div className="barre">
        <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
          <option value="">Tous les statuts</option>
          {STATUTS_COMMANDE.map((s) => <option key={s.valeur} value={s.valeur}>{s.libelle}</option>)}
        </select>
        <button className="principal" onClick={() => { setOuvert(!ouvert); setErreur(''); }}>
          {ouvert ? 'Fermer' : '+ Dépôt'}
        </button>
      </div>

      {ouvert && (
        <form className="formulaire" onSubmit={enregistrer}>
          <label>Client
            <select value={formulaire.clientId} onChange={(e) => setFormulaire({ ...formulaire, clientId: e.target.value })}>
              <option value="">— choisir —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
          <label>Vêtement (ex. robe, pantalon, boubou)
            <input value={formulaire.vetement} onChange={(e) => setFormulaire({ ...formulaire, vetement: e.target.value })} />
          </label>
          <label>Modèle demandé
            <input value={formulaire.modele} onChange={(e) => setFormulaire({ ...formulaire, modele: e.target.value })} />
          </label>
          <ChampPhoto
            titre="Photo du modèle"
            importer
            valeur={formulaire.photoModele}
            onChange={(photo) => setFormulaire((f) => ({ ...f, photoModele: photo }))}
          />
          <label>Tissu
            <input value={formulaire.tissu} onChange={(e) => setFormulaire({ ...formulaire, tissu: e.target.value })} />
          </label>
          <ChampPhoto
            titre="Photo du tissu"
            valeur={formulaire.photoTissu}
            onChange={(photo) => setFormulaire((f) => ({ ...f, photoTissu: photo }))}
          />
          <div className="grille-2">
            <label>Échéance
              <input type="date" value={formulaire.echeance} onChange={(e) => setFormulaire({ ...formulaire, echeance: e.target.value })} />
            </label>
            <label>Prix (FCFA)
              <input inputMode="numeric" value={formulaire.prix} onChange={(e) => setFormulaire({ ...formulaire, prix: e.target.value })} />
            </label>
          </div>
          <label>Notes
            <textarea rows="2" value={formulaire.notes} onChange={(e) => setFormulaire({ ...formulaire, notes: e.target.value })} />
          </label>
          {erreur && <p className="erreur">{erreur}</p>}
          <button type="submit" className="principal">Enregistrer le dépôt</button>
        </form>
      )}

      {affichees.length === 0 ? <p className="vide">{recherche ? 'Aucun dépôt trouvé pour cette recherche.' : 'Aucune commande.'}</p> : (
        <ul className="liste">
          {affichees.map((c) => (
            <li key={c.id} className="commande">
              <div><strong>{c.numeroDepot}</strong> · {nomClient(c.clientId)}</div>
              <div>{c.vetement} — modèle : {c.modele || 'voir la photo'}{c.tissu ? ` (${c.tissu})` : ''}</div>
              {(c.photos?.modele || c.photos?.tissu) && (
                <div className="miniatures">
                  {c.photos?.modele && <Miniature id={c.photos.modele} titre="Modèle" />}
                  {c.photos?.tissu && <Miniature id={c.photos.tissu} titre="Tissu" />}
                </div>
              )}
              {c.echeance && <div className="petit">Échéance : {c.echeance}</div>}
              <div className="statuts">
                {STATUTS_COMMANDE.map((s) => (
                  <button
                    key={s.valeur}
                    className={c.statut === s.valeur ? 'actif' : ''}
                    onClick={() => changer(c.id, s.valeur)}
                  >
                    {s.libelle}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
