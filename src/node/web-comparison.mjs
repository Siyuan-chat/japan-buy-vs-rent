import {readFileSync} from 'node:fs';
import {prepareCase} from '../../dist/core/completion.mjs';
import {VERSION,freeze,simulate,scenarios,schemaErrors} from '../../dist/core/engine.mjs';
const rentSchema=JSON.parse(readFileSync(new URL('../../schemas/rent-comparables.schema.json',import.meta.url),'utf8'));
export function comparePlanning(request){
  if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['propertyCase','rentComparables'].includes(k)))throw Object.assign(new Error('Invalid comparison request'),{code:2});
  const rentComparables=request.rentComparables??[];
  const errors=schemaErrors(rentComparables,rentSchema);
  if(errors.length)throw Object.assign(new Error('Invalid rent comparables'),{code:2,detail:{errors}});
  const preparation=prepareCase(request.propertyCase,rentComparables);
  if(!preparation.validation.analysisReady)throw Object.assign(new Error('Case not analysis-ready'),{code:3,detail:preparation.validation});
  const frozenCase=freeze(preparation.propertyCase),holding=preparation.propertyCase.decision.holdingPeriodMonths;
  const options={horizon:holding,checkpoints:[...new Set([0,1,60,120,240,holding])].filter(x=>x<=holding).sort((a,b)=>a-b)};
  const result=simulate(frozenCase,options),sensitivity=scenarios(frozenCase,preparation.scenarioDefinition.scenarios,options);
  return {ok:true,formatVersion:2,modelVersion:VERSION,inputKind:'planning',preparation,frozenCase,options,result,sensitivity};
}
