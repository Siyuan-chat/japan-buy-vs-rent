import {writeFileSync,readFileSync} from 'node:fs';
const write=(p,v)=>writeFileSync(new URL('../'+p,import.meta.url),JSON.stringify(v,null,2)+'\n');
const n=(minimum=0,maximum=1e15)=>({type:['number','null'],minimum,maximum});
const rate=()=>({type:['number','null'],exclusiveMinimum:-1,maximum:1});
const months=()=>({type:['integer','null'],minimum:1,maximum:1200});
const str=()=>({type:'string',minLength:1});
const object=properties=>({type:'object',additionalProperties:false,properties});
const sections={
  property:object({purchasePriceYen:{...n(),exclusiveMinimum:0},exclusiveAreaSqm:{...n(),exclusiveMinimum:0},stationName:str(),walkMinutes:{type:['integer','null'],minimum:0},address:str(),builtYear:{type:['integer','null'],minimum:1800,maximum:2200},structure:str()}),
  financing:object({downPaymentYen:n(),annualInterestRate:n(0,1),termMonths:months()}),
  ownershipCosts:object(Object.fromEntries(['managementFeeMonthlyYen','repairReserveMonthlyYen','annualPropertyTaxYen','annualInsuranceYen','otherMonthlyYen'].map(k=>[k,n()]))),
  rent:object({comparableRentMonthlyYen:n(),initialCostsYen:n(),annualGrowthRate:rate()}),
  transaction:object({purchaseCostsYen:n(),saleCostRate:n(0,1),saleFixedCostsYen:n()}),
  assumptions:object({annualPropertyGrowthRate:rate(),annualInvestmentReturnRate:rate(),annualOwnershipCostGrowthRate:rate(),initialLiquidAssetsYen:n()}),
  decision:object({holdingPeriodMonths:months()}),
  sources:{type:'array',items:{...object({id:str(),kind:{enum:['url','pdf','image','text','user'],type:'string'},locator:str(),accessedAt:str()}),required:['id','kind','locator','accessedAt']}},
  evidence:{type:'array',items:{...object({field:{type:'string',pattern:'^/'},value:{type:['number','string','boolean','null']},category:{type:'string',enum:['FACT','USER INPUT','ESTIMATE','ASSUMPTION']},sourceId:str(),note:str(),method:str(),conflict:{type:'boolean'}}),required:['field','value','category','note']}},
  resolutions:{type:'array',items:{...object({field:{type:'string',pattern:'^/'},value:{type:['number','string','boolean']},reason:str()}),required:['field','value','reason']}}
};
const draft={...object(sections),$schema:'https://json-schema.org/draft/2020-12/schema',title:'Draft PropertyCase v1'};
write('schemas/property-case.schema.json',draft);
const ready=structuredClone(draft);ready.required=Object.keys(sections).filter(k=>k!=='resolutions');
for(const [k,s] of Object.entries(ready.properties)) if(s.type==='object') {s.required=Object.keys(s.properties).filter(p=>!['exclusiveAreaSqm','stationName','walkMinutes','address','builtYear','structure'].includes(p));for(const p of s.required) s.properties[p].type=s.properties[p].type.filter(t=>t!=='null');}
write('schemas/frozen-property-case.schema.json',{...object({schemaVersion:{const:'1',type:'string'},engineVersion:{const:'0.1.0',type:'string'},inputHash:{type:'string',pattern:'^[a-f0-9]{64}$'},case:ready}),$schema:draft.$schema,required:['schemaVersion','engineVersion','inputHash','case']});
const row=object(Object.fromEntries(['month','mortgageBalanceYen','propertyValueYen','sellingCostsYen','saleProceedsYen','buyPortfolioYen','rentPortfolioYen','buyNetWorthYen','rentNetWorthYen','buyMinusRentYen','buyEconomicCostYen','rentEconomicCostYen','buyHousingOutflowYen','rentHousingOutflowYen','mortgagePaymentYen','interestYen','principalYen','sharedHousingBudgetYen'].map(k=>[k,{type:'number'}])));row.required=Object.keys(row.properties).filter(k=>k!=='sharedHousingBudgetYen');
const nullableMonth={type:['integer','null'],minimum:0};
const be={...object({alreadyAheadAtMonthZero:{type:'boolean'},firstCrossingMonth:nullableMonth,sustainedCrossingMonth:nullableMonth,transitions:{type:'integer',minimum:0}}),required:['alreadyAheadAtMonthZero','firstCrossingMonth','sustainedCrossingMonth','transitions']};
const result=object({schemaVersion:{const:'1',type:'string'},engineVersion:{const:'0.1.0',type:'string'},inputHash:{type:'string',pattern:'^[a-f0-9]{64}$'},horizonMonths:{type:'integer',minimum:1},mortgage:{...object({initialPrincipalYen:{type:'number',minimum:0},scheduledMonthlyPaymentYen:{type:'number',minimum:0}}),required:['initialPrincipalYen','scheduledMonthlyPaymentYen']},leader:{type:'string',enum:['buy','rent','tie']},decision:row,breakEven:be,checkpoints:{type:'array',items:row},timeSeries:{type:'array',items:row,minItems:2},limitations:{type:'array',items:str()}});result.required=Object.keys(result.properties);result.$schema=draft.$schema;write('schemas/simulation-result.schema.json',result);
const patch={...object({path:{type:'string',pattern:'^/'},value:{type:'number'}}),required:['path','value']};
write('schemas/scenario-definition.schema.json',{...object({scenarios:{type:'array',minItems:1,items:{...object({name:str(),patches:{type:'array',minItems:1,items:patch}}),required:['name','patches']}}}),required:['scenarios'],$schema:draft.$schema});
const c={property:{purchasePriceYen:64000000},financing:{downPaymentYen:0,annualInterestRate:0.01,termMonths:420},ownershipCosts:{managementFeeMonthlyYen:15000,repairReserveMonthlyYen:15000,annualPropertyTaxYen:120000,annualInsuranceYen:12000,otherMonthlyYen:0},rent:{comparableRentMonthlyYen:200000,initialCostsYen:400000,annualGrowthRate:0},transaction:{purchaseCostsYen:2000000,saleCostRate:0.03,saleFixedCostsYen:100000},assumptions:{annualPropertyGrowthRate:0,annualInvestmentReturnRate:0.03,annualOwnershipCostGrowthRate:0,initialLiquidAssetsYen:10000000},decision:{holdingPeriodMonths:120},sources:[],evidence:[]};
function fixture(name,changes={}) {const x=structuredClone(c);for(const [section,vals]of Object.entries(changes)) Object.assign(x[section],vals);for(const [section,vals]of Object.entries(x)) if(vals&&!Array.isArray(vals)) for(const [key,value]of Object.entries(vals)) x.evidence.push({field:'/'+section+'/'+key,value,category:'ASSUMPTION',note:'Synthetic engineering fixture, not market evidence or personal advice.'});write('fixtures/'+name+'.json',x);}
fixture('legacy-colab');fixture('zero-interest',{financing:{annualInterestRate:0}});fixture('cash-purchase',{financing:{downPaymentYen:64000000},assumptions:{initialLiquidAssetsYen:80000000}});
fixture('buy-ahead',{property:{purchasePriceYen:20000000},rent:{comparableRentMonthlyYen:250000},assumptions:{annualInvestmentReturnRate:0},decision:{holdingPeriodMonths:360}});
fixture('rent-ahead',{property:{purchasePriceYen:200000000},rent:{comparableRentMonthlyYen:100000},assumptions:{annualInvestmentReturnRate:0.08,annualPropertyGrowthRate:-0.02},decision:{holdingPeriodMonths:60}});
fixture('no-break-even',{property:{purchasePriceYen:200000000},rent:{comparableRentMonthlyYen:0},assumptions:{annualInvestmentReturnRate:0.08,annualPropertyGrowthRate:-0.05}});
console.log(JSON.stringify({ok:true,schemas:4,fixtures:6}));
