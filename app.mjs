import { createQuote } from './demo.mjs?v=20261220d';

const c = JSON.parse(document.getElementById('copy').textContent);
const locale = c.lang === 'el' ? 'el-CY' : 'en-CY';
const money = n => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(n);
const money0 = n => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const num = (n, digits = 1) => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const auto = n => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n);
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const state = { scenario: 'calculator', view: 'document' };
const byId = id => document.getElementById(id);

function statusText(role) {
  return c[`status${role[0].toUpperCase()}${role.slice(1)}`];
}

function scheduleHtml(schedule) {
  return schedule.map(item => {
    const isHp = item.kind === 'heatPump';
    const curve = isHp ? '—' : item.curve.map(([q, h]) => `${auto(q)}/${auto(h)}`).join(' · ');
    const conditions = isHp ? `${auto(item.waterSupply)}/${auto(item.waterReturn)}°C · ${auto(item.outdoor)}°C` : '—';
    const efficiency = isHp ? `COP ${num(item.cop, 1)}` : `${num(item.efficiency, 0)}%`;
    const qMax = isHp ? '—' : auto(Math.max(...item.curve.map(point => point[0])));
    return `<tr class="schedule-row ${item.role}" data-code="${item.code}"><td><strong>${item.code}</strong></td><td>${escapeHtml(isHp ? c.heatPump : c.pump)}</td><td>${isHp ? num(item.heating, 1) : '—'}</td><td>${isHp ? num(item.cooling, 1) : '—'}</td><td>${conditions}</td><td>${item.voltage}</td><td>${efficiency}</td><td>${num(item.maxPressure, 1)}</td><td>${isHp ? '—' : num(item.shutOffPressure, 2)}</td><td>${qMax}</td><td class="curve-cell">${curve}</td><td>${money0(item.price)}</td><td><span class="badge ${item.role}">${escapeHtml(statusText(item.role))}</span></td></tr>`;
  }).join('');
}

function traceHtml(trace) {
  const seg = trace.segment;
  const tight = trace.marginPct < 5;
  const margin = `${trace.marginPct >= 0 ? '+' : ''}${num(trace.marginPct, 1)}%${tight ? ` (${c.traceWarn})` : ''}`;
  const formula = `H(${auto(trace.q)}) = ${auto(seg.h0)} + (${auto(trace.q)} − ${auto(seg.q0)})/(${auto(seg.q1)} − ${auto(seg.q0)}) × (${auto(seg.h1)} − ${auto(seg.h0)}) = ${auto(trace.headAtDuty)} m`;
  return `<p class="trace-demand">${escapeHtml(c.traceDemand)}</p><p><span class="trace-label">${escapeHtml(c.traceCurveLabel)} (${trace.code})</span><span class="trace-value">(${auto(seg.q0)}, ${auto(seg.h0)}) → (${auto(seg.q1)}, ${auto(seg.h1)})</span></p><p><span class="trace-label">${escapeHtml(c.traceFormulaLabel)}</span><code class="trace-formula">${formula}</code></p><p><span class="trace-label">${escapeHtml(c.traceResultLabel)}</span><strong>${auto(trace.headAtDuty)} m</strong> · <span>${escapeHtml(c.traceMarginLabel)}</span> <strong class="${tight ? 'warn' : 'good'}">${margin}</strong></p><p><span class="trace-label">${escapeHtml(c.tracePressureLabel)}</span><strong class="${tight ? 'warn' : 'good'}">${num(trace.shutOffPressure, 2)} bar</strong> <span class="muted">(${escapeHtml(c.traceLimitLabel)} ${num(trace.pressureLimit, 2)} bar)</span></p>`;
}

