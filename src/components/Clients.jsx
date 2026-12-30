import { useEffect, useState } from 'react';
import { lireClients, ajouterClient, modifierClient, MESURES } from '../db/repository.js';
import { correspond } from '../modules/texte.js';

const vide = { nom: '', telephone: '', notes: '', mesures: {} };

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState(null); // null, 'nouveau' ou l'id d'un client
  const [formulaire, setFormulaire] = useState(vide);
  const [erreur, setErreur] = useState('');

  const charger = async () => setClients(await lireClients());
  useEffect(() => { charger(); }, []);

  const ouvrir = (client) => {
    setEdition(client.id);
    setFormulaire({ ...vide, ...client, mesures: { ...client.mesures } });
    setErreur('');
  };

  const nouveau = () => {
    setEdition('nouveau');
    setFormulaire(vide);
    setErreur('');
  };

  const enregistrer = async (e) => {
    e.preventDefault();
    if (!formulaire.nom.trim()) return setErreur('Le nom est obligatoire.');
    try {
      if (edition === 'nouveau') {
        await ajouterClient(formulaire);
      } else {
        await modifierClient(edition, {
          nom: formulaire.nom,
          telephone: formulaire.telephone,
          notes: formulaire.notes,
          mesures: formulaire.mesures,
        });
      }
      setEdition(null);
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const majMesure = (cle, valeur) =>
    setFormulaire((f) => ({ ...f, mesures: { ...f.mesures, [cle]: valeur } }));

  // Recherche sans tenir compte des accents, des majuscules ni des espaces du numéro.
  const filtres = clients.filter((c) => correspond(recherche, c.nom, c.telephone));

  if (edition) {
    return (
      <form className="formulaire" onSubmit={enregistrer}>
        <h2>{edition === 'nouveau' ? 'Nouveau client' : 'Fiche client'}</h2>
        <label>Nom
          <input value={formulaire.nom} onChange={(e) => setFormulaire({ ...formulaire, nom: e.target.value })} />
        </label>
        <label>Téléphone
          <input type="tel" value={formulaire.telephone} onChange={(e) => setFormulaire({ ...formulaire, telephone: e.target.value })} />
        </label>

        <h3>Mesures (en cm)</h3>
        <div className="grille-mesures">
          {MESURES.map((m) => (
            <label key={m.cle}>{m.libelle}
              <input
                inputMode="decimal"
                value={formulaire.mesures[m.cle] ?? ''}
                onChange={(e) => majMesure(m.cle, e.target.value)}
              />
            </label>
          ))}
        </div>

        <label>Notes (préférences, style, remarques)
          <textarea rows="3" value={formulaire.notes} onChange={(e) => setFormulaire({ ...formulaire, notes: e.target.value })} />
        </label>

        {erreur && <p className="erreur">{erreur}</p>}
        <div className="actions">
          <button type="submit" className="principal">Enregistrer</button>
          <button type="button" onClick={() => setEdition(null)}>Annuler</button>
        </div>
      </form>
    );
  }

  return (
    <section>
      <div className="barre">
        <input placeholder="Rechercher par nom ou téléphone" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <button className="principal" onClick={nouveau}>+ Client</button>
      </div>
      {filtres.length === 0 ? <p className="vide">{recherche ? 'Aucun client trouvé.' : 'Aucun client.'}</p> : (
        <ul className="liste">
          {filtres.map((c) => (
            <li key={c.id} className="ligne-cliquable" onClick={() => ouvrir(c)}>
              <strong>{c.nom}</strong>
              <span>{c.telephone}</span>
              {Object.values(c.mesures || {}).some((v) => v) ? null : <em className="alerte-texte">mesures manquantes</em>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
