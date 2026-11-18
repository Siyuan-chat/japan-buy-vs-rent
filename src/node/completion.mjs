import { readFileSync } from 'node:fs';
import { validate, fields, depreciationFields } from './engine.mjs';

export const planningProfile=JSON.parse(readFileSync(new URL('../../references/planning-profile.json',import.meta.url),'utf8'));
const get=(c,path)=>path.split('/').slice(1).reduce((v,k)=>v?.[k],c);
const set=(c,path,value)=>{const [,group,key]=path.split('/');c[group]??={};c[group][key]=value;};
const median=values=>{const sorted=[...values].sort((a,b)=>a-b),n=sorted.length;return n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;};

// Completion is separate from the audited financial core and never changes a supplied value.
export function prepareCase(input,comparables=[]) {
  const originalValidation=validate(input);
  if(!originalValidation.schemaValid)throw Object.assign(new Error('Invalid draft'),{code:2,detail:originalValidation});
  const c=structuredClone(input),p=planningProfile,filled=[],warnings=[],ranges=new Map();
  c.sources??=[];c.evidence??=[];
  function source(s){const existing=c.sources.find(x=>x.id===s.id);if(existing&&JSON.stringify(existing)!==JSON.stringify(s))throw Object.assign(new Error('Completion source id collision: '+s.id),{code:2});if(!existing)c.sources.push(s);}
  const conflicting=new Set(originalValidation.conflictingFields);
  for(const path of [...fields,...depreciationFields])if(get(c,path)==null&&!conflicting.has(path)){
    const evidence=c.evidence.filter(e=>e.field===path&&e.value!=null&&!e.conflict);
    if(evidence.length&&new Set(evidence.map(e=>e.value)).size===1)set(c,path,evidence[0].value);
  }
  function fill(field,value,{category='ASSUMPTION',sourceId='planning-policy',method,low=value,high=value}={}){
    if(get(c,field)!=null||conflicting.has(field))return;
    set(c,field,value);const s=p.sources.find(s=>s.id===sourceId);if(s)source(s);
    const note=`${p.id}: ${method}. Planning range ${low}..${high}; not a verified personal term or unit quote.`;
    c.evidence.push({field,value,category,sourceId,method,note});
    filled.push({field,value,category,method,range:{low,high},confidence:category==='ESTIMATE'?'low':'scenario'});
    if(low!==high)ranges.set(field,{low,high});
  }
  const price=c.property?.purchasePriceYen,area=c.property?.exclusiveAreaSqm;
  if(!(price>0&&area>0))return {profile:p.id,propertyCase:c,validation:validate(c),filled,warnings:['Host must retrieve purchase price and area from the target listing; do not ask the user to fill every model field.'],needsResearch:['/property/purchasePriceYen','/property/exclusiveAreaSqm'].filter(path=>!(get(c,path)>0)),scenarioDefinition:{scenarios:[]}};
  if(/木造|一戸建|戸建/.test(c.property?.structure??''))throw Object.assign(new Error('This planning profile is for resale condominiums; use researched estimates for a detached home.'),{code:2});
  const rounded=x=>Math.round(x);
  fill('/financing/downPaymentYen',rounded(price*p.assumedDownPaymentRate),{method:'10% down-payment financing scenario, not the user\'s cash or approved loan'});
  fill('/financing/annualInterestRate',p.assumedAnnualLoanRate,{method:'2% constant-rate financing scenario; not a current bank quote'});
  fill('/financing/termMonths',p.assumedLoanMonths,{method:'35-year financing scenario'});
  fill('/decision/holdingPeriodMonths',p.assumedHoldingMonths,{method:'10-year comparison scenario; actual intended occupancy unknown'});
  for(const [field,key] of [['managementFeeMonthlyYen','managementMonthlyPerSqm'],['repairReserveMonthlyYen','reserveMonthlyPerSqm']]){
    const r=p[key];fill('/ownershipCosts/'+field,rounded(area*r.base),{method:`Unquoted condominium budget allowance, area times ${r.base} JPY/sqm/month; research actual building fees first`,low:rounded(area*r.low),high:rounded(area*r.high)});
  }
  const tax=p.annualTaxPerSqm;
  fill('/ownershipCosts/annualPropertyTaxYen',rounded(area*tax.base),{sourceId:'planning-tax',method:`Annual combined property/city tax budget, ${tax.base} JPY/sqm; planning allowance, NOT official tax formula or sale-price times tax rate`,low:rounded(area*tax.low),high:rounded(area*tax.high)});
  fill('/ownershipCosts/annualInsuranceYen',p.annualInsuranceYen.base,{sourceId:'planning-insurance',method:'Condominium insurance budget including provision for broader cover; published illustration is not a unit quote',low:p.annualInsuranceYen.low,high:p.annualInsuranceYen.high});
  fill('/ownershipCosts/otherMonthlyYen',p.otherMonthlyYen.base,{method:'Unquoted other ownership/repair budget; listing fees take precedence',low:p.otherMonthlyYen.low,high:p.otherMonthlyYen.high});
  fill('/transaction/purchaseCostsYen',rounded(price*p.purchaseCostRate.base),{category:'ESTIMATE',sourceId:'planning-purchase',method:'7.5% of price, midpoint of published 6–9% resale acquisition-cost guide; aggregate includes acquisition taxes/fees, not a second brokerage addition',low:rounded(price*p.purchaseCostRate.low),high:rounded(price*p.purchaseCostRate.high)});
  fill('/transaction/saleCostRate',p.saleCostRate.base,{sourceId:'planning-brokerage',method:'Budget 3.3% brokerage component; statutory ceiling chosen as a planning assumption, not agreed commission',low:p.saleCostRate.low,high:p.saleCostRate.high});
  fill('/transaction/saleFixedCostsYen',p.saleFixedCostsYen.base,{method:'66000 JPY brokerage fixed component plus 100000 JPY provisional disposal/registration allowance; capital gains tax excluded by engine',low:p.saleFixedCostsYen.low,high:p.saleFixedCostsYen.high});
  const candidates=comparables.filter(x=>x.active&&x.areaSqm>0&&x.monthlyRentYen>0&&x.areaSqm/area>=0.75&&x.areaSqm/area<=1.35);
  if(get(c,'/rent/comparableRentMonthlyYen')==null&&candidates.length){
    for(const item of candidates)source(item.source);
    const values=candidates.map(x=>(x.monthlyRentYen+(x.mandatoryMonthlyFeesYen??p.unknownRentalFeesMonthlyYen))*area/x.areaSqm);
    const base=median(values),spread=candidates.length===1?0.2:0.15;
    const total=rounded(base+p.rentalRecurringAllowanceMonthlyYen+base/24);
    fill('/rent/comparableRentMonthlyYen',total,{category:'ESTIMATE',sourceId:candidates[0].source.id,method:`Median area-adjusted gross rent from ${candidates.length} active host-retrieved comparables; source IDs ${candidates.map(x=>x.source.id).join(', ')}. Unknown mandatory fees budgeted ${p.unknownRentalFeesMonthlyYen} JPY. Adds ${p.rentalRecurringAllowanceMonthlyYen} JPY/month rental insurance/service budget and gross rent/24 renewal-or-relocation provision; assumes replacement tenancy at comparable cost, not guaranteed renewal`,low:rounded(total*(1-spread)),high:rounded(total*(1+spread))});
    warnings.push('Rent is an area-adjusted asking-rent proxy, not a matching lease offer; layout/floor/condition differences remain. Fixed-term comparables require replacement tenancy after expiry; renewal/relocation allowance is approximate.');
    for(const x of candidates)if(x.leaseTermMonths!=null&&x.leaseTermMonths<c.decision.holdingPeriodMonths)warnings.push(`Comparable ${x.source.id} lease is ${x.leaseTermMonths} months; same tenancy is not available for the whole horizon.`);
  }
  if(get(c,'/rent/comparableRentMonthlyYen')==null){
    const r=p.fallbackGrossRentYield;
    const budget=yieldRate=>rounded(price*yieldRate/12*(1+1/24)+p.rentalRecurringAllowanceMonthlyYen);
    fill('/rent/comparableRentMonthlyYen',budget(r.base),{method:'No usable rent comparable: 3.5% gross yield planning scenario plus rental insurance/service and renewal/relocation provision, NOT researched market rent. Host must search comparables first',low:budget(r.low),high:budget(r.high)});
    warnings.push('No usable active comparable. Yield-based rent is a high-uncertainty scenario; do not issue an unconditional purchase recommendation.');
  }
  const rent=c.rent?.comparableRentMonthlyYen;
  if(rent!=null)fill('/rent/initialCostsYen',rounded(rent*p.rentalInitialRentMonths.base+p.rentalInitialFixedYen),{sourceId:'planning-rent-costs',method:'Budget key money 1 month + brokerage 1.1 months + initial guarantee 0.5 month + 32000 JPY keys/other one-off charges. Refundable deposit and prepaid rent excluded; rental insurance annualized in recurring proxy, not added again',low:rounded(rent*p.rentalInitialRentMonths.low+p.rentalInitialFixedYen),high:rounded(rent*p.rentalInitialRentMonths.high+p.rentalInitialFixedYen)});
  fill('/rent/annualGrowthRate',p.assumedRentGrowth,{method:'1% yearly rent escalation scenario, not forecast'});
  fill('/assumptions/annualPropertyGrowthRate',0,{method:'Market-price movement disabled; property value follows land plus building depreciation, not a house-price forecast'});
  const land=p.depreciationLandShareRate;
  fill('/assumptions/depreciationLandShareRate',land.base,{method:'Provisional land allocation 60%, building 40%; land held constant. Replace with contract/assessment allocation when available; range is allocation uncertainty, not market-price trend',low:land.low,high:land.high});
  const age=c.property.builtYear==null?null:Math.max(0,p.valuationYear-c.property.builtYear);
  const remainingYears=age==null?30:Math.max(10,p.reinforcedConcreteLifeYears-age);
  fill('/assumptions/depreciationRemainingMonths',remainingYears*12,{sourceId:'planning-depreciation',method:`Linear write-down of CURRENT building allocation to zero over ${remainingYears} remaining years. RC/SRC 47-year tax life is a reference only, not economic service life or owner-occupier tax deduction. Age ${age??'unknown'} at profile year ${p.valuationYear}; unknown age uses 30-year budget, expired tax life uses 10-year remaining-life budget`,low:Math.max(60,(remainingYears-10)*12),high:Math.min(1200,(remainingYears+10)*12)});
  fill('/assumptions/annualInvestmentReturnRate',p.assumedInvestmentReturn,{method:'2% nominal investment-return comparison scenario, tested at 0%/4%; investment taxes excluded'});
  fill('/assumptions/annualOwnershipCostGrowthRate',p.assumedOwnershipCostGrowth,{method:'2% yearly ownership-cost escalation budget; not a building reserve schedule'});
  const down=c.financing?.downPaymentYen,cost=c.transaction?.purchaseCostsYen,initialRent=c.rent?.initialCostsYen;
  const requiredUpfrontYen=down!=null&&cost!=null&&initialRent!=null?Math.max(down+cost,initialRent):null;
  const stressCapital=requiredUpfrontYen==null?null:Math.max(down+(ranges.get('/transaction/purchaseCostsYen')?.high??cost),ranges.get('/rent/initialCostsYen')?.high??initialRent);
  if(stressCapital!=null)fill('/assumptions/initialLiquidAssetsYen',stressCapital,{method:'Hypothetical common starting capital sufficient for modeled upfront high-cost range; NOT observed personal savings. Only relative economics and required capital are assessed'});
  const hypotheticalAssets=c.evidence.some(x=>x.field==='/assumptions/initialLiquidAssetsYen'&&x.value===c.assumptions?.initialLiquidAssetsYen&&x.category==='ASSUMPTION'&&x.method?.startsWith('Hypothetical common starting capital'));
  if(hypotheticalAssets)warnings.push('Personal liquidity unknown: absolute portfolios use hypothetical equal starting capital. No affordability, income or emergency-fund clearance. Refundable deposits/moving costs require additional cash beyond modeled nonrefundable costs.');
  const defs=[];
  const skippedScenarios=[];
  const scenario=(name,patches)=>defs.push({name,patches});
  for(const [name,path,values] of [['land-allocation','/assumptions/depreciationLandShareRate',[land.low,land.high]],['building-remaining-life','/assumptions/depreciationRemainingMonths',[Math.max(60,(remainingYears-10)*12),Math.min(1200,(remainingYears+10)*12)]],['investment-return','/assumptions/annualInvestmentReturnRate',[0,0.04]],['rent-growth','/rent/annualGrowthRate',[0,0.03]],['ownership-growth','/assumptions/annualOwnershipCostGrowthRate',[0,0.04]]])for(const value of values)scenario(name+'-'+value,[{path,value}]);
  for(const side of ['low','high']){
    const patches=[...ranges].map(([path,r])=>({path,value:r[side]}));
    if(hypotheticalAssets)patches.push({path:'/assumptions/initialLiquidAssetsYen',value:stressCapital});
    if(patches.length)scenario('completion-budget-'+side,patches);
  }
  const rentRange=ranges.get('/rent/comparableRentMonthlyYen');
  if(rentRange)for(const side of ['low','high'])scenario('comparable-rent-'+side,[{path:'/rent/comparableRentMonthlyYen',value:rentRange[side]}]);
  if(c.financing?.annualInterestRate!=null&&c.financing.annualInterestRate<=0.99)scenario('loan-rate-plus-1pct',[{path:'/financing/annualInterestRate',value:c.financing.annualInterestRate+0.01}]);
  const feasible=defs.filter(s=>{
    const patched=structuredClone(c);for(const {path,value}of s.patches)set(patched,path,value);
    if(patched.assumptions?.initialLiquidAssetsYen<Math.max((patched.financing?.downPaymentYen??0)+(patched.transaction?.purchaseCostsYen??0),patched.rent?.initialCostsYen??0)){
      skippedScenarios.push({name:s.name,reason:'Known capital insufficient for this scenario; not replaced with hypothetical assets'});return false;
    }return true;
  });
  return {profile:p.id,propertyCase:c,validation:validate(c),filled,warnings,requiredUpfrontYen,hypotheticalAssets,affordabilityAssessed:false,needsResearch:[],skippedScenarios,scenarioDefinition:{scenarios:feasible}};
}
