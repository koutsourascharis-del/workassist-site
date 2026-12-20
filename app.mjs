import { createQuote, checkSupplyVoltage } from './demo.mjs';

const c = JSON.parse(document.getElementById('copy').textContent);
const money = n => new Intl.NumberFormat(c.lang === 'el' ? 'el-CY' : 'en-CY', { style: 'currency', currency: 'EUR' }).format(n);
const state = { alternative: false, clarified: false, view: 'document' };
const byId = id => document.getElementById(id);

function render() {
  const quote = createQuote(state);
  byId('quote-lines').replaceChildren(...quote.lines.map(line => {
    const row = document.createElement('tr');
    const item = document.createElement('td');
    const title = document.createElement('strong'); title.textContent = c[line.key];
    const code = document.createElement('small'); code.textContent = line.code;
    item.append(title, code); row.append(item);
    for (const value of [`${line.quantity} ${c[line.unit]}`, money(line.price), money(line.amount)]) {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    }
    return row;
  }));
  byId('subtotal').textContent = money(quote.subtotal);
  byId('total').textContent = quote.total === null ? '—' : money(quote.total);
  byId('total-label').textContent = state.clarified ? c.total : c.heldTotal;
  byId('model-note').textContent = state.alternative ? c.alternativeNote : c.baseNote;
  byId('review-title').textContent = state.clarified ? c.clarified : c.pending;
  byId('review-text').textContent = state.clarified ? c.clarifiedText : c.pendingText;
  byId('review-note').classList.toggle('clarified', state.clarified);
  byId('clarify').textContent = state.clarified ? c.resetClarification : c.clarify;
  byId('clarify').setAttribute('aria-pressed', String(state.clarified));
  byId('base').setAttribute('aria-pressed', String(!state.alternative));
  byId('alternative').setAttribute('aria-pressed', String(state.alternative));
  byId('document-view').setAttribute('aria-pressed', String(state.view === 'document'));
  byId('spreadsheet-view').setAttribute('aria-pressed', String(state.view === 'spreadsheet'));
  byId('quotation').className = `quotation ${state.view}`;
}

byId('base').addEventListener('click', () => { state.alternative = false; render(); });
byId('alternative').addEventListener('click', () => { state.alternative = true; render(); });
byId('clarify').addEventListener('click', () => { state.clarified = !state.clarified; render(); });
for (const view of ['document', 'spreadsheet']) byId(`${view}-view`).addEventListener('click', () => { state.view = view; render(); });
document.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
  const accepted = checkSupplyVoltage(button.dataset.answer === 'correct' ? 230 : 400);
  const feedback = byId('feedback');
  feedback.textContent = accepted ? c.correctFeedback : c.wrongFeedback;
  feedback.classList.toggle('correct', accepted); feedback.hidden = false;
  document.querySelectorAll('[data-answer]').forEach(answer => answer.setAttribute('aria-pressed', String(answer === button)));
}));
byId('reset').addEventListener('click', () => {
  state.alternative = false; state.clarified = false; state.view = 'document';
  byId('feedback').hidden = true; byId('feedback').textContent = '';
  document.querySelectorAll('[data-answer]').forEach(answer => answer.removeAttribute('aria-pressed'));
  document.querySelector('.accessories').open = false;
  render();
});
render();