function chartHtml(quote) {
  const width = 400, height = 230, left = 44, right = 16, top = 16, bottom = 34;
  const plotW = width - left - right, plotH = height - top - bottom;
  const xMax = 3.5, yMax = 10;
  const x = q => left + (q / xMax) * plotW;
  const y = h => top + (1 - h / yMax) * plotH;
  const grid = [];
  for (const qv of [0, 1, 2, 3]) {
    grid.push(`<line class="chart-grid" x1="${x(qv)}" y1="${top}" x2="${x(qv)}" y2="${top + plotH}"/><text class="chart-tick" x="${x(qv)}" y="${height - 14}" text-anchor="middle">${auto(qv)}</text>`);
  }
  for (const hv of [0, 2, 4, 6, 8, 10]) {
    grid.push(`<line class="chart-grid" x1="${left}" y1="${y(hv)}" x2="${left + plotW}" y2="${y(hv)}"/><text class="chart-tick" x="${left - 8}" y="${y(hv) + 3}" text-anchor="end">${auto(hv)}</text>`);
  }
  const curves = quote.pumpOptions.map(pump => {
    const selected = pump.code === quote.pump.code;
    const points = pump.curve.map(([q, h]) => `${x(q).toFixed(1)},${y(h).toFixed(1)}`).join(' ');
    const last = pump.curve[pump.curve.length - 1];
    return `<polyline class="chart-curve ${selected ? 'is-selected' : ''}" points="${points}"/><text class="chart-curve-label ${selected ? 'is-selected' : ''}" x="${x(last[0]) + 4}" y="${y(last[1]) + 3}">${pump.code}</text>`;
  }).join('');
  const req = quote.requirements.pump;
  return `<title>${escapeHtml(c.chartLabel)}</title>${grid.join('')}<line class="chart-duty-line" x1="${x(req.q)}" y1="${top}" x2="${x(req.q)}" y2="${top + plotH}"/><circle class="chart-duty-point" cx="${x(req.q)}" cy="${y(req.h)}" r="4"/><text class="chart-axis-label" x="${left + plotW / 2}" y="${height - 2}" text-anchor="middle">Q (m³/h)</text><text class="chart-axis-label" x="12" y="${top + plotH / 2}" text-anchor="middle" transform="rotate(-90 12 ${top + plotH / 2})">H (m)</text><circle class="chart-point ${quote.scenario === 'estimator' ? 'is-alternative' : ''}" cx="${x(quote.trace.q)}" cy="${y(quote.trace.headAtDuty)}" r="4"/><text class="chart-point-label" x="${x(quote.trace.q)}" y="${y(quote.trace.headAtDuty) - 8}" text-anchor="middle">${quote.pump.code}</text>${curves}`;
}

function render() {
  const quote = createQuote({ scenario: state.scenario });
  const estimator = quote.scenario === 'estimator';
  byId('schedule-rows').innerHTML = scheduleHtml(quote.schedule);
  byId('calc-trace').innerHTML = traceHtml(quote.trace);
  byId('pump-chart').innerHTML = chartHtml(quote);
  byId('quote-lines').replaceChildren(...quote.lines.map(line => {
    const row = document.createElement('tr');
    const item = document.createElement('td');
    const title = document.createElement('strong'); title.textContent = c[line.itemKey];
    const code = document.createElement('small'); code.textContent = line.code;
    item.append(title, code); row.append(item);
    for (const value of [`${line.quantity} ${c[line.unit]}`, money(line.price), money(line.amount)]) {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    }
    return row;
  }));
  byId('subtotal').textContent = money(quote.subtotal);
  byId('total').textContent = money(quote.total);
  byId('review-title').textContent = estimator ? c.estimatorChosenTitle : c.estimatorReviewTitle;
  byId('review-text').textContent = estimator ? c.estimatorChosenText : c.estimatorReviewText;
  byId('review-note').classList.toggle('clarified', estimator);
  byId('estimator-action').textContent = estimator ? c.estimatorRevert : c.estimatorOverride;
  byId('estimator-action').setAttribute('aria-pressed', String(estimator));
  byId('scenario-calculator').setAttribute('aria-pressed', String(!estimator));
  byId('scenario-estimator').setAttribute('aria-pressed', String(estimator));
  byId('document-view').setAttribute('aria-pressed', String(state.view === 'document'));
  byId('spreadsheet-view').setAttribute('aria-pressed', String(state.view === 'spreadsheet'));
  byId('quotation').className = `quotation ${state.view}`;
}

byId('scenario-calculator').addEventListener('click', () => { state.scenario = 'calculator'; render(); });
byId('scenario-estimator').addEventListener('click', () => { state.scenario = 'estimator'; render(); });
byId('estimator-action').addEventListener('click', () => {
  state.scenario = state.scenario === 'estimator' ? 'calculator' : 'estimator';
  render();
});
for (const view of ['document', 'spreadsheet']) byId(`${view}-view`).addEventListener('click', () => { state.view = view; render(); });
byId('reset').addEventListener('click', () => {
  state.scenario = 'calculator';
  state.view = 'document';
  render();
});
render();
