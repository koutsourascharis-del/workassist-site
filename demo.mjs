// Fictional equipment schedule and selection logic for the website example.
// No customer data, live model calls or external services.

export const requirements = {
  heatPump: {
    heating: 14.0,
    cooling: 11.0,
    waterSupply: 45,
    waterReturn: 40,
    outdoor: 7,
    voltage: 230
  },
  pump: {
    q: 2.50,
    h: 4.00,
    pressureLimit: 6.00,
    voltage: 230
  }
};

export const catalogue = [
  {
    kind: 'heatPump', code: 'HP-12',
    heating: 12.0, cooling: 9.5, waterSupply: 45, waterReturn: 40, outdoor: 7,
    voltage: 230, cop: 3.9, maxPressure: 6.0, price: 4200
  },
  {
    kind: 'heatPump', code: 'HP-14',
    heating: 14.0, cooling: 11.0, waterSupply: 45, waterReturn: 40, outdoor: 7,
    voltage: 230, cop: 4.1, maxPressure: 6.0, price: 4800
  },
  {
    kind: 'heatPump', code: 'HP-16',
    heating: 16.0, cooling: 12.5, waterSupply: 45, waterReturn: 40, outdoor: 7,
    voltage: 230, cop: 4.3, maxPressure: 6.0, price: 5500
  },
  {
    kind: 'heatPump', code: 'HP-16-400',
    heating: 16.0, cooling: 12.5, waterSupply: 45, waterReturn: 40, outdoor: 7,
    voltage: 400, cop: 4.3, maxPressure: 6.0, price: 5100
  },
  {
    kind: 'pump', code: 'P-20',
    voltage: 230, efficiency: 62, maxPressure: 10.0, shutOffPressure: 5.48, price: 260,
    curve: [[0, 4.80], [1.0, 4.20], [1.5, 3.60], [2.0, 2.70]]
  },
  {
    kind: 'pump', code: 'P-25',
    voltage: 230, efficiency: 68, maxPressure: 10.0, shutOffPressure: 5.86, price: 340,
    curve: [[0, 8.60], [1.0, 7.20], [2.0, 5.310], [3.0, 2.706]]
  },
  {
    kind: 'pump', code: 'P-32',
    voltage: 230, efficiency: 74, maxPressure: 10.0, shutOffPressure: 5.70, price: 350,
    curve: [[0, 7.00], [1.0, 6.80], [2.0, 5.600], [3.0, 3.500]]
  },
  {
    kind: 'pump', code: 'P-40-400',
    voltage: 400, efficiency: 76, maxPressure: 10.0, shutOffPressure: 5.90, price: 310,
    curve: [[0, 9.00], [1.0, 8.20], [2.0, 6.900], [3.0, 4.800]]
  }
];

export function curveSegment(curve, q) {
  if (!Array.isArray(curve) || curve.length < 2 || q < curve[0][0] || q > curve[curve.length - 1][0]) return null;
  for (let i = 1; i < curve.length; i += 1) {
    const [q0, h0] = curve[i - 1];
    const [q1, h1] = curve[i];
    if (q <= q1) return { q0, h0, q1, h1 };
  }
  return null;
}

export function interpolateHead(curve, q) {
  const segment = curveSegment(curve, q);
  if (!segment) return null;
  const { q0, h0, q1, h1 } = segment;
  if (q1 === q0) return h0;
  return h0 + ((q - q0) / (q1 - q0)) * (h1 - h0);
}

function evaluateHeatPump(item, req) {
  if (item.voltage !== req.voltage) return { ...item, status: 'rejectedVoltage' };
  if (item.heating < req.heating || item.cooling < req.cooling) return { ...item, status: 'rejectedCapacity' };
  return { ...item, status: 'valid' };
}

export function selectHeatPump(req = requirements.heatPump) {
  const evaluated = catalogue.filter(item => item.kind === 'heatPump').map(item => evaluateHeatPump(item, req));
  const valid = evaluated.filter(item => item.status === 'valid').sort((a, b) => a.price - b.price || a.code.localeCompare(b.code));
  return { chosen: valid[0] ?? null, alternative: valid[1] ?? null, evaluated, valid };
}

