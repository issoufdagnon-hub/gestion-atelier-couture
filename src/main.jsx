import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { demanderStockagePersistant } from './db/database.js';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Demande au téléphone de garder les données même quand la mémoire est pleine.
demanderStockagePersistant();

// Le mode hors ligne n'est activé que dans la version finale (pas pendant le développement).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((enregistrement) => {
    // Vérifie s'il y a une nouvelle version à chaque ouverture de l'appli.
    enregistrement.update().catch(() => {});
  }).catch((err) => console.error('Service worker :', err));

  // Quand une nouvelle version prend la main, on recharge une seule fois pour l'afficher.
  let dejaRecharge = false;
  const avaitUnControleur = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avaitUnControleur || dejaRecharge) return;
    dejaRecharge = true;
    window.location.reload();
  });
}
