// rappels.js : module de rappel de rendez-vous.
// L'envoi se fait depuis le téléphone de la couturière (WhatsApp ou SMS),
// via un lien pré-rempli. Aucun serveur ni abonnement n'est nécessaire.
// Un envoi automatique (sans appui) demanderait l'API WhatsApp Business ou un
// fournisseur SMS, à ajouter dans un module séparé.

// Indicatif du Mali, utilisé si le numéro est saisi sur 8 chiffres.
const INDICATIF_PAYS = '223';

export function normaliserTelephone(tel = '') {
  let chiffres = tel.replace(/\D/g, '');
  if (chiffres.startsWith('00')) chiffres = chiffres.slice(2);
  if (chiffres.length === 8) chiffres = INDICATIF_PAYS + chiffres;
  return chiffres;
}

export function messageRappel(client, rdv, nomAtelier = 'l\'atelier') {
  const date = new Date(rdv.dateHeure);
  const quand = date.toLocaleString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  });
  const prenom = (client.nom || '').split(' ')[0];
  const motif = rdv.motif ? ` (${rdv.motif})` : '';
  return `Bonjour ${prenom}, petit rappel de votre rendez-vous à ${nomAtelier} : ${quand}${motif}. À bientôt !`;
}

export function lienWhatsApp(tel, message) {
  const numero = normaliserTelephone(tel);
  if (!numero) return null;
  return `https://wa.me/${numero}?text=${encodeURIComponent(message)}`;
}

export function lienSms(tel, message) {
  const numero = normaliserTelephone(tel);
  if (!numero) return null;
  return `sms:+${numero}?body=${encodeURIComponent(message)}`;
}

// Rendez-vous à rappeler : prévus, dans les 24 heures, et sans rappel déjà envoyé.
export function rendezVousARappeler(rdvs, maintenant = new Date()) {
  const limite = new Date(maintenant.getTime() + 24 * 60 * 60 * 1000);
  return rdvs.filter((r) => {
    if (r.statut !== 'prevu' || r.rappelEnvoye) return false;
    const d = new Date(r.dateHeure);
    return d >= maintenant && d <= limite;
  });
}

// === FACTURE ET RAPPEL DE RÉCUPÉRATION ===

const fcfa = (n) => `${Number(n || 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
const jourLong = (ymd) => new Date(`${ymd}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function resteAPayer(commande) {
  const prix = Number(commande?.prix) || 0;
  if (commande?.paiement === 'paye') return 0;
  if (commande?.paiement === 'avance') return Math.max(0, prix - (Number(commande.avance) || 0));
  return prix;
}

// Facture envoyée à la cliente par WhatsApp ou SMS.
export function messageFacture(client, commande, nomAtelier = "l'atelier") {
  const lignes = [
    `Facture ${nomAtelier}`,
    `Ticket : ${commande.numeroDepot}`,
    `Cliente : ${client.nom}`,
  ];
  if (commande.vetement) lignes.push(`Habit : ${commande.vetement}`);
  if (commande.modele) lignes.push(`Modèle : ${commande.modele}`);
  lignes.push(`Prix : ${fcfa(commande.prix)}`);
  if (commande.paiement === 'paye') lignes.push('Payé : oui');
  else if (commande.paiement === 'avance') lignes.push(`Avance : ${fcfa(commande.avance)}`, `Reste à payer : ${fcfa(resteAPayer(commande))}`);
  else lignes.push(`Reste à payer : ${fcfa(commande.prix)}`);
  if (commande.echeance) lignes.push(`Récupération : ${jourLong(commande.echeance)}`);
  lignes.push('Gardez ce message, il sert de ticket. Merci !');
  return lignes.join('\n');
}

export function messageRappelRecuperation(client, commande, nomAtelier = "l'atelier") {
  const prenom = (client.nom || '').split(' ')[0];
  const reste = resteAPayer(commande);
  return `Bonjour ${prenom}, petit rappel de ${nomAtelier} : votre ${commande.vetement || 'habit'} (ticket ${commande.numeroDepot}) est prévu pour le ${jourLong(commande.echeance)}.${reste ? ` Reste à payer : ${fcfa(reste)}.` : ''} À bientôt !`;
}

// Rappel à afficher à côté d'une cliente : rendez-vous ou récupération dans les 2 jours
// (aujourd'hui, demain ou après-demain), et pas encore rappelé.
export function rappelDeLaCliente(clientId, rdvs, commandes, maintenant = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const aujourdhui = ymd(maintenant);
  const limite = ymd(new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 2));
  const rdv = rdvs
    .filter((r) => r.clientId === clientId && r.statut === 'prevu' && !r.rappelEnvoye)
    .filter((r) => r.dateHeure.slice(0, 10) >= aujourdhui && r.dateHeure.slice(0, 10) <= limite)
    .sort((a, b) => a.dateHeure.localeCompare(b.dateHeure))[0];
  if (rdv) return { genre: 'rdv', rdv, date: rdv.dateHeure.slice(0, 10) };
  const commande = commandes
    .filter((c) => c.clientId === clientId && c.statut !== 'livre' && c.statut !== 'annule' && c.echeance && !c.rappelRecuperation)
    .filter((c) => c.echeance >= aujourdhui && c.echeance <= limite)
    .sort((a, b) => a.echeance.localeCompare(b.echeance))[0];
  if (commande) return { genre: 'recuperation', commande, date: commande.echeance };
  return null;
}
