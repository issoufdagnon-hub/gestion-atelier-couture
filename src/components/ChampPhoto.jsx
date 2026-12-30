import { useRef, useState } from 'react';
import { reduirePhoto } from '../modules/photos.js';

// Boutons « Prendre une photo » (appareil photo) et, si demandé, « Importer une image »
// (galerie). Affiche un aperçu de la photo choisie, avec un bouton pour la retirer.
export default function ChampPhoto({ titre, valeur, onChange, importer = false }) {
  const appareil = useRef(null);
  const galerie = useRef(null);
  const [travail, setTravail] = useState(false);
  const [erreur, setErreur] = useState('');

  const choisir = async (e) => {
    const fichier = e.target.files?.[0];
    e.target.value = '';
    if (!fichier) return;
    setErreur('');
    setTravail(true);
    try {
      onChange(await reduirePhoto(fichier));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setTravail(false);
    }
  };

  return (
    <div className="champ-photo">
      <div className="statuts">
        <button type="button" onClick={() => appareil.current?.click()} disabled={travail}>
          {valeur ? 'Reprendre la photo' : 'Prendre une photo'}
        </button>
        {importer && (
          <button type="button" onClick={() => galerie.current?.click()} disabled={travail}>
            Importer une image
          </button>
        )}
      </div>
      <input ref={appareil} type="file" accept="image/*" capture="environment" hidden onChange={choisir} aria-label={`${titre} : prendre une photo`} />
      {importer && <input ref={galerie} type="file" accept="image/*" hidden onChange={choisir} aria-label={`${titre} : importer une image`} />}
      {travail && <p className="petit">Préparation de la photo…</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {valeur && (
        <div className="apercu">
          <img src={valeur} alt={titre} />
          <button type="button" onClick={() => onChange('')}>Retirer</button>
        </div>
      )}
    </div>
  );
}
