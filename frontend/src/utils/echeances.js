// Calcul des échéances de contrats (date_fin) et niveaux de rappel J-60 / J-30 / J-7.

export const SEUILS_RAPPEL = [60, 30, 7];

export function parseDate(value) {
  if (!value) return null;
  const iso = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function formatDateFr(value) {
  const d = parseDate(value);
  return d ? d.toLocaleDateString('fr-FR') : 'N/A';
}

export function joursRestants(dateFin, today = new Date()) {
  const fin = parseDate(dateFin);
  if (!fin) return null;
  const jour = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((fin - jour) / 86400000);
}

export function niveauEcheance(jours) {
  if (jours === null) return null;
  if (jours < 0) return 'expire';
  if (jours <= 7) return 'critique';
  if (jours <= 30) return 'urgent';
  if (jours <= 60) return 'proche';
  return 'normal';
}

export const NIVEAUX = {
  expire: { label: 'Échu', color: '#991b1b', bg: '#fee2e2' },
  critique: { label: 'J-7', color: '#b91c1c', bg: '#fef2f2' },
  urgent: { label: 'J-30', color: '#b45309', bg: '#fffbeb' },
  proche: { label: 'J-60', color: '#1d4ed8', bg: '#eff6ff' },
  normal: { label: '> 60 j', color: '#475569', bg: '#f1f5f9' },
};

/**
 * Contrats non résiliés avec une date de fin, triés par échéance la plus proche.
 * Les contrats déjà échus mais toujours actifs/suspendus sont inclus (à régulariser).
 */
export function getEcheances(contrats = [], today = new Date()) {
  return contrats
    .filter((c) => c.statut !== 'resilie' && c.date_fin)
    .map((c) => {
      const jours = joursRestants(c.date_fin, today);
      return { contrat: c, jours, niveau: niveauEcheance(jours) };
    })
    .filter((e) => e.jours !== null)
    .sort((a, b) => a.jours - b.jours);
}

export function nomClientContrat(c) {
  return c.client || c.client_nom || c.client_id || 'Client';
}
