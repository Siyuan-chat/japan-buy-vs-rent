// @ts-nocheck
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const VERSION = '0.1.0';
export const SCHEMA_VERSION = '1';
const schema = JSON.parse(readFileSync(new URL('../../schemas/property-case.schema.json', import.meta.url), 'utf8'));
export const canonical = x => Array.isArray(x) ? '[' + x.map(canonical).join(',') + ']' : x !== null && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}' : JSON.stringify(x);
export const hash = x => createHash('sha256').update(canonical(x)).digest('hex');
export const get = (x, p) => p.split('/').slice(1).reduce((v, k) => v?.[k], x);
export function set(x, p, v) { const a = p.split('/').slice(1); const k = a.pop(); let t = x; for (const s of a) t = t[s] ??= {}; t[k] = v; }

// Small dependency-free interpreter for the exact JSON Schema keywords used here.
export function schemaErrors(value, spec = schema, path = '') {
  const out = [];
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  const types = Array.isArray(spec.type) ? spec.type : [spec.type];
  if (spec.type && !types.some(t => t === type || t === 'integer' && Number.isInteger(value))) return [path + ': wrong type'];
  if (spec.enum && !spec.enum.includes(value)) out.push(path + ': invalid enum');
  if (spec.const !== undefined && value !== spec.const) out.push(path + ': invalid constant');
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || spec.minimum !== undefined && value < spec.minimum || spec.maximum !== undefined && value > spec.maximum || spec.exclusiveMinimum !== undefined && value <= spec.exclusiveMinimum) out.push(path + ': number out of range');
  }
  if (typeof value === 'string') {
    if (spec.minLength && value.length < spec.minLength || spec.pattern && !new RegExp(spec.pattern).test(value)) out.push(path + ': invalid string');
  }
  if (type === 'array') { if (spec.minItems && value.length < spec.minItems) out.push(path + ': too few items'); value.forEach((v, i) => out.push(...schemaErrors(v, spec.items, path + '/' + i))); }
  if (type === 'object') {
    for (const k of spec.required ?? []) if (!(k in value)) out.push(path + '/' + k + ': required');
    for (const [k, v] of Object.entries(value)) {
      const sub = spec.properties?.[k];
      if (sub) out.push(...schemaErrors(v, sub, path + '/' + k));
      else if (spec.additionalProperties === false) out.push(path + '/' + k + ': unknown field');
    }
  }
  return out;
}
export const fields = [
  '/property/purchasePriceYen', '/financing/downPaymentYen', '/financing/annualInterestRate', '/financing/termMonths',
  '/ownershipCosts/managementFeeMonthlyYen', '/ownershipCosts/repairReserveMonthlyYen', '/ownershipCosts/annualPropertyTaxYen', '/ownershipCosts/annualInsuranceYen', '/ownershipCosts/otherMonthlyYen',
  '/rent/comparableRentMonthlyYen', '/rent/initialCostsYen', '/rent/annualGrowthRate', '/transaction/purchaseCostsYen', '/transaction/saleCostRate', '/transaction/saleFixedCostsYen',
  '/assumptions/annualPropertyGrowthRate', '/assumptions/annualInvestmentReturnRate', '/assumptions/annualOwnershipCostGrowthRate', '/assumptions/initialLiquidAssetsYen', '/decision/holdingPeriodMonths'
];
export function validate(c) {
  const errors = schemaErrors(c);
  if (c === null || typeof c !== 'object' || Array.isArray(c)) return {ok:false,schemaValid:false,analysisReady:false,missingCriticalFields:fields,researchableMissingFields:[],missingEvidenceFields:[],conflictingFields:[],errors,warnings:[]};
  const missing = fields.filter(p => get(c, p) == null);
  const conflict = (Array.isArray(c.evidence) ? c.evidence : []).filter(e => e && e.conflict).map(e => e.field);
  const warnings = ['Fixed-rate model; tax credits, capital-gains and investment taxes excluded.', 'Shared budget assumes income covers the larger monthly housing outflow.'];
  const provenance = [];
  if (errors.length === 0) {
    const ids = (c.sources ?? []).map(s => s.id);
    if (new Set(ids).size !== ids.length) errors.push('/sources: duplicate id');
    for (const e of c.evidence ?? []) {
      if (['FACT', 'ESTIMATE'].includes(e.category) && !ids.includes(e.sourceId)) errors.push(e.field + ': evidence source missing');
      if (e.category === 'ESTIMATE' && !e.method) errors.push(e.field + ': estimation method missing');
    }
    for (const p of fields.filter(p => !missing.includes(p))) if (!(c.evidence ?? []).some(e => e.field === p && !e.conflict && e.value === get(c, p))) provenance.push(p);
    if (c.financing?.downPaymentYen > c.property?.purchasePriceYen) errors.push('/financing/downPaymentYen: exceeds purchase price');
    const assets = c.assumptions?.initialLiquidAssetsYen;
    if (assets != null && (assets < c.financing?.downPaymentYen + c.transaction?.purchaseCostsYen || assets < c.rent?.initialCostsYen)) errors.push('/assumptions/initialLiquidAssetsYen: insufficient upfront assets');
  }
  return {ok: errors.length === 0, schemaValid: errors.length === 0, analysisReady: errors.length === 0 && !missing.length && !conflict.length && !provenance.length, missingCriticalFields: missing, researchableMissingFields: missing.filter(p => p.startsWith('/ownershipCosts/') || p === '/rent/comparableRentMonthlyYen'), missingEvidenceFields: provenance, conflictingFields: [...new Set(conflict)], errors, warnings};
}
export function freeze(c) {
  const v = validate(c); if (!v.analysisReady) throw Object.assign(new Error('Case not analysis-ready'), {code: v.schemaValid ? 3 : 2, detail: v});
  return {schemaVersion: SCHEMA_VERSION, engineVersion: VERSION, inputHash: hash(c), case: structuredClone(c)};
}
export function verify(f) {
  const frozenSchema = JSON.parse(readFileSync(new URL('../../schemas/frozen-property-case.schema.json', import.meta.url), 'utf8'));
  if (!f || schemaErrors(f,frozenSchema).length || f.schemaVersion !== SCHEMA_VERSION || f.engineVersion !== VERSION || f.inputHash !== hash(f.case) || !validate(f.case).analysisReady) throw Object.assign(new Error('Frozen input integrity/version invalid'), {code: 4});
}
export function mortgage(principal, annual, term) {
  if (!principal) return 0;
  const r = annual / 12;
  return r === 0 ? principal / term : principal * r / -Math.expm1(-term * Math.log1p(r));
}
export function simulate(f, options = {}) {
  verify(f); const c = f.case;
  const horizon = options.horizon ?? c.decision.holdingPeriodMonths;
  const checkpoints = options.checkpoints ?? [c.decision.holdingPeriodMonths];
  if (!Number.isInteger(horizon) || horizon < c.decision.holdingPeriodMonths || horizon > 1200 || !checkpoints.every(x => Number.isInteger(x) && x >= 0 && x <= horizon)) throw Object.assign(new Error('Invalid horizon or checkpoints'), {code: 5});
  let balance = c.property.purchasePriceYen - c.financing.downPaymentYen;
  const payment = mortgage(balance, c.financing.annualInterestRate, c.financing.termMonths);
  const rate = c.financing.annualInterestRate / 12;
  let buyPortfolio = c.assumptions.initialLiquidAssetsYen - c.financing.downPaymentYen - c.transaction.purchaseCostsYen;
  let rentPortfolio = c.assumptions.initialLiquidAssetsYen - c.rent.initialCostsYen;
  const factor = r => Math.exp(Math.log1p(r) / 12);
  const pf = factor(c.assumptions.annualPropertyGrowthRate), inf = factor(c.assumptions.annualInvestmentReturnRate), rf = factor(c.rent.annualGrowthRate), of = factor(c.assumptions.annualOwnershipCostGrowthRate);
  let price = c.property.purchasePriceYen, rent = c.rent.comparableRentMonthlyYen;
  let costs = c.ownershipCosts.managementFeeMonthlyYen + c.ownershipCosts.repairReserveMonthlyYen + c.ownershipCosts.otherMonthlyYen + (c.ownershipCosts.annualPropertyTaxYen + c.ownershipCosts.annualInsuranceYen) / 12;
  let cumulativeBuy = c.financing.downPaymentYen + c.transaction.purchaseCostsYen, cumulativeRent = c.rent.initialCostsYen, cumulativePrincipal = 0;
  const series = [];
  function row(month, cash = {}) {
    const sellingCosts = price * c.transaction.saleCostRate + c.transaction.saleFixedCostsYen;
    const saleProceeds = price - sellingCosts - balance;
    const buyNetWorth = buyPortfolio + saleProceeds, rentNetWorth = rentPortfolio;
    const r = {month, mortgageBalanceYen: balance, propertyValueYen: price, sellingCostsYen: sellingCosts, saleProceedsYen: saleProceeds, buyPortfolioYen: buyPortfolio, rentPortfolioYen: rentPortfolio, buyNetWorthYen: buyNetWorth, rentNetWorthYen: rentNetWorth, buyMinusRentYen: buyNetWorth - rentNetWorth, buyEconomicCostYen: cumulativeBuy - c.financing.downPaymentYen - cumulativePrincipal + sellingCosts, rentEconomicCostYen: cumulativeRent, ...cash};
    if (Object.values(r).some(v => typeof v === 'number' && !Number.isFinite(v))) throw Object.assign(new Error('Non-finite simulation'), {code: 5});
    series.push(r);
  }
  row(0, {buyHousingOutflowYen: 0, rentHousingOutflowYen: 0, mortgagePaymentYen: 0, interestYen: 0, principalYen: 0});
  for (let m = 1; m <= horizon; m++) {
    const interest = balance * rate;
    const paid = balance > 0 ? m === c.financing.termMonths ? balance + interest : Math.min(payment, balance + interest) : 0;
    const principal = paid - interest;
    balance = Math.max(0, balance - principal);
    if (m === c.financing.termMonths) balance = 0;
    const buyOut = paid + costs, budget = Math.max(buyOut, rent);
    buyPortfolio = buyPortfolio * inf + budget - buyOut;
    rentPortfolio = rentPortfolio * inf + budget - rent;
    price *= pf; cumulativeBuy += buyOut; cumulativeRent += rent; cumulativePrincipal += principal;
    row(m, {buyHousingOutflowYen: buyOut, rentHousingOutflowYen: rent, mortgagePaymentYen: paid, interestYen: interest, principalYen: principal, sharedHousingBudgetYen: budget});
    rent *= rf; costs *= of;
  }
  const ahead = r => r.buyMinusRentYen >= -0.01;
  let firstCrossingMonth = null, transitions = 0;
  for (let m = 1; m <= horizon; m++) { if (ahead(series[m]) !== ahead(series[m-1])) transitions++; if (firstCrossingMonth === null && !ahead(series[m-1]) && ahead(series[m])) firstCrossingMonth = m; }
  let sustainedCrossingMonth = null;
  if (ahead(series[horizon])) { sustainedCrossingMonth = horizon; while (sustainedCrossingMonth > 0 && ahead(series[sustainedCrossingMonth-1])) sustainedCrossingMonth--; }
  const decision = series[c.decision.holdingPeriodMonths];
  const leader = Math.abs(decision.buyMinusRentYen) <= 0.01 ? 'tie' : decision.buyMinusRentYen > 0 ? 'buy' : 'rent';
  return {schemaVersion: SCHEMA_VERSION, engineVersion: VERSION, inputHash: f.inputHash, horizonMonths: horizon, mortgage: {initialPrincipalYen: c.property.purchasePriceYen - c.financing.downPaymentYen, scheduledMonthlyPaymentYen: payment}, leader, decision, breakEven: {alreadyAheadAtMonthZero: ahead(series[0]), firstCrossingMonth, sustainedCrossingMonth, transitions}, checkpoints: [...new Set(checkpoints)].map(m => series[m]), timeSeries: series, limitations: validate(c).warnings};
}
export function scenarios(f, definition, options = {}) {
  verify(f);
  const base = simulate(f, options);
  const defs = definition ?? [
    ['price-down', '/assumptions/annualPropertyGrowthRate', -0.02], ['price-up', '/assumptions/annualPropertyGrowthRate', 0.02],
    ['return-down', '/assumptions/annualInvestmentReturnRate', -0.02], ['return-up', '/assumptions/annualInvestmentReturnRate', 0.02],
    ['interest-up', '/financing/annualInterestRate', 0.01], ['rent-down', '/rent/comparableRentMonthlyYen', -0.1], ['rent-up', '/rent/comparableRentMonthlyYen', 0.1]
  ].map(([name, path, delta]) => ({name, patches: [{path, value: path.startsWith('/rent/') ? get(f.case, path) * (1 + delta) : get(f.case, path) + delta}]}));
  if (!Array.isArray(defs) || !defs.length || defs.length > 100) throw Object.assign(new Error('Scenario list must contain 1–100 entries'), {code: 6});
  const results = defs.map(d => {
    if (typeof d.name !== 'string' || !d.name || !Array.isArray(d.patches) || !d.patches.length) throw Object.assign(new Error('Invalid scenario definition'), {code: 6});
    const c = structuredClone(f.case);
    for (const p of d.patches) {
      if (!fields.includes(p.path) || !Number.isFinite(p.value)) throw Object.assign(new Error('Invalid scenario patch'), {code: 6});
      set(c, p.path, p.value);
      c.evidence = c.evidence.filter(e => e.field !== p.path);
      c.evidence.push({field: p.path, value: p.value, category: 'ASSUMPTION', note: 'Scenario ' + d.name + '; derived patch from base ' + f.inputHash});
    }
    let s; try { s = simulate(freeze(c), options); } catch (e) { throw Object.assign(new Error('Invalid scenario ' + d.name + ': ' + e.message), {code: 6}); }
    return {name: d.name, patches: d.patches, inputHash: s.inputHash, leader: s.leader, decision: s.decision, breakEven: s.breakEven, deltaVsBaseYen: s.decision.buyMinusRentYen - base.decision.buyMinusRentYen};
  });
  return {engineVersion: VERSION, baseInputHash: f.inputHash, base: {leader: base.leader, decision: base.decision}, scenarios: results};
}
