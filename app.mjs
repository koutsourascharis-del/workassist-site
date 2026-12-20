import { createQuote } from './demo.mjs?v=20261221e';

const c = JSON.parse(document.getElementById('copy').textContent);
const locale = c.lang === 'el' ? 'el-CY' : 'en-CY';
const money = n => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(n);
const money0 = n => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const num = (n, digits = 1) => new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const auto = n => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n);
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const state = { step: 1, confirmed: false, scenario: 'calculator', view: 'document' };
const byId = id => document.getElementById(id);

function statusText(role) {
  return c[`status${role[0].toUpperCase()}${role.slice(1)}`];
}

function badge(role) {
  return `<span class="badge ${role}">${escapeHtml(statusText(role))}</span>`;
}

function dataHpRows(schedule) {
  return schedule.filter(item => item.kind === 'heatPump').map(item => `<tr><td><strong>${item.code}</strong></td><td>${num(item.heating, 1)}</td><td>${num(item.cooling, 1)}</td><td>${auto(item.waterSupply)}/${auto(item.waterReturn)}°C · ${auto(item.outdoor)}°C</td><td>${item.voltage}</td><td>COP ${num(item.cop, 1)}</td><td>${money0(item.price)}</td></tr>`).join('');
}

function dataPumpRows(schedule) {
  return schedule.filter(item => item.kind === 'pump').map(item => `<tr><td><strong>${item.code}</strong></td><td>${item.voltage}</td><td>${num(item.efficiency, 0)}%</td><td>${num(item.maxPressure, 1)}</td><td>${num(item.shutOffPressure, 2)}</td><td>${auto(Math.max(...item.curve.map(point => point[0])))}</td><td class="curve-cell">${item.curve.map(([q, h]) => `${auto(q)}/${auto(h)}`).join(' · ')}</td><td>${money0(item.price)}</td></tr>`).join('');
}

function hpCalcRows(schedule) {
  return schedule.filter(item => item.kind === 'heatPump').map(item => `<tr class="schedule-row ${item.role}"><td><strong>${item.code}</strong></td><td>${num(item.heating, 1)}</td><td>${num(item.cooling, 1)}</td><td>${item.voltage}</td><td>COP ${num(item.cop, 1)}</td><td>${badge(item.role)}</td></tr>`).join('');
}

function pumpCalcRows(schedule) {
  return schedule.filter(item => item.kind === 'pump').map(item => `<tr class="schedule-row ${item.role}"><td><strong>${item.code}</strong></td><td>${item.headAtDuty == null ? '—' : `<strong>${auto(item.headAtDuty)} m</strong><small>${item.marginPct >= 0 ? '+' : ''}${num(item.marginPct, 1)}%</small>`}</td><td>${item.shutOffPressure == null ? '—' : `${num(item.shutOffPressure, 2)} bar`}</td><td>${money0(item.price)}</td><td>${badge(item.role)}</td></tr>`).join('');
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
    const selected = pump.code === quote.trace.code;
    const points = pump.curve.map(([q, h]) => `${x(q).toFixed(1)},${y(h).toFixed(1)}`).join(' ');
    const last = pump.curve[pump.curve.length - 1];
    return `<polyline class="chart-curve ${selected ? 'is-selected' : ''}" points="${points}"/><text class="chart-curve-label ${selected ? 'is-selected' : ''}" x="${x(last[0]) + 4}" y="${y(last[1]) + 3}">${pump.code}</text>`;
  }).join('');
  const req = quote.requirements.pump;
  return `<title>${escapeHtml(c.chartLabel)}</title>${grid.join('')}<line class="chart-duty-line" x1="${x(req.q)}" y1="${top}" x2="${x(req.q)}" y2="${top + plotH}"/><circle class="chart-duty-point" cx="${x(req.q)}" cy="${y(req.h)}" r="4"/><text class="chart-axis-label" x="${left + plotW / 2}" y="${height - 2}" text-anchor="middle">Q (m³/h)</text><text class="chart-axis-label" x="12" y="${top + plotH / 2}" text-anchor="middle" transform="rotate(-90 12 ${top + plotH / 2})">H (m)</text><circle class="chart-point" cx="${x(quote.trace.q)}" cy="${y(quote.trace.headAtDuty)}" r="4"/><text class="chart-point-label" x="${x(quote.trace.q)}" y="${y(quote.trace.headAtDuty) - 8}" text-anchor="middle">${quote.trace.code}</text>${curves}`;
}

