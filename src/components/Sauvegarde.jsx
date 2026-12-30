import { useEffect, useRef, useState } from 'react';
import { exporterDonnees, noterSauvegarde, lireDerniereSauvegarde, restaurerDonnees } from '../db/repository.js';

const JOURS_AVANT_ALERTE = 7;

function nomFichier() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `sauvegarde-atelier-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

// Bloc « Sauvegarde » de l'accueil : enregistrer toutes les données dans un fichier
// et les remettre depuis ce fichier (nouveau téléphone, appli réinstallée…).
export default function Sauvegarde({ apresRestauration }) {
  const [derniere, setDerniere] = useState(undefined);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [texte, setTexte] = useState('');
  const [collerOuvert, setCollerOuvert] = useState(false);
  const champFichier = useRef(null);

  const charger = async () => setDerniere(await lireDerniereSauvegarde());
  useEffect(() => { charger(); }, []);

  const jours = derniere ? Math.floor((Date.now() - new Date(derniere).getTime()) / 86400000) : null;
  const enRetard = derniere === null || (jours !== null && jours >= JOURS_AVANT_ALERTE);

  const sauvegarder = async () => {
    setMessage(''); setErreur('');
    try {
      const contenu = JSON.stringify(await exporterDonnees());
      const fichier = new File([contenu], nomFichier(), { type: 'application/json' });
      // 1. Partager le fichier (WhatsApp, Drive, e-mail) si le téléphone le permet.
      if (navigator.canShare?.({ files: [fichier] })) {
        try {
          await navigator.share({ files: [fichier], title: 'Sauvegarde atelier couture' });
        } catch (err) {
          if (err?.name === 'AbortError') return setMessage('Sauvegarde annulée.');
          throw err;
        }
      } else {
        // 2. Sinon, télécharger le fichier dans le dossier Téléchargements.
        const url = URL.createObjectURL(fichier);
        const lien = document.createElement('a');
        lien.href = url;
        lien.download = fichier.name;
        document.body.appendChild(lien);
        lien.click();
        lien.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
      await noterSauvegarde();
      await charger();
      setMessage(`Sauvegarde faite : ${fichier.name}. Garde ce fichier hors du téléphone (WhatsApp, Drive…).`);
    } catch (err) {
      setErreur(`La sauvegarde n'a pas marché : ${err.message}. Essaie « Copier le texte de sauvegarde ».`);
    }
  };

  // Solution de secours : copier le texte et le coller dans WhatsApp (message à soi-même).
  const copier = async () => {
    setMessage(''); setErreur('');
    try {
      const contenu = JSON.stringify(await exporterDonnees());
      await navigator.clipboard.writeText(contenu);
      await noterSauvegarde();
      await charger();
      setMessage('Texte de sauvegarde copié. Colle-le dans un message WhatsApp envoyé à toi-même.');
    } catch {
      setErreur("Impossible de copier sur ce téléphone. Utilise « Sauvegarder mes données ».");
    }
  };

  const restaurer = async (contenu) => {
    setMessage(''); setErreur('');
    let sauvegarde;
    try {
      sauvegarde = JSON.parse(contenu);
    } catch {
      return setErreur("Ce texte n'est pas une sauvegarde valide.");
    }
    const nb = sauvegarde?.donnees?.clients?.length ?? 0;
    const date = sauvegarde?.dateSauvegarde ? new Date(sauvegarde.dateSauvegarde).toLocaleString('fr-FR') : '?';
    if (!window.confirm(`Remettre la sauvegarde du ${date} (${nb} clients) ? Les fiches de la sauvegarde remplacent celles qui ont le même identifiant.`)) return;
    try {
      const compte = await restaurerDonnees(sauvegarde);
      setMessage(`Sauvegarde remise : ${compte.clients || 0} clients, ${compte.commandes || 0} commandes, ${compte.rendezVous || 0} rendez-vous.`);
      setTexte(''); setCollerOuvert(false);
      apresRestauration?.();
    } catch (err) {
      setErreur(err.name === 'ConstraintError'
        ? 'Un numéro de dépôt de la sauvegarde existe déjà sur ce téléphone. Rien n\'a été changé.'
        : err.message);
    }
  };

  const choisirFichier = async (e) => {
    const fichier = e.target.files?.[0];
    e.target.value = '';
    if (fichier) await restaurer(await fichier.text());
  };

  return (
    <div className="formulaire">
      <h2>Sauvegarde</h2>
      {derniere === undefined ? null : (
        <p className={enRetard ? 'alerte-texte' : 'petit'}>
          {derniere === null
            ? 'Aucune sauvegarde faite. Si le téléphone est perdu, toutes les données sont perdues.'
            : `Dernière sauvegarde : ${new Date(derniere).toLocaleDateString('fr-FR')}${enRetard ? ` (il y a ${jours} jours)` : ''}.`}
        </p>
      )}
      <div className="actions colonne">
        <button className="principal" onClick={sauvegarder}>Sauvegarder mes données</button>
        <button onClick={copier}>Copier le texte de sauvegarde</button>
        <button onClick={() => champFichier.current?.click()}>Restaurer depuis un fichier</button>
        <button onClick={() => setCollerOuvert(!collerOuvert)}>Restaurer depuis un texte collé</button>
      </div>
      <input ref={champFichier} type="file" accept=".json,application/json,text/plain" hidden onChange={choisirFichier} aria-label="Fichier de sauvegarde" />
      {collerOuvert && (
        <>
          <label>Colle ici le texte de sauvegarde
            <textarea rows="4" value={texte} onChange={(e) => setTexte(e.target.value)} />
          </label>
          <button className="principal" onClick={() => restaurer(texte)}>Remettre cette sauvegarde</button>
        </>
      )}
      {message && <p className="confirmation">{message}</p>}
      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}
