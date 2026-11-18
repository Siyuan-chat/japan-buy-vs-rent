import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const observations=JSON.parse(readFileSync(new URL('./real-listing/observations.json',import.meta.url),'utf8'));
const profile=JSON.parse(readFileSync(new URL('./real-listing/test-profile.json',import.meta.url),'utf8'));
const base=resolve(root,process.argv[2]??'artifacts/real-workflow-20261118');
mkdirSync(base,{recursive:true});
const out=mkdtempSync(resolve(base,'run-'));
const save=(name,value)=>writeFileSync(resolve(out,name),JSON.stringify(value,null,2)+'\n');
const c={property:{},ownershipCosts:{},sources:[{id:'sale',kind:'url',locator:observations.sale.url,accessedAt:observations.retrievedAt}],evidence:[]};
const set=(p,v)=>{const [section,key]=p.split('/').slice(1);(c[section]??={})[key]=v;};
for(const f of observations.sale.facts) {
  set(f.field,f.value);
  c.evidence.push({field:f.field,value:f.value,category:'FACT',sourceId:'sale',note:`Observed ${observations.retrievedAt}; listing dated ${observations.sale.listingInformationDate}, next update ${observations.sale.nextUpdateDate} is past. Dated listing observation, not availability confirmation. Quote: ${f.quote}`});
}
save('draft-source-only.json',c);
const calls=[];
function cli(args,expected=0) {
  const r=spawnSync(process.execPath,[resolve(root,'scripts/bvr.mjs'),...args],{cwd:root,encoding:'utf8'});
  let parsed;try{parsed=JSON.parse(r.stdout);}catch{throw new Error(r.stderr||r.stdout||String(r.error));}
  calls.push({argv:args,exitCode:r.status,stderr:r.stderr,output:parsed});
  save('cli-receipts.json',calls);
  assert.equal(r.status,expected,r.stderr);return parsed;
}
let v=cli(['validate',resolve(out,'draft-source-only.json')]);assert.equal(v.analysisReady,false);assert.ok(v.researchableMissingFields.includes('/rent/comparableRentMonthlyYen'));
cli(['freeze',resolve(out,'draft-source-only.json'),'--out',resolve(out,'must-not-exist.json')],3);
c.sources.push({id:'rent-comparable',kind:'url',locator:observations.rental.url,accessedAt:observations.retrievedAt});
const proxy=observations.rental.baseRentMonthlyYen+observations.rental.mandatoryGuaranteeFeeMonthlyYen;
set('/rent/comparableRentMonthlyYen',proxy);
c.evidence.push({field:'/rent/comparableRentMonthlyYen',value:proxy,category:'ESTIMATE',sourceId:'rent-comparable',method:'Deterministically sum advertised monthly rent and stated recurring guarantee fee; no area/layout adjustment. Test assumption for unlisted management fee and housing after lease expiry.',note:profile.rentProxyConsent+' Comparable is 71.21sqm 3LDK; sale unit is 65.77sqm 2LDK. Rental source updated '+observations.rental.listingInformationDate+'.'});
save('draft-after-research.json',c);v=cli(['validate',resolve(out,'draft-after-research.json')]);assert.equal(v.analysisReady,false);
for(const [field,value] of Object.entries(profile.values)) {set(field,value);c.evidence.push({field,value,category:'ASSUMPTION',note:profile.purpose+' '+profile.rentProxyConsent});}
save('case.json',c);v=cli(['validate',resolve(out,'case.json')]);assert.equal(v.analysisReady,true);
const f=cli(['freeze',resolve(out,'case.json'),'--out',resolve(out,'frozen.json')]);
const f2=cli(['freeze',resolve(out,'case.json'),'--out',resolve(out,'frozen-repeat.json')]);assert.deepEqual(f,f2);
const result=cli(['analyze',resolve(out,'frozen.json'),'--horizon','240','--checkpoints','24,60,120,240','--out',resolve(out,'result.json')]);
const sensitivity=cli(['scenario',resolve(out,'frozen.json'),'--preset','core-sensitivity-v1','--out',resolve(out,'scenarios.json')]);
assert.equal(result.inputHash,f.inputHash);assert.equal(sensitivity.baseInputHash,f.inputHash);
const yen=v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:0}).format(v);
const r=result.decision,month1=result.timeSeries[1];
const report=`# 真实页面流程演示\n\n这是过期售房页面的流程测试，补充参数来自虚拟测试档案，不能作为用户购房建议。\n\n房源：[スターコート豊洲](${observations.sale.url})；页面信息日 ${observations.sale.listingInformationDate}，读取日 ${observations.retrievedAt}。当前是否仍出售未确认。房价 ${yen(c.property.purchasePriceYen)} 日元，管理费 ${yen(c.ownershipCosts.managementFeeMonthlyYen)}、修缮积立金 ${yen(c.ownershipCosts.repairReserveMonthlyYen)} 日元/月取自该页。\n\n[同楼盘租赁案例](${observations.rental.url})为不同面积/户型、36个月定期借家。测试租金代理 ${yen(proxy)} 日元/月包含列明的每月保证费，未进行面积调整；期限后视为另找住房的成本假设。管理费“-”不代表已核实为零。\n\n## 计算结果\n\n首月房贷 ${yen(month1.mortgagePaymentYen)}、买房住房支出 ${yen(month1.buyHousingOutflowYen)}、租房住房支出 ${yen(month1.rentHousingOutflowYen)} 日元。持有 ${r.month} 个月，买房按假设出售后的净资产 ${yen(r.buyNetWorthYen)}、租房净资产 ${yen(r.rentNetWorthYen)} 日元，买减租 ${yen(r.buyMinusRentYen)} 日元。模型领先方 ${result.leader}。首次由负转为非负为 ${result.breakEven.firstCrossingMonth??'本期无交叉'}；持续至本期终点的交叉为 ${result.breakEven.sustainedCrossingMonth??'本期无交叉'}。\n\n双方相同起始资产，月度预算取两者住房支出较大值，结余投资。个人偿付能力不由此推断。\n\n## 单因素敏感性\n\n|情景|持有期买减租净资产（日元）|模型领先方|\n|---|---:|---|\n${sensitivity.scenarios.map(s=>'|'+s.name+'|'+yen(s.decision.buyMinusRentYen)+'|'+s.leader+'|').join('\n')}\n\n税费、保险、购售费用、首付、利率、房价和回报情景均为明确测试假设，详见 case.json；未计住房贷款控除、资本利得税、投资税、退租后的搬迁或退款。首次读取后的缺项、补充假设、冻结及分析回执全部保留。本次引擎 ${result.engineVersion}，不对房价作预测。\n`;
writeFileSync(resolve(out,'report.md'),report);
const summary={status:'PASS',kind:'live-source workflow with explicit fictional completion profile',sources:observations.sale.url,inputHash:f.inputHash,sourceOnlyAnalysisReady:false,researchOnlyAnalysisReady:false,completedAnalysisReady:true,reproducibleFreeze:true,cliInvocations:calls.length,engineVersion:result.engineVersion,decision:result.decision,breakEven:result.breakEven,sensitivityScenarios:sensitivity.scenarios.length,limitations:['stale sale listing','different-sized fixed-term rental used only as disclosed proxy','personal and missing cost inputs fictional'],outputDir:out};
save('summary.json',summary);console.log(JSON.stringify(summary));
