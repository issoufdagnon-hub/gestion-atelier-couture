import { useEffect, useState } from 'react';
import { lirePhoto } from '../db/repository.js';

// Petite photo d'un dépôt dans la liste ; un appui l'affiche en grand.
export default function Miniature({ id, titre }) {
  const [image, setImage] = useState(null);
  const [grand, setGrand] = useState(false);

  useEffect(() => {
    let actif = true;
    lirePhoto(id).then((img) => { if (actif) setImage(img); });
    return () => { actif = false; };
  }, [id]);

  if (!image) return null;
  return (
    <>
      <button type="button" className="miniature" onClick={() => setGrand(true)} aria-label={`Voir la photo : ${titre}`}>
        <img src={image} alt={titre} />
        <span>{titre}</span>
      </button>
      {grand && (
        <div className="photo-grande" role="dialog" aria-label={titre} onClick={() => setGrand(false)}>
          <img src={image} alt={titre} />
          <p>{titre} · appuie pour fermer</p>
        </div>
      )}
    </>
  );
}
