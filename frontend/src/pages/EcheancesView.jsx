import React, { useMemo, useState } from 'react';
import { getEcheances, NIVEAUX, formatDateFr, nomClientContrat } from '../utils/echeances';
import { exportCsv } from '../utils/exportCsv';

const FILTRES = [
  { id: 'expire', label: 'Échus', test: (e) => e.jours < 0 },
  { id: '7', label: '≤ 7 jours', test: (e) => e.jours >= 0 && e.jours <= 7 },
  { id: '30', label: '≤ 30 jours', test: (e) => e.jours >= 0 && e.jours <= 30 },
  { id: '60', label: '≤ 60 jours', test: (e) => e.jours >= 0 && e.jours <= 60 },
  { id: 'tous', label: 'Tous', test: () => true },
];

function libelleJours(jours) {
  if (jours < 0) return `Échu depuis ${-jours} j`;
  if (jours === 0) return "Aujourd'hui";
  return `Dans ${jours} j`;
}

export default function EcheancesView({ contrats = [], onOpenContrat }) {
  const echeances = useMemo(() => getEcheances(contrats), [contrats]);
  const [filtre, setFiltre] = useState('60');

  const compte = (id) => echeances.filter(FILTRES.find((f) => f.id === id).test).length;
  const visibles = echeances.filter(FILTRES.find((f) => f.id === filtre).test);

  const handleExport = () =>
    exportCsv('echeances_contrats', [
      { label: 'N° contrat', value: (e) => e.contrat.id },
      { label: 'Client', value: (e) => nomClientContrat(e.contrat) },
      { label: 'Type', value: (e) => e.contrat.type_contrat || e.contrat.type },
      { label: 'Statut', value: (e) => e.contrat.statut },
      { label: 'Date de fin', value: (e) => formatDateFr(e.contrat.date_fin) },
      { label: 'Jours restants', value: (e) => e.jours },
      { label: 'Niveau', value: (e) => NIVEAUX[e.niveau].label },
      { label: 'Prime annuelle', value: (e) => e.contrat.prime_annuelle },
    ], visibles);

  return (
    <section className="page-view active">
      <header className="page-header">
        <div>
          <h1 className="page-title">Échéances & renouvellements</h1>
          <p className="page-subtitle">
            Rappels automatiques à J-60, J-30 et J-7 avant la date de fin des contrats non résiliés.
          </p>
        </div>
        <button className="btn-secondary" onClick={handleExport} disabled={!visibles.length}>
          ⬇ Exporter CSV ({visibles.length})
        </button>
      </header>

      <div className="kpi-grid echeances-kpis">
        {[
          ['expire', 'Échus non régularisés'],
          ['7', 'Sous 7 jours'],
          ['30', 'Sous 30 jours'],
          ['60', 'Sous 60 jours'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`kpi-card kpi-clickable ${filtre === id ? 'kpi-selected' : ''}`}
            onClick={() => setFiltre(id)}
          >
            <div className="kpi-label">{label}</div>
            <div className="kpi-value">{compte(id)}</div>
          </button>
        ))}
      </div>

      <div className="filter-chips">
        {FILTRES.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`chip ${filtre === f.id ? 'chip-active' : ''}`}
            onClick={() => setFiltre(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="table-card" style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>ÉCHÉANCE</th>
              <th>N° CONTRAT</th>
              <th>CLIENT</th>
              <th>TYPE</th>
              <th>DATE DE FIN</th>
              <th>STATUT</th>
              <th>PRIME A.</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                  Aucun contrat dans cette période.
                </td>
              </tr>
            ) : (
              visibles.map((e) => {
                const n = NIVEAUX[e.niveau];
                return (
                  <tr key={e.contrat.id}>
                    <td>
                      <span className="echeance-badge" style={{ color: n.color, backgroundColor: n.bg }}>
                        {n.label} · {libelleJours(e.jours)}
                      </span>
                    </td>
                    <td className="cell-bold">{e.contrat.id}</td>
                    <td className="cell-bold">{nomClientContrat(e.contrat)}</td>
                    <td style={{ textTransform: 'uppercase', fontSize: '11px', fontWeight: 600, color: '#4f46e5' }}>
                      {e.contrat.type_contrat || e.contrat.type || 'N/A'}
                    </td>
                    <td>{formatDateFr(e.contrat.date_fin)}</td>
                    <td>
                      <span className={`status-badge status-${e.contrat.statut}`}>{e.contrat.statut}</span>
                    </td>
                    <td>
                      {e.contrat.prime_annuelle
                        ? `${Number(e.contrat.prime_annuelle).toLocaleString('fr-FR')} DT`
                        : 'N/A'}
                    </td>
                    <td>
                      <button className="btn-secondary btn-small" onClick={() => onOpenContrat?.(e.contrat.id)}>
                        Voir le contrat
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
