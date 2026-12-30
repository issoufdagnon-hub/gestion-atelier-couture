# Gestion Atelier Couture

Application PWA pour les couturières indépendantes : rendez-vous, fiches clients avec mesures, dépôts de vêtements avec numéro de ticket, et modèles demandés. Les données restent sur le téléphone (IndexedDB) et fonctionnent hors ligne.

## Problèmes couverts (noyau)

| Problème | Où dans l'app |
|---|---|
| Rendez-vous mal gérés | Onglet Rendez-vous : prévu, fait, annulé, client absent |
| Mesures oubliées | Onglet Clients : fiche avec 7 mesures et historique des modifications |
| Vêtements qui disparaissent | Onglet Commandes : numéro de dépôt unique et statut (reçu, en cours, prêt, livré) |
| Modèles oubliés | Chaque commande garde le modèle demandé, le tissu et les notes |

L'onglet Accueil affiche les commandes en retard, les vêtements prêts à livrer, les rendez-vous du jour et les dernières actions.

## Structure

- `src/db/database.js` : structure de la base (clients, commandes, rendez-vous, journal, paramètres)
- `src/db/repository.js` : toutes les lectures et écritures. Chaque action importante est journalisée.
- `src/components/` : un écran par onglet
- `public/sw.js` : cache hors ligne

Pour ajouter un problème plus tard : ajouter un champ dans le noyau, ou un nouveau magasin dans `database.js` (avec une hausse de `VERSION_BASE`), puis une fonction dans `repository.js` et un écran.

## Lancer le projet

```
npm install
npm run dev      # test sur ordinateur
npm run build    # génère dist/ pour l'hébergement
```

## Limites de cette première version

- Pas de synchronisation entre téléphones : chaque téléphone a sa propre base.
- Pas de photo du vêtement ni de photo de référence du modèle (le champ existe déjà dans la commande).
- Rappels de rendez-vous : le téléphone ouvre WhatsApp ou SMS avec le message prêt, à valider d'un appui. Un envoi automatique demanderait l'API WhatsApp Business ou un fournisseur SMS (module à part, avec un coût).
- Pas encore testé dans un navigateur : les dépendances n'ont pas pu être installées dans l'environnement de création.
