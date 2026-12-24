// Levelized cost of hydrogen from water electrolysis. Pure functions, no DOM.
// Real (inflation-free) dollars; one plant, constant output, no degradation.

export const HOURS = 8760;

/** Capital recovery factor: turns a present cost into an equal yearly payment. */
export function crf(rate, years) {
  return rate ? rate * (1 + rate) ** years / ((1 + rate) ** years - 1) : 1 / years;
}

/**
 * p: {
 *   mw,        electrolyzer size, MW of power in
 *   capex,     installed cost, $/kW
 *   kwhPerKg,  system energy use, kWh per kg H2
 *   cf,        capacity factor, 0..1
 *   power,     electricity price, $/MWh
 *   om,        fixed O&M, share of capex per year
 *   stackCost, stack replacement, share of capex
 *   stackLife, stack life, operating hours
 *   wacc,      discount rate (real)
 *   life,      plant life, years
 *   water,     litres per kg; waterPrice, $/m³
 *   credit,    optional production credit, $/kg (any value you enter; none assumed)
 * }
 */
export function lcoh(p) {
  const kw = p.mw * 1000, capex = kw * p.capex;
  const kg = kw * HOURS * p.cf / p.kwhPerKg;
  const R = crf(p.wacc, p.life);
  // stack swaps: whenever cumulative run-hours pass a multiple of stack life (not in the final year)
  const hoursPerYear = HOURS * p.cf, swaps = [];
  for (let y = 1; y < p.life; y++) if (Math.floor(y * hoursPerYear / p.stackLife) > Math.floor((y - 1) * hoursPerYear / p.stackLife)) swaps.push(y);
  const stackPV = swaps.reduce((s, y) => s + capex * p.stackCost / (1 + p.wacc) ** y, 0);
  const parts = {
    capital: capex * R / kg,
    om: capex * p.om / kg,
    stack: stackPV * R / kg,
    power: p.kwhPerKg * p.power / 1000,
    water: p.water / 1000 * p.waterPrice,
  };
  const gross = Object.values(parts).reduce((a, b) => a + b, 0);
  return { parts, gross, total: gross - (p.credit || 0), kg, swaps, crf: R };
}

/** Electricity price ($/MWh) that brings LCOH to `target` $/kg, holding everything else. */
export function powerFor(p, target) {
  const { total } = lcoh({ ...p, power: 0 });
  return (target - total) * 1000 / p.kwhPerKg;
}

/** One-at-a-time sensitivity. ranges: { key: [low, high] }. Sorted by swing. */
export function tornado(p, ranges) {
  return Object.entries(ranges).map(([k, [lo, hi]]) => ({ key: k, lo, hi, low: lcoh({ ...p, [k]: lo }).total, high: lcoh({ ...p, [k]: hi }).total }))
    .sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low));
}