function evaluatePump(item, req) {
  if (item.voltage !== req.voltage) return { ...item, status: 'rejectedVoltage', headAtDuty: null, marginPct: null };
  const headAtDuty = interpolateHead(item.curve, req.q);
  if (headAtDuty === null) return { ...item, status: 'rejectedCurve', headAtDuty: null, marginPct: null };
  const marginPct = ((headAtDuty - req.h) / req.h) * 100;
  if (headAtDuty < req.h) return { ...item, status: 'rejectedHead', headAtDuty, marginPct };
  if (item.shutOffPressure > req.pressureLimit) return { ...item, status: 'rejectedPressure', headAtDuty, marginPct };
  return { ...item, status: 'valid', headAtDuty, marginPct };
}

export function selectPump(req = requirements.pump) {
  const evaluated = catalogue.filter(item => item.kind === 'pump').map(item => evaluatePump(item, req));
  const valid = evaluated
    .filter(item => item.status === 'valid')
    .sort((a, b) => a.price - b.price || a.code.localeCompare(b.code))
    .map(item => ({
      ...item,
      pricePremiumPct: validPricePremium(item, evaluated)
    }));
  return { chosen: valid[0] ?? null, alternative: valid[1] ?? null, evaluated, valid };
}

function validPricePremium(item, evaluated) {
  const cheapest = evaluated
    .filter(entry => entry.status === 'valid')
    .sort((a, b) => a.price - b.price || a.code.localeCompare(b.code))[0];
  return cheapest ? ((item.price - cheapest.price) / cheapest.price) * 100 : 0;
}

export function createQuote({ scenario = 'calculator' } = {}) {
  const hpSelection = selectHeatPump();
  const pumpSelection = selectPump();
  const heatPump = hpSelection.chosen;
  const calculatorPump = pumpSelection.chosen;
  const alternativePump = pumpSelection.alternative;
  const useEstimator = scenario === 'estimator' && alternativePump;
  const pump = useEstimator ? alternativePump : calculatorPump;

  const roles = {};
  for (const item of hpSelection.evaluated) {
    roles[item.code] = item.code === heatPump?.code ? 'selected' : item.status === 'valid' ? 'alternative' : item.status;
  }
  for (const item of pumpSelection.evaluated) {
    roles[item.code] = item.code === pump?.code ? 'selected' : item.status === 'valid' ? 'alternative' : item.status;
  }
  const evaluatedByCode = new Map([...hpSelection.evaluated, ...pumpSelection.evaluated].map(item => [item.code, item]));
  const schedule = catalogue.map(item => ({ ...item, ...(evaluatedByCode.get(item.code) ?? {}), role: roles[item.code] }));

  const lines = [
    { code: heatPump.code, itemKey: 'heatPump', quantity: 1, unit: 'unit', price: heatPump.price, amount: heatPump.price },
    { code: pump.code, itemKey: 'pump', quantity: 1, unit: 'unit', price: pump.price, amount: pump.price }
  ];
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const trace = {
    code: pump.code,
    q: requirements.pump.q,
    requiredH: requirements.pump.h,
    headAtDuty: pump.headAtDuty,
    marginPct: pump.marginPct,
    shutOffPressure: pump.shutOffPressure,
    pressureLimit: requirements.pump.pressureLimit,
    segment: curveSegment(pump.curve, requirements.pump.q)
  };

  return {
    scenario: useEstimator ? 'estimator' : 'calculator',
    requirements,
    heatPump,
    pump,
    calculatorPump,
    alternativePump,
    heatPumpSelection: hpSelection,
    pumpSelection,
    pumpOptions: pumpSelection.valid,
    schedule,
    lines,
    subtotal,
    total: subtotal,
    trace,
    comparison: {
      calculator: calculatorPump,
      alternative: alternativePump,
      pricePremiumPct: alternativePump && calculatorPump
        ? ((alternativePump.price - calculatorPump.price) / calculatorPump.price) * 100
        : 0
    },
    needsReview: true
  };
}
