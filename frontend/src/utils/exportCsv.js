// Export CSV compatible Excel (séparateur « ; », BOM UTF-8 pour les accents).

function escapeCell(value) {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * @param {string} filename  nom du fichier sans extension
 * @param {Array<{label: string, value: (row: object) => any}>} columns
 * @param {Array<object>} rows
 */
export function exportCsv(filename, columns, rows) {
  const header = columns.map((c) => escapeCell(c.label)).join(';');
  const lines = rows.map((row) => columns.map((c) => escapeCell(c.value(row))).join(';'));
  const csv = '\uFEFF' + [header, ...lines].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filename}_${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
