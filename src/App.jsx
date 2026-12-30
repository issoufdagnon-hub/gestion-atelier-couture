import { useState } from 'react';
import Accueil from './components/Accueil.jsx';
import Clients from './components/Clients.jsx';
import Commandes from './components/Commandes.jsx';
import RendezVous from './components/RendezVous.jsx';

const ONGLETS = [
  { id: 'accueil', libelle: 'Accueil', composant: Accueil },
  { id: 'clients', libelle: 'Clients', composant: Clients },
  { id: 'commandes', libelle: 'Commandes', composant: Commandes },
  { id: 'rdv', libelle: 'Rendez-vous', composant: RendezVous },
];

export default function App() {
  const [onglet, setOnglet] = useState('accueil');
  const actif = ONGLETS.find((o) => o.id === onglet);
  const Ecran = actif.composant;

  return (
    <div className="appli">
      <header className="entete">
        <h1>Atelier couture</h1>
      </header>
      <main className="contenu">
        <Ecran allerA={setOnglet} />
      </main>
      <nav className="menu-bas">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            className={o.id === onglet ? 'actif' : ''}
            onClick={() => setOnglet(o.id)}
          >
            {o.libelle}
          </button>
        ))}
      </nav>
    </div>
  );
}
