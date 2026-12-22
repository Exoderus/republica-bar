/* Republica | Bar — read-only urgent stock dashboard. */
const numericValue = value => value == null || value === '' ||
  !Number.isFinite(Number(value)) ? null : Number(value);

export function stockUrgencies(stockRows) {
  const rows = Array.isArray(stockRows) ? stockRows.filter(row => row && !row.archived) : [];
  const urgent = [];
  let uncounted = 0, missingThresholds = 0, knownActive = 0;
  for (const row of rows) {
    const quantity = numericValue(row.quantity);
    if (quantity == null) { uncounted++; continue; }
    if (!row.active) continue;
    knownActive++;
    const reorder = numericValue(row.reorder_point);
    const safety = numericValue(row.safety_stock);
    if (reorder == null) missingThresholds++;
    const zero = quantity <= 0;
    if (!zero && (reorder == null || quantity > reorder)) continue;
    const target = reorder == null && safety == null ? null : Math.max(reorder ?? 0, safety ?? 0);
    urgent.push({ name: row.name, unit: row.base_unit, quantity, reorder, zero,
      toBuy: target == null ? null : Math.max(0, target - quantity) });
  }
  urgent.sort((a, b) => Number(b.zero) - Number(a.zero) ||
    ((a.quantity / (a.reorder > 0 ? a.reorder : 1)) -
     (b.quantity / (b.reorder > 0 ? b.reorder : 1))) ||
    String(a.name).localeCompare(String(b.name), 'ro'));
  return { urgent, zero: urgent.filter(row => row.zero).length,
    critical: urgent.filter(row => !row.zero).length, uncounted, missingThresholds, knownActive };
}

export function urgentStockPanel(app, stockRows, ui) {
  const { h, panel, table } = ui;
  const data = stockUrgencies(stockRows);
  const fmt = (value, unit) => {
    if (value == null) return '—';
    const scale = unit === 'ml' && Math.abs(value) >= 1000 ? 1000 : 1;
    const label = unit === 'pcs' ? 'buc.' : scale === 1000 ? 'l' : unit;
    return new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 3 }).format(value / scale) + ' ' + (label || '');
  };
  return panel('De cumpărat urgent',
    h('div', { class: 'urgent-counts' },
      h('div', { class: 'urgent-zero' }, h('strong', {}, data.zero), 'Stoc epuizat'),
      h('div', { class: 'urgent-critical' }, h('strong', {}, data.critical), 'Stoc critic')),
    data.urgent.length ? table(['Produs / stare', 'Stoc', 'De cumpărat*'],
      data.urgent.map(row => [
        h('div', {}, h('strong', {}, row.name),
          h('div', { class: row.zero ? 'urgent-zero-text' : 'urgent-critical-text' },
            row.zero ? 'EPUIZAT' : 'CRITIC',
            row.reorder == null ? '' : ' · Prag ' + fmt(row.reorder, row.unit))),
        h('strong', { class: row.zero ? 'urgent-zero-text' : 'urgent-critical-text' }, fmt(row.quantity, row.unit)),
        row.toBuy == null ? 'Verifică pragul' : h('strong', {}, fmt(row.toBuy, row.unit))
      ])) : h('p', {}, data.knownActive
        ? 'Niciun articol inventariat nu este epuizat sau la/sub pragul configurat.'
        : 'Nu există încă stocuri active inventariate. Verifică inventarul înainte de aprovizionare.'),
    data.urgent.length ? h('p', { class: 'urgent-note' }, '* Cantitate minimă pentru refacerea rezervei configurate; fără consumul estimat al evenimentelor.') : null,
    data.uncounted > 0 ? h('p', { class: 'urgent-note' }, data.uncounted + ' articole fără stoc de deschidere — nu sunt considerate stoc zero.') : null,
    data.missingThresholds > 0 ? h('p', { class: 'urgent-note' }, data.missingThresholds + ' articole inventariate fără prag de reaprovizionare configurat.') : null,
    app.button('Stoc și inventar', () => app.go('stock')));
}
