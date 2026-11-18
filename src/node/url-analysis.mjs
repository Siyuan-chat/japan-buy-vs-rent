import {researchListing} from '../../dist/web/listing-research.mjs';
import {comparePlanning} from './web-comparison.mjs';
import {validate} from '../../dist/core/engine.mjs';
const allowed=new Set(['/financing/downPaymentYen','/financing/annualInterestRate','/financing/termMonths','/decision/holdingPeriodMonths','/assumptions/initialLiquidAssetsYen','/assumptions/annualInvestmentReturnRate','/assumptions/annualPropertyGrowthRate']);
export async function analyzeListing(request){
 if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['url','overrides'].includes(k))||typeof request.url!=='string')throw Object.assign(new Error('物件URLを入力してください。'),{status:400});
 const overrides=request.overrides??{},v=validate(overrides);
 if(!v.schemaValid||overrides.sources?.length)throw Object.assign(new Error('個人条件の入力形式を確認してください。'),{code:2,detail:v});
 for(const [group,data]of Object.entries(overrides)){if(['evidence','sources'].includes(group))continue;if(!data||typeof data!=='object')throw Object.assign(new Error('個人条件を確認してください。'),{status:400});for(const key of Object.keys(data))if(!allowed.has('/'+group+'/'+key))throw Object.assign(new Error('URL分析では掲載情報を個人条件で上書きできません。'),{status:400});}
 const researched=await researchListing(request.url),c=researched.propertyCase;
 for(const path of allowed){const[,group,key]=path.split('/'),value=overrides[group]?.[key];if(value==null)continue;c[group]??={};c[group][key]=value;c.evidence.push({field:path,value,category:'USER INPUT',note:'URL分析でユーザーが指定した比較条件。公開サイトへ送信しない。'});}
 const calculation={propertyCase:c,rentComparables:researched.rentComparables};
 return{...comparePlanning(calculation),inputKind:'listing-url',request:calculation,research:researched.research};
}
