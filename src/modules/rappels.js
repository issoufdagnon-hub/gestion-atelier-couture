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
