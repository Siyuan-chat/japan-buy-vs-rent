// Convert UI units once; use the shared engine for completion and financial math.
export const groups=[
 ['物件の基本情報',[
  ['purchasePriceYen','購入価格','万円','/property/purchasePriceYen',10000,true],
  ['exclusiveAreaSqm','専有面積','㎡','/property/exclusiveAreaSqm',1,true],
  ['builtYear','築年（分かる場合）','年','/property/builtYear',1],
 ]],
 ['分かる条件だけ入力',[
  ['initialLiquidAssetsYen','使える資金（不明なら空欄）','万円','/assumptions/initialLiquidAssetsYen',10000],
  ['downPaymentYen','頭金','万円','/financing/downPaymentYen',10000],
  ['annualMortgageRate','ローン金利（年率）','%','/financing/annualInterestRate',0.01],
  ['mortgageTermYears','返済期間','年','/financing/termMonths',12],
  ['holdingPeriodYears','予定保有期間','年','/decision/holdingPeriodMonths',12],
 ]],
 ['費用・比較条件の調整（任意）',[
  ['comparableRentMonthlyYen','賃貸総額（必須費用込み）','円 / 月','/rent/comparableRentMonthlyYen',1],
  ['managementFeeMonthlyYen','管理費','円 / 月','/ownershipCosts/managementFeeMonthlyYen',1],
  ['repairReserveMonthlyYen','修繕積立金','円 / 月','/ownershipCosts/repairReserveMonthlyYen',1],
  ['maintenanceMonthlyYen','専用庭などその他費用','円 / 月','/ownershipCosts/otherMonthlyYen',1],
  ['annualPropertyTaxYen','固定資産税・都市計画税','円 / 年','/ownershipCosts/annualPropertyTaxYen',1],
  ['annualInsuranceYen','所有者の保険料','円 / 年','/ownershipCosts/annualInsuranceYen',1],
  ['purchaseCostsYen','購入時の諸費用','万円','/transaction/purchaseCostsYen',10000],
  ['rentalInitialCostsYen','賃貸の初期費用（返還なし）','円','/rent/initialCostsYen',1],
  ['saleCostRate','売却費用の料率','%','/transaction/saleCostRate',0.01],
  ['saleFixedCostsYen','売却時の固定費用','円','/transaction/saleFixedCostsYen',1],
  ['depreciationLandShareRate','現在価格に占める土地の割合','%','/assumptions/depreciationLandShareRate',0.01],
  ['depreciationRemainingYears','建物の残存償却期間','年','/assumptions/depreciationRemainingMonths',12],
  ['annualAlternativeReturn','代替投資の年間収益率','%','/assumptions/annualInvestmentReturnRate',0.01],
  ['annualRentGrowth','賃貸総額の年間増加率','%','/rent/annualGrowthRate',0.01],
  ['annualOwnershipCostGrowth','所有費用の年間増加率','%','/assumptions/annualOwnershipCostGrowthRate',0.01],
 ]],
];
export const fields=groups.flatMap(([,items])=>items);
export const valueAt=(c,path)=>path.split('/').slice(1).reduce((v,k)=>v?.[k],c);
function assign(c,path,value){const [,group,key]=path.split('/');c[group]??={};c[group][key]=value;}
function override(c,path,value){
 const previous=valueAt(c,path);assign(c,path,value);
 if(previous===value&&c.evidence.some(e=>e.field===path&&e.value===value))return;
 c.evidence.push({field:path,value,category:'USER INPUT',note:'ローカル画面で明示した値。建物減価方式の選択は市場価格変動を使用しない。'});
 const alternatives=c.evidence.filter(e=>e.field===path&&e.value!=null);
 if(new Set(alternatives.map(e=>e.value)).size>1){for(const e of alternatives)e.conflict=false;c.resolutions??=[];c.resolutions=c.resolutions.filter(x=>x.field!==path);c.resolutions.push({field:path,value,reason:'画面で明示変更した値を採用。元の出典値は履歴として保持。'});}
}
export function parseForm(values,base={property:{},sources:[],evidence:[]},rentComparables=[],requireProperty=true){
 const c=structuredClone(base);c.sources??=[];c.evidence??=[];
 for(const [key,label,,path,scale,required]of fields){
  const raw=values[key];
  if(raw==null||String(raw).trim()===''){if(required&&requireProperty&&valueAt(c,path)==null)return{ok:false,error:{field:key,message:label+'を入力してください。'}};continue;}
  const number=Number(raw);if(!Number.isFinite(number))return{ok:false,error:{field:key,message:label+'を数値で入力してください。'}};
  const value=number*scale;
  if((key==='purchasePriceYen'||key==='exclusiveAreaSqm')&&value<=0)return{ok:false,error:{field:key,message:label+'は 0 より大きい値にしてください。'}};
  if(['builtYear','mortgageTermYears','holdingPeriodYears','depreciationRemainingYears'].includes(key)&&!Number.isInteger(value))return{ok:false,error:{field:key,message:label+'は月単位で扱える値にしてください。'}};
  override(c,path,value);
 }
 override(c,'/assumptions/annualPropertyGrowthRate',0);
 return{ok:true,request:{propertyCase:c,rentComparables:structuredClone(rentComparables)}};
}
export function readImport(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('物件の JSON または Agent の比較記録を選んでください。');
 const propertyCase=data.request?.propertyCase??data.propertyCase??data.frozenCase?.case??data.case??data;
 const rentComparables=data.request?.rentComparables??data.rentComparables??[];
 if(!propertyCase||typeof propertyCase!=='object'||Array.isArray(propertyCase)||!propertyCase.property||typeof propertyCase.property!=='object'||(propertyCase.evidence!=null&&!Array.isArray(propertyCase.evidence))||(propertyCase.sources!=null&&!Array.isArray(propertyCase.sources))||!Array.isArray(rentComparables))throw new Error('物件・出典・比較事例の JSON 形式を確認してください。');
 return{propertyCase,rentComparables};
}
export const syntheticExample={purchasePriceYen:6400,exclusiveAreaSqm:70,builtYear:2007,downPaymentYen:640,annualMortgageRate:2,mortgageTermYears:35,holdingPeriodYears:10};
