// Original fictional case T-01 / C-01 / R-01. No customer data or model calls.
export function createQuote({ alternative = false, clarified = false } = {}) {
  const lines = [
    { code: alternative ? 'DEMO-UNIT-07' : 'DEMO-UNIT-06', key: alternative ? 'unitAlternative' : 'unitBase', quantity: 4, unit: 'unit', price: alternative ? 510 : 480, source: 'T-01 §2.1 / C-01' },
    { code: 'DEMO-PUMP-25', key: 'pump', quantity: 2, unit: 'unit', price: 120, source: clarified ? 'T-01 §2.2 / Addendum 1' : 'T-01 §2.2 / C-01' },
    { code: 'DEMO-VALVE-01', key: 'valves', quantity: 2, unit: 'kit', price: 18, source: 'R-01 §3–4 / C-01' }
  ].map(line => ({ ...line, amount: line.quantity * line.price }));
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
  return { lines, subtotal, total: clarified ? subtotal : null, physicalValves: 4, needsReview: true, unresolved: clarified ? [] : ['pump-supply-voltage'] };
}

export function checkSupplyVoltage(voltage) {
  return Number(voltage) === 230;
}
