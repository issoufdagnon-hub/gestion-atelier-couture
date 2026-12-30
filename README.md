# Gestion Atelier Couture

Application PWA pour les couturières indépendantes : rendez-vous, fiches clients avec mesures, dépôts de vêtements avec numéro de ticket, et modèles demandés. Les données restent sur le téléphone (IndexedDB) et fonctionnent hors ligne.

## Problèmes couverts (noyau)

| Problème | Où dans l'app |
|---|---|
| Rendez-vous mal gérés | Onglet Rendez-vous : prévu, fait, annulé, client absent |
| Mesures oubliées | Onglet Clients : fiche avec 7 mesures et historique des modifications |
| Vêtements qui disparaissent | Fiche cliente : numéro de ticket unique et état de l'habit (reçu, en cours, prêt, livré) |
| Modèles oubliés | Fiche cliente : modèle demandé avec photo ou image, photo de l'habit, notes |

L'onglet Accueil affiche les commandes en retard, les vêtements prêts à livrer, les rendez-vous du jour, la sauvegarde et les dernières actions.

## Fiche cliente

Il n'y a plus de page Commandes : tout est dans la fiche de chaque cliente (onglet Clients).

- Nom, téléphone, date d'enregistrement, numéro de ticket.
- Habit avec photo, mesures, modèle demandé avec photo ou image importée, notes.
- Prix et paiement : non payé, avance (avec le montant et le reste à payer) ou payé.
- Date de récupération et état de l'habit.
- Boutons Modifier, Nouvelle commande pour cette cliente, Supprimer la cliente (elle sort de la liste mais reste dans les sauvegardes).
- Facture prête à envoyer par WhatsApp ou SMS.

Dans la liste des clientes, un rappel WhatsApp / SMS apparaît à côté d'une cliente quand son rendez-vous ou sa date de récupération est dans 2 jours ou moins. Un bouton « Retour » en haut (et celui d'Android) ramène à l'écran d'avant.

## Photos du modèle et du tissu

Dans le formulaire de dépôt : « Prendre une photo » ou « Importer une image » sous Modèle demandé, et « Prendre une photo » sous Tissu. Chaque photo est réduite (1280 pixels de côté, environ 100 à 250 Ko) puis gardée dans le magasin `photos` de la base (version 2). La liste des commandes montre une miniature ; un appui l'affiche en grand. Les photos font partie de la sauvegarde.

## Sauvegarde des données

Les données restent dans le téléphone. Sur l'Accueil, le bloc « Sauvegarde » permet de :

- **Sauvegarder mes données** : crée un fichier `sauvegarde-atelier-AAAA-MM-JJ.json` (partagé vers WhatsApp, Drive… si le téléphone le permet, sinon téléchargé) ;
- **Copier le texte de sauvegarde** : solution de secours, à coller dans un message WhatsApp envoyé à soi-même ;
- **Restaurer** depuis un fichier ou un texte collé, par exemple sur un nouveau téléphone.

Une alerte s'affiche si aucune sauvegarde n'a été faite depuis 7 jours.

## Tickets de dépôt

Chaque dépôt reçoit un numéro unique du type `D-261230-0012` (date, puis compteur qui ne revient jamais en arrière). Dans l'onglet Commandes, on retrouve un dépôt en tapant le numéro complet, ou seulement le dernier nombre (« 12 »), le nom de la cliente ou le vêtement.

## Structure

- `src/db/database.js` : structure de la base (clients, commandes, rendez-vous, journal, paramètres)
- `src/db/repository.js` : toutes les lectures et écritures. Chaque action importante est journalisée.
- `src/components/` : un écran par onglet
- `public/sw.js` : cache hors ligne

Pour ajouter un problème plus tard : ajouter un champ dans le noyau, ou un nouveau magasin dans `database.js`, puis une fonction dans `repository.js` et un écran.

Pour un nouveau magasin : passer `VERSION_BASE` à 2 et ajouter un bloc `if (ancienneVersion < 2) { ... }` à la fin de `upgrade()`. Ne jamais modifier les blocs déjà publiés : sinon l'appli ne peut plus ouvrir sa base chez les couturières qui l'utilisent déjà.

Mode hors ligne (`public/sw.js`) : la page est chargée depuis Internet quand c'est possible, pour que les nouvelles versions arrivent ; sans connexion, la dernière version gardée s'affiche.

## Lancer le projet

```
npm install
npm run dev      # test sur ordinateur
npm run build    # génère dist/ pour l'hébergement
```

## Limites de cette première version

- Pas de synchronisation entre téléphones : chaque téléphone a sa propre base.
- Rappels de rendez-vous : le téléphone ouvre WhatsApp ou SMS avec le message prêt, à valider d'un appui. Un envoi automatique demanderait l'API WhatsApp Business ou un fournisseur SMS (module à part, avec un coût).
- Testé dans un navigateur simulé (pas encore sur un vrai téléphone).
- Dans la version APK, le partage et le téléchargement du fichier de sauvegarde peuvent ne pas marcher : utiliser alors « Copier le texte de sauvegarde ».

## Construire l'APK Android

Le workflow `Construire l'APK Android` (onglet Actions de GitHub, bouton « Run workflow ») produit un fichier .apk, publié dans une Release. Il faut d'abord ajouter ces secrets dans Settings, puis Secrets and variables, puis Actions :

- `ANDROID_KEYSTORE_B64` : le keystore encodé en base64
- `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

Utiliser le même keystore que l'app DIALLO permet de mettre à jour l'app sur le téléphone sans la désinstaller. Ne jamais publier ces valeurs dans le code.