function render() {
  const calcQuote = createQuote({ scenario: 'calculator' });
  const quote = createQuote({ scenario: state.scenario });
  const estimator = quote.scenario === 'estimator';

  byId('data-hp-rows').innerHTML = dataHpRows(calcQuote.schedule);
  byId('data-pump-rows').innerHTML = dataPumpRows(calcQuote.schedule);
  byId('hp-calc-rows').innerHTML = hpCalcRows(calcQuote.schedule);
  byId('pump-calc-rows').innerHTML = pumpCalcRows(calcQuote.schedule);
  byId('calc-trace').innerHTML = traceHtml(calcQuote.trace);
  byId('pump-chart').innerHTML = chartHtml(calcQuote);
  byId('confirm-data').checked = state.confirmed;
  byId('lock-hint').hidden = state.confirmed;
  byId('confirmed-badge').hidden = !state.confirmed;
  byId('quotation').className = `quotation ${state.view}`;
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
  byId('decision-text').textContent = estimator ? c.decisionEstimator : c.decisionCalculator;
  byId('review-note').classList.toggle('clarified', estimator);
  document.querySelectorAll('.compare-card').forEach(card => {
    card.classList.toggle('is-selected', card.dataset.pump === quote.pump.code);
  });

  document.querySelectorAll('[data-step-panel]').forEach(panel => {
    panel.hidden = Number(panel.dataset.stepPanel) !== state.step;
  });
  document.querySelectorAll('.step-chip').forEach(chip => {
    const n = Number(chip.dataset.step);
    const locked = n >= 4 && !state.confirmed;
    chip.classList.toggle('is-current', n === state.step);
    chip.classList.toggle('is-done', n < state.step && !locked);
    chip.classList.toggle('is-upcoming', n > state.step && !locked);
    chip.classList.toggle('is-locked', locked);
    if (n === state.step) chip.setAttribute('aria-current', 'step');
    else chip.removeAttribute('aria-current');
    if (locked) chip.setAttribute('aria-disabled', 'true');
    else chip.removeAttribute('aria-disabled');
  });

  byId('step-counter').textContent = `${c.stepWord} ${state.step} ${c.stepOf} 6`;
  byId('step-back').disabled = state.step === 1;
  const next = byId('step-next');
  if (state.step === 6) {
    next.textContent = c.restartFlow;
    next.disabled = false;
  } else {
    next.textContent = c.nextStep;
    next.disabled = state.step === 3 && !state.confirmed;
  }
  byId('scenario-calculator').setAttribute('aria-pressed', String(!estimator));
  byId('scenario-estimator').setAttribute('aria-pressed', String(estimator));
  byId('document-view').setAttribute('aria-pressed', String(state.view === 'document'));
  byId('spreadsheet-view').setAttribute('aria-pressed', String(state.view === 'spreadsheet'));
}

function showStep(step) {
  state.step = step;
  render();
  const heading = document.querySelector(`[data-step-panel="${step}"] h4`);
  heading?.focus();
}

function resetFlow() {
  state.step = 1;
  state.confirmed = false;
  state.scenario = 'calculator';
  state.view = 'document';
  render();
  const heading = document.querySelector('[data-step-panel="1"] h4');
  heading?.focus();
}

byId('step-next').addEventListener('click', () => {
  if (state.step === 6) { resetFlow(); return; }
  if (state.step === 3 && !state.confirmed) return;
  if (state.step + 1 >= 4 && !state.confirmed) return;
  showStep(state.step + 1);
});
byId('step-back').addEventListener('click', () => {
  if (state.step > 1) showStep(state.step - 1);
});
byId('confirm-data').addEventListener('change', event => {
  state.confirmed = event.target.checked;
  if (!state.confirmed && state.step > 3) state.step = 3;
  render();
});
byId('scenario-calculator').addEventListener('click', () => { state.scenario = 'calculator'; render(); });
byId('scenario-estimator').addEventListener('click', () => { state.scenario = 'estimator'; render(); });
for (const view of ['document', 'spreadsheet']) byId(`${view}-view`).addEventListener('click', () => { state.view = view; render(); });
byId('reset').addEventListener('click', resetFlow);
const contactForm = byId('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const data = new FormData(contactForm);
    const name = String(data.get('name') || '').trim();
    const company = String(data.get('company') || '').trim();
    const email = String(data.get('email') || '').trim();
    const message = String(data.get('message') || '').trim();
    const body = [
      `${c.formName}: ${name}`,
      company ? `${c.formCompany}: ${company}` : null,
      `${c.formEmail}: ${email}`,
      '',
      message
    ].filter(line => line !== null).join('\n');
    const subject = `${c.formSubject} — ${name}`;
    const status = byId('form-status');
    if (status) { status.textContent = c.formStatus; status.hidden = false; }
    window.location.href = `mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}
render();
