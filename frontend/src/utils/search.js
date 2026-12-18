// Recherche texte insensible à la casse et aux accents.

export function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesQuery(item, fields, query) {
  const q = normalize(query);
  if (!q) return true;
  const terms = q.split(/\s+/);
  const haystack = fields.map((f) => normalize(typeof f === 'function' ? f(item) : item?.[f])).join(' ');
  return terms.every((t) => haystack.includes(t));
}

export const CONTRAT_FIELDS = ['id', 'client', 'client_nom', 'client_id', 'type_contrat', 'type', 'numero_souscripteur', 'statut', 'agence_nom', 'agence_id'];
export const SINISTRE_FIELDS = ['id', 'contrat_id', 'client', 'client_nom', 'type_sinistre', 'type', 'lieu', 'lieu_sinistre', 'statut', 'responsabilite', 'agence_nom'];
export const CLIENT_FIELDS = ['id', 'nom', 'prenom', 'client', 'cin', 'email', 'telephone', 'adresse'];

export function nomClient(c) {
  return c.prenom || c.nom ? `${c.prenom || ''} ${c.nom || ''}`.trim() : c.client || 'Client';
}
