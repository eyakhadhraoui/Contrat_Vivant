import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ragAPI } from '../services/api';
import { getEcheances, formatDateFr, nomClientContrat } from '../utils/echeances';
import {
  matchesQuery,
  nomClient,
  CONTRAT_FIELDS,
  SINISTRE_FIELDS,
  CLIENT_FIELDS,
} from '../utils/search';

const READ_KEY = 'notificationsLues';
const MAX_PAR_GROUPE = 5;

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
}

/* ------------------------------------------------------------------ */
/* Recherche globale                                                   */
/* ------------------------------------------------------------------ */

function GlobalSearch({ contrats, sinistres, clients, onNavigate }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [documents, setDocuments] = useState(null);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));

  const loadDocuments = () => {
    if (documents !== null) return;
    setDocuments([]);
    ragAPI.getDocuments().then(setDocuments).catch(() => setDocuments([]));
  };

  const groupes = useMemo(() => {
    if (query.trim().length < 2) return [];
    const g = [
      {
        titre: 'Contrats',
        tab: 'contrats',
        items: contrats.filter((c) => matchesQuery(c, CONTRAT_FIELDS, query)).map((c) => ({
          key: `c-${c.id}`,
          label: `${c.id} — ${nomClientContrat(c)}`,
          sub: `${c.type_contrat || c.type || ''} · ${c.statut || ''}`,
          filter: String(c.id),
        })),
      },
      {
        titre: 'Sinistres',
        tab: 'sinistres',
        items: sinistres.filter((s) => matchesQuery(s, SINISTRE_FIELDS, query)).map((s) => ({
          key: `s-${s.id}`,
          label: `${s.id} — ${s.type_sinistre || s.type || 'Sinistre'}`,
          sub: `Contrat ${s.contrat_id || '?'} · ${s.statut || ''}`,
          filter: String(s.id),
        })),
      },
      {
        titre: 'Clients',
        tab: 'clients',
        items: clients.filter((c) => matchesQuery(c, CLIENT_FIELDS, query)).map((c) => ({
          key: `cl-${c.id}`,
          label: nomClient(c),
          sub: [c.id, c.cin, c.email].filter(Boolean).join(' · '),
          filter: String(c.id),
        })),
      },
      {
        titre: 'Documents',
        tab: 'documents',
        items: (documents || []).filter((d) => matchesQuery(d, ['filename'], query)).map((d) => ({
          key: `d-${d.id}`,
          label: d.filename,
          sub: d.chunks_count ? `${d.chunks_count} extraits indexés` : 'Document RAG',
          filter: '',
        })),
      },
    ];
    return g.filter((x) => x.items.length);
  }, [query, contrats, sinistres, clients, documents]);

  const choisir = (tab, filter) => {
    onNavigate(tab, filter);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      e.currentTarget.blur();
    } else if (e.key === 'Enter' && groupes.length) {
      choisir(groupes[0].tab, groupes[0].items[0].filter);
    }
  };

  return (
    <div className="global-search" ref={ref}>
      <span className="global-search-icon">🔍</span>
      <input
        type="search"
        placeholder="Rechercher un client, contrat, sinistre, document…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          loadDocuments();
        }}
        onKeyDown={onKeyDown}
        aria-label="Recherche globale"
      />
      {open && query.trim().length >= 2 && (
        <div className="topbar-dropdown search-results">
          {groupes.length === 0 ? (
            <div className="dropdown-empty">Aucun résultat pour « {query} »</div>
          ) : (
            groupes.map((g) => (
              <div key={g.titre} className="search-group">
                <div className="search-group-title">
                  {g.titre} <span>({g.items.length})</span>
                </div>
                {g.items.slice(0, MAX_PAR_GROUPE).map((item) => (
                  <button key={item.key} type="button" className="dropdown-item" onClick={() => choisir(g.tab, item.filter)}>
                    <div className="dropdown-item-label">{item.label}</div>
                    {item.sub && <div className="dropdown-item-sub">{item.sub}</div>}
                  </button>
                ))}
                {g.items.length > MAX_PAR_GROUPE && g.tab !== 'documents' && (
                  <button type="button" className="dropdown-more" onClick={() => choisir(g.tab, query)}>
                    Voir les {g.items.length} résultats dans {g.titre} →
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

function describeAlert(item) {
  const a = item.alert;
  if (typeof a === 'string') return a;
  const parts = [];
  if (a?.urgency_level) parts.push(`Urgence ${a.urgency_level}`);
  if (a?.recommendation_label) parts.push(a.recommendation_label);
  return parts.join(' · ') || a?.message || 'Décision en attente de validation';
}

function NotificationBell({ alerts, contrats, onNavigate }) {
  const [open, setOpen] = useState(false);
  const [lues, setLues] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
    } catch {
      return new Set();
    }
  });
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));

  const notifications = useMemo(() => {
    const fromAlerts = alerts.map((a) => ({
      id: `alert-${a.id}`,
      icon: '⚠️',
      titre: `Validation requise — dossier ${a.contrat_id || `#${a.id}`}`,
      detail: describeAlert(a),
      tab: 'validations',
      filter: '',
      tone: 'warning',
    }));
    const fromEcheances = getEcheances(contrats)
      .filter((e) => e.jours <= 30)
      .map((e) => ({
        // l'identifiant inclut le niveau : une notification lue à J-30 réapparaît à J-7
        id: `ech-${e.contrat.id}-${e.contrat.date_fin}-${e.niveau}`,
        icon: e.jours < 0 ? '⛔' : '📅',
        titre:
          e.jours < 0
            ? `Contrat ${e.contrat.id} échu depuis ${-e.jours} j`
            : `Contrat ${e.contrat.id} arrive à échéance dans ${e.jours} j`,
        detail: `${nomClientContrat(e.contrat)} · fin le ${formatDateFr(e.contrat.date_fin)}`,
        tab: 'echeances',
        filter: '',
        tone: e.jours <= 7 ? 'danger' : 'warning',
      }));
    return [...fromAlerts, ...fromEcheances];
  }, [alerts, contrats]);

  const nonLues = notifications.filter((n) => !lues.has(n.id));

  const persist = (set) => {
    // on ne garde que les identifiants encore présents pour éviter que la liste grossisse indéfiniment
    const actuels = new Set(notifications.map((n) => n.id));
    const nettoye = [...set].filter((id) => actuels.has(id));
    localStorage.setItem(READ_KEY, JSON.stringify(nettoye));
    setLues(new Set(nettoye));
  };

  const marquerLue = (n) => {
    persist(new Set([...lues, n.id]));
    onNavigate(n.tab, n.filter);
    setOpen(false);
  };

  const toutLire = () => persist(new Set(notifications.map((n) => n.id)));

  return (
    <div className="notif-bell" ref={ref}>
      <button
        type="button"
        className="notif-button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications (${nonLues.length} non lues)`}
      >
        🔔
        {nonLues.length > 0 && <span className="notif-count">{nonLues.length > 99 ? '99+' : nonLues.length}</span>}
      </button>
      {open && (
        <div className="topbar-dropdown notif-panel">
          <div className="notif-header">
            <strong>Notifications</strong>
            {nonLues.length > 0 && (
              <button type="button" className="link-button" onClick={toutLire}>
                Tout marquer comme lu
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="dropdown-empty">Aucune notification.</div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`dropdown-item notif-item notif-${n.tone} ${lues.has(n.id) ? 'notif-read' : ''}`}
                onClick={() => marquerLue(n)}
              >
                <span className="notif-icon">{n.icon}</span>
                <span>
                  <div className="dropdown-item-label">{n.titre}</div>
                  <div className="dropdown-item-sub">{n.detail}</div>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function TopBar({ contrats = [], sinistres = [], clients = [], alerts = [], onNavigate }) {
  return (
    <div className="topbar">
      <GlobalSearch contrats={contrats} sinistres={sinistres} clients={clients} onNavigate={onNavigate} />
      <NotificationBell alerts={alerts} contrats={contrats} onNavigate={onNavigate} />
    </div>
  );
}
