import { runSimulation, calculateMortgagePayment } from '../core/index.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const VERSION = '0.2.0';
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
export const depreciationFields=['/assumptions/depreciationLandShareRate','/assumptions/depreciationRemainingMonths'];
export function validate(c) {
  const errors = schemaErrors(c);
  if (c === null || typeof c !== 'object' || Array.isArray(c)) return {ok:false,schemaValid:false,analysisReady:false,missingCriticalFields:fields,researchableMissingFields:[],missingEvidenceFields:[],conflictingFields:[],errors,warnings:[]};
  const activeFields=[...fields,...(depreciationFields.some(p=>get(c,p)!=null)?depreciationFields:[])];
  const missing = activeFields.filter(p => get(c, p) == null);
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
    const resolutions = c.resolutions ?? [];
    if (new Set(resolutions.map(r => r.field)).size !== resolutions.length) errors.push('/resolutions: duplicate field');
    for (const r of resolutions) {
      if (!activeFields.includes(r.field) || r.value !== get(c, r.field) || !r.reason.trim() || !(c.evidence ?? []).some(e => e.field === r.field && e.value === r.value)) errors.push(r.field + ': invalid conflict resolution');
    }
    for (const p of activeFields) {
      const values = new Set((c.evidence ?? []).filter(e => e.field === p && e.value != null).map(e => e.value));
      if (values.size > 1 && !resolutions.some(r => r.field === p && r.value === get(c, p))) conflict.push(p);
    }
    for (const p of activeFields.filter(p => !missing.includes(p))) if (!(c.evidence ?? []).some(e => e.field === p && !e.conflict && e.value === get(c, p))) provenance.push(p);
    if(depreciationFields.some(p=>get(c,p)!=null)&&c.assumptions?.annualPropertyGrowthRate!==0)errors.push('/assumptions/annualPropertyGrowthRate: depreciation mode requires zero market growth');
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
export function resolveEngineInput(f) {
  verify(f); const c = f.case;
  return {
    purchasePriceYen: c.property.purchasePriceYen,
    downPaymentYen: c.financing.downPaymentYen,
    annualMortgageRate: c.financing.annualInterestRate,
    mortgageTermMonths: c.financing.termMonths,
    initialLiquidAssetsYen: c.assumptions.initialLiquidAssetsYen,
    rentalInitialCostsYen: c.rent.initialCostsYen,
    annualHousePriceGrowth: c.assumptions.annualPropertyGrowthRate,
    ...(c.assumptions.depreciationLandShareRate==null?{}:{propertyDepreciation:{landShareRate:c.assumptions.depreciationLandShareRate,remainingMonths:c.assumptions.depreciationRemainingMonths}}),
    annualAlternativeReturn: c.assumptions.annualInvestmentReturnRate,
    annualRentGrowth: c.rent.annualGrowthRate,
    annualOwnershipCostGrowth: c.assumptions.annualOwnershipCostGrowthRate,
    comparableRentMonthlyYen: c.rent.comparableRentMonthlyYen,
    managementFeeMonthlyYen: c.ownershipCosts.managementFeeMonthlyYen,
    repairReserveMonthlyYen: c.ownershipCosts.repairReserveMonthlyYen,
    maintenanceMonthlyYen: c.ownershipCosts.otherMonthlyYen,
    propertyTaxMonthlyYen: c.ownershipCosts.annualPropertyTaxYen / 12,
    insuranceMonthlyYen: c.ownershipCosts.annualInsuranceYen / 12,
    holdingPeriodMonths: c.decision.holdingPeriodMonths,
    purchaseCostRule: {mode: 'fixed_amount', amountYen: c.transaction.purchaseCostsYen},
    sellingCostRule: {mode: 'combined', rate: c.transaction.saleCostRate, amountYen: c.transaction.saleFixedCostsYen}
  };
}
export const mortgage = calculateMortgagePayment;
export function simulate(f, options = {}) {
  const input = resolveEngineInput(f);
  try {
    const result = runSimulation(input, {simulationHorizonMonths: options.horizon ?? input.holdingPeriodMonths, checkpointMonths: options.checkpoints ?? [input.holdingPeriodMonths]});
    return {schemaVersion: SCHEMA_VERSION, engineVersion: VERSION, inputHash: f.inputHash, ...result, limitations: validate(f.case).warnings};
  } catch (error) { throw Object.assign(error, {code: 5}); }
}
export function scenarios(f, definition, options = {}) {
  verify(f);
  const base = simulate(f, options);
  const depreciation=f.case.assumptions.depreciationLandShareRate!=null;
  const defs = definition ?? [
    ...(depreciation?[
      ['land-share-low','/assumptions/depreciationLandShareRate',Math.max(0,f.case.assumptions.depreciationLandShareRate-0.2)-f.case.assumptions.depreciationLandShareRate],
      ['land-share-high','/assumptions/depreciationLandShareRate',Math.min(1,f.case.assumptions.depreciationLandShareRate+0.2)-f.case.assumptions.depreciationLandShareRate]
    ]:[['price-down', '/assumptions/annualPropertyGrowthRate', -0.02], ['price-up', '/assumptions/annualPropertyGrowthRate', 0.02]]),
    ['return-down', '/assumptions/annualInvestmentReturnRate', -0.02], ['return-up', '/assumptions/annualInvestmentReturnRate', 0.02],
    ['interest-up', '/financing/annualInterestRate', 0.01], ['rent-down', '/rent/comparableRentMonthlyYen', -0.1], ['rent-up', '/rent/comparableRentMonthlyYen', 0.1]
  ].map(([name, path, delta]) => ({name, patches: [{path, value: path.startsWith('/rent/') ? get(f.case, path) * (1 + delta) : get(f.case, path) + delta}]}));
  if (!Array.isArray(defs) || !defs.length || defs.length > 100) throw Object.assign(new Error('Scenario list must contain 1–100 entries'), {code: 6});
  const results = defs.map(d => {
    if (typeof d.name !== 'string' || !d.name || !Array.isArray(d.patches) || !d.patches.length) throw Object.assign(new Error('Invalid scenario definition'), {code: 6});
    const c = structuredClone(f.case);
    for (const p of d.patches) {
      if (![...fields,...depreciationFields].includes(p.path) || !Number.isFinite(p.value)) throw Object.assign(new Error('Invalid scenario patch'), {code: 6});
      set(c, p.path, p.value);
      c.evidence = c.evidence.filter(e => e.field !== p.path);
      c.evidence.push({field: p.path, value: p.value, category: 'ASSUMPTION', note: 'Scenario ' + d.name + '; derived patch from base ' + f.inputHash});
    }
    let s; try { s = simulate(freeze(c), options); } catch (e) { throw Object.assign(new Error('Invalid scenario ' + d.name + ': ' + e.message), {code: 6}); }
    return {name: d.name, patches: d.patches, inputHash: s.inputHash, leader: s.leader, decision: s.decision, breakEven: s.breakEven, deltaVsBaseYen: s.decision.buyMinusRentYen - base.decision.buyMinusRentYen};
  });
  return {engineVersion: VERSION, baseInputHash: f.inputHash, base: {leader: base.leader, decision: base.decision}, scenarios: results};
}
