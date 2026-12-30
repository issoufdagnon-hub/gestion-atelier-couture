import { useEffect, useState } from 'react';
import Accueil from './components/Accueil.jsx';
import Clients from './components/Clients.jsx';
import FicheCliente from './components/FicheCliente.jsx';
import RendezVous from './components/RendezVous.jsx';

const ONGLETS = [
  { id: 'accueil', libelle: 'Accueil' },
  { id: 'clients', libelle: 'Clients' },
  { id: 'rdv', libelle: 'Rendez-vous' },
];

const ACCUEIL = { onglet: 'accueil', fiche: null, profondeur: 0 };

// Navigation : chaque écran ouvert est ajouté à l'historique du téléphone,
// pour que le bouton « Retour » de l'appli et celui d'Android ramènent à l'écran d'avant.
export default function App() {
  const [vue, setVue] = useState(() => window.history.state?.vue || ACCUEIL);

  useEffect(() => {
    if (!window.history.state?.vue) window.history.replaceState({ vue: ACCUEIL }, '');
    const surRetour = (e) => setVue(e.state?.vue || ACCUEIL);
    window.addEventListener('popstate', surRetour);
    return () => window.removeEventListener('popstate', surRetour);
  }, []);

  const aller = (onglet, fiche = null) => {
    if (onglet === vue.onglet && fiche === vue.fiche) return;
    const suivante = { onglet, fiche, profondeur: vue.profondeur + 1 };
    window.history.pushState({ vue: suivante }, '');
    setVue(suivante);
    window.scrollTo?.(0, 0);
  };

  const retour = () => {
    if (vue.profondeur > 0) window.history.back();
    else if (vue.fiche) setVue({ ...vue, fiche: null });
    else if (vue.onglet !== 'accueil') setVue(ACCUEIL);
  };

  const peutRevenir = vue.profondeur > 0 || vue.fiche || vue.onglet !== 'accueil';

  let ecran;
  if (vue.fiche) {
    ecran = <FicheCliente key={vue.fiche} id={vue.fiche} fermer={retour} />;
  } else if (vue.onglet === 'clients') {
    ecran = <Clients ouvrirFiche={(id) => aller('clients', id)} />;
  } else if (vue.onglet === 'rdv') {
    ecran = <RendezVous />;
  } else {
    ecran = <Accueil allerA={(onglet) => aller(onglet)} ouvrirFiche={(id) => aller('clients', id)} />;
  }

  return (
    <div className="appli">
      <header className="entete">
        {peutRevenir && (
          <button className="retour" onClick={retour} aria-label="Retour">
            ← Retour
          </button>
        )}
        <h1>Atelier couture</h1>
      </header>
      <main className="contenu">{ecran}</main>
      <nav className="menu-bas">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            className={o.id === vue.onglet ? 'actif' : ''}
            onClick={() => aller(o.id)}
          >
            {o.libelle}
          </button>
        ))}
      </nav>
    </div>
  );
}
