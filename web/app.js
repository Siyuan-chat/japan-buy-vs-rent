import {tryRunSimulation} from '/dist/core/index.js';
import {groups,fields,parseForm,syntheticExample} from './form-model.js';
const $ = id => document.getElementById(id);
const yen = n => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const duration = m => m===0?'起始':`${+(m/12).toFixed(2)} 年（${m} 个月）`;
let origin = 'manual', exported = null;
for (const [title,items] of groups) {
  const set = document.createElement('fieldset'); set.className='group';
  const legend=document.createElement('legend');legend.textContent=title;set.append(legend);
  const grid=document.createElement('div');grid.className='field-grid';
  for(const [key,label,unit,full] of items){
    const cell=document.createElement('div');cell.className=`field${full?' full':''}`;
    const lab=document.createElement('label');lab.htmlFor=key;lab.append(document.createTextNode(label+' '));
    const units=document.createElement('span');units.textContent=unit;lab.append(units);
    const input=document.createElement('input');input.id=key;input.name=key;input.type='number';input.step=unit==='个月'?'1':'any';input.inputMode='decimal';input.setAttribute('aria-describedby',`${key}-error`);
    const error=document.createElement('p');error.id=`${key}-error`;error.className='field-error';
    cell.append(lab,input,error);grid.append(cell);
  } set.append(grid);$('fields').append(set);
}
function clearErrors(){for(const [key] of fields){$(key).removeAttribute('aria-invalid');$(`${key}-error`).textContent='';}$('form-status').textContent='';}
function invalidate(){exported=null;$('results').hidden=true;$('empty').hidden=false;$('json-panel').hidden=true;$('json-output').value='';}
function report(issue){
  const aliases={purchaseCostRule:'purchaseCostsYen',sellingCostRule:Number($('saleCostRate').value)<0||Number($('saleCostRate').value)>100?'saleCostRate':'saleFixedCostsYen',propertyTaxMonthlyYen:'annualPropertyTaxYen',insuranceMonthlyYen:'annualInsuranceYen'};
  const key=aliases[issue.field]??issue.field;
  const labels=Object.fromEntries(fields.map(([key,label])=>[key,label]));
  const messages={initialLiquidAssetsYen:'初始资产需要覆盖买房和租房各自的初始支出。',downPaymentYen:'首付不能高于购买价格。',simulationHorizonMonths:'模拟终点应覆盖持有期，且不能超过 1200 个月。',mortgageTermMonths:'贷款期限需要是 1–1200 的整数月。',holdingPeriodMonths:'持有期需要是 1–1200 的整数月。'};
  const message=issue.code?(messages[key]??`${labels[key]??'计算输入'}超出可用范围，请检查数值。`):issue.message;
  $('form-status').textContent=message;
  if($(key)){ $(key).setAttribute('aria-invalid','true');$(`${key}-error`).textContent=message;$(key).focus(); }
}
$('calculator').addEventListener('input',()=>{invalidate();clearErrors();if(origin==='synthetic')origin='synthetic-edited';$('form-status').textContent='条件已修改，请重新比较。';});
$('calculator').addEventListener('submit',event=>{
  event.preventDefault();clearErrors();invalidate();
  const parsed=parseForm(Object.fromEntries(new FormData(event.currentTarget)));
  if(!parsed.ok){report(parsed.error);return;}
  try{
    const result=tryRunSimulation(parsed.input,parsed.options);
    if(!result.ok){report(result.error);return;}
    exported={formatVersion:1,modelVersion:'0.1.0',inputKind:origin,evidenceStatus:'manual-assumptions-not-frozen',input:parsed.input,options:parsed.options,result:result.value};
    render(result.value);$('form-status').textContent='比较已更新。';
  }catch(error){console.error(error);$('form-status').textContent='计算发生异常，请检查输入后重试。';}
});
function loadExample(){clearErrors();invalidate();origin='synthetic';for(const [key,value] of Object.entries(syntheticExample))$(key).value=String(value);$('case-kind').textContent='合成示例 · 仅用于体验计算，不是市场报价或推荐假设。';$('calculator').requestSubmit();}
$('example').onclick=loadExample;$('example-empty').onclick=loadExample;
$('clear').onclick=()=>{$('calculator').reset();clearErrors();invalidate();origin='manual';$('case-kind').textContent='请输入自己的条件；未知项请先查明，已确认无支出的项填写 0。';$('purchasePriceYen').focus();};
function render(result){
  const r=result.decision;$('empty').hidden=true;$('results').hidden=false;
  $('result-period').textContent=`持有 ${duration(r.month)} · 按当前假设`;
  $('leader').textContent={buy:'买房路径净资产更高',rent:'租房路径净资产更高',tie:'两条路径净资产相当'}[result.leader];
  $('difference').textContent=`买房 − 租房：${yen(r.buyMinusRentYen)}`;
  $('result-kind').textContent=origin==='manual'?'手动输入情景 · 尚未核验证据':origin==='synthetic'?'合成示例结果 · 非真实房源分析':'基于合成示例修改的情景 · 非真实房源分析';
  $('buy-worth').textContent=yen(r.buyNetWorthYen);$('rent-worth').textContent=yen(r.rentNetWorthYen);
  const b=result.breakEven;
  const initial=b.alreadyAheadAtMonthZero?'起始时买房路径已达到或超过租房路径。 ':'';
  const crossing=b.firstCrossingMonth===null?`截至 ${duration(result.horizonMonths)} 未出现后续由租房领先转为买房不低于租房的交叉。`:`首次由租房领先转为买房不低于租房：${duration(b.firstCrossingMonth)}。`;
  const reversals=b.transitions>1?` 期间两条路径的相对领先状态切换 ${b.transitions} 次，首次交叉不代表此后一直领先。`:'';
  $('break-even').textContent=initial+crossing+reversals;
  $('sustained').textContent=b.sustainedCrossingMonth===null?'在模拟终点，买房路径没有持续领先。':`从 ${duration(b.sustainedCrossingMonth)} 起直到模拟终点，买房净资产持续不低于租房；此后不作外推。`;
  const first=result.timeSeries[1];
  const items=[['房贷月供（合同计划值）',result.mortgage.scheduledMonthlyPaymentYen],['第 1 月买房总支出',first.buyHousingOutflowYen],['第 1 月租房支出',first.rentHousingOutflowYen],['第 1 月共同住房预算',first.sharedHousingBudgetYen],['持有期末房屋价值',r.propertyValueYen],['持有期末剩余贷款',r.mortgageBalanceYen],['持有期末出售净所得',r.saleProceedsYen],['持有期末买方投资账户',r.buyPortfolioYen]];
  $('details').replaceChildren();for(const [label,value] of items){const div=document.createElement('div');div.className='detail';const span=document.createElement('span');span.textContent=label;const strong=document.createElement('strong');strong.textContent=yen(value);div.append(span,strong);$('details').append(div);}
  $('checkpoints').replaceChildren();for(const point of result.checkpoints){const tr=document.createElement('tr');for(const value of [duration(point.month),yen(point.buyNetWorthYen),yen(point.rentNetWorthYen),yen(point.buyMinusRentYen)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('checkpoints').append(tr);}
  drawChart(result.timeSeries,r.month);
}
function drawChart(series,holding){
  const svg=$('chart');svg.querySelectorAll(':scope > :not(title):not(desc)').forEach(n=>n.remove());
  const ns='http://www.w3.org/2000/svg';
  const node=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.append(e);return e;};
  const values=series.flatMap(r=>[r.buyNetWorthYen,r.rentNetWorthYen]);let min=Math.min(0,...values),max=Math.max(...values);const pad=(max-min||1)*.12;min-=pad;max+=pad;
  const x=m=>74+m/series.at(-1).month*580,y=v=>254-(v-min)/(max-min)*226;
  for(let i=0;i<=4;i++){const v=min+(max-min)*i/4;node('line',{x1:74,x2:654,y1:y(v),y2:y(v),stroke:'#e7ede8'});node('text',{x:64,y:y(v)+4,'text-anchor':'end'},`${+(v/10000).toFixed(0)}万`);}
  for(let i=0;i<=4;i++){const m=series.at(-1).month*i/4;node('text',{x:x(m),y:282,'text-anchor':'middle'},`${+(m/12).toFixed(1)}年`);}
  node('line',{x1:x(holding),x2:x(holding),y1:24,y2:254,stroke:'#7f9187','stroke-dasharray':'4 5'});node('text',{x:Math.min(x(holding)+7,600),y:18},'持有期');
  for(const [key,color] of [['buyNetWorthYen','#126453'],['rentNetWorthYen','#ce8c42']]){node('path',{d:series.map((r,i)=>`${i?'L':'M'}${x(r.month).toFixed(2)},${y(r[key]).toFixed(2)}`).join(' '),fill:'none',stroke:color,'stroke-width':2.5});const r=series[holding];node('circle',{cx:x(holding),cy:y(r[key]),r:4,fill:color});}
  $('chart-desc').textContent=`模拟 ${series.at(-1).month} 个月。持有期 ${holding} 个月，买房净资产 ${yen(series[holding].buyNetWorthYen)}，租房净资产 ${yen(series[holding].rentNetWorthYen)}。完整数值见检查点表格与 JSON 下载。`;
}
$('preview-json').onclick=()=>{if(!exported)return;$('json-output').value=JSON.stringify(exported,null,2);$('json-panel').hidden=false;};
$('download').onclick=()=>{if(!exported)return;$('preview-json').click();const blob=new Blob([JSON.stringify(exported,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='buy-vs-rent-comparison.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);};
