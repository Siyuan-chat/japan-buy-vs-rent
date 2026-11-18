import {tryRunSimulation} from '/dist/core/index.js';
import {groups,fields,parseForm,syntheticExample} from './form-model.js';
const $ = id => document.getElementById(id);
const yen = n => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const duration = m => m===0?'開始時':`${+(m/12).toFixed(2)} 年（${m} か月）`;
let origin = 'manual', exported = null;
for (const [title,items] of groups) {
  const set = document.createElement('fieldset'); set.className='group';
  const legend=document.createElement('legend');legend.textContent=title;set.append(legend);
  const grid=document.createElement('div');grid.className='field-grid';
  for(const [key,label,unit,full] of items){
    const cell=document.createElement('div');cell.className=`field${full?' full':''}`;
    const lab=document.createElement('label');lab.htmlFor=key;lab.append(document.createTextNode(label+' '));
    const units=document.createElement('span');units.textContent=unit;lab.append(units);
    const input=document.createElement('input');input.id=key;input.name=key;input.type='number';input.step=unit==='か月'?'1':'any';input.inputMode='decimal';input.setAttribute('aria-describedby',`${key}-error`);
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
  const messages={initialLiquidAssetsYen:'初期資産は、購入・賃貸それぞれの初期費用を賄える金額を入力してください。',downPaymentYen:'頭金は購入価格以下にしてください。',simulationHorizonMonths:'シミュレーション期間は保有期間以上、1200 か月以下にしてください。',mortgageTermMonths:'返済期間は 1–1200 か月の整数で入力してください。',holdingPeriodMonths:'保有期間は 1–1200 か月の整数で入力してください。'};
  const message=issue.code?(messages[key]??`${labels[key]??'入力値'}が対応範囲外です。数値を確認してください。`):issue.message;
  $('form-status').textContent=message;
  if($(key)){ $(key).setAttribute('aria-invalid','true');$(`${key}-error`).textContent=message;$(key).focus(); }
}
$('calculator').addEventListener('input',()=>{invalidate();clearErrors();if(origin==='synthetic')origin='synthetic-edited';$('form-status').textContent='条件が変更されました。再度比較してください。';});
$('calculator').addEventListener('submit',event=>{
  event.preventDefault();clearErrors();invalidate();
  const parsed=parseForm(Object.fromEntries(new FormData(event.currentTarget)));
  if(!parsed.ok){report(parsed.error);return;}
  try{
    const result=tryRunSimulation(parsed.input,parsed.options);
    if(!result.ok){report(result.error);return;}
    exported={formatVersion:1,modelVersion:'0.1.0',inputKind:origin,evidenceStatus:'manual-assumptions-not-frozen',input:parsed.input,options:parsed.options,result:result.value};
    render(result.value);$('form-status').textContent='比較結果を更新しました。';
  }catch(error){console.error(error);$('form-status').textContent='計算中にエラーが発生しました。入力を確認して再実行してください。';}
});
function loadExample(){clearErrors();invalidate();origin='synthetic';for(const [key,value] of Object.entries(syntheticExample))$(key).value=String(value);$('case-kind').textContent='架空のサンプル · 計算を試すためのデータです。市場価格や推奨する前提ではありません。';$('calculator').requestSubmit();}
$('example').onclick=loadExample;$('example-empty').onclick=loadExample;
$('clear').onclick=()=>{$('calculator').reset();clearErrors();invalidate();origin='manual';$('case-kind').textContent='ご自身の条件を入力してください。不明な項目は確認し、費用がかからないと確認できた項目には 0 を入力してください。';$('purchasePriceYen').focus();};
function render(result){
  const r=result.decision;$('empty').hidden=true;$('results').hidden=false;
  $('result-period').textContent=`保有期間 ${duration(r.month)} · 入力した前提に基づく比較`;
  $('leader').textContent={buy:'購入した場合の純資産が多い',rent:'賃貸の場合の純資産が多い',tie:'購入と賃貸の純資産は同程度'}[result.leader];
  $('difference').textContent=`購入 − 賃貸：${yen(r.buyMinusRentYen)}`;
  $('result-kind').textContent=origin==='manual'?'手入力のシナリオ · 出典は未確認':origin==='synthetic'?'架空のサンプル結果 · 実物件の分析ではありません':'架空のサンプルを変更したシナリオ · 実物件の分析ではありません';
  $('buy-worth').textContent=yen(r.buyNetWorthYen);$('rent-worth').textContent=yen(r.rentNetWorthYen);
  const b=result.breakEven;
  const initial=b.alreadyAheadAtMonthZero?'開始時点では、購入時の純資産が賃貸時と同額以上です。 ':'';
  const crossing=b.firstCrossingMonth===null?`${duration(result.horizonMonths)} までに、賃貸が上回る状態から購入が同額以上になる逆転はありません。`:`賃貸が上回る状態から購入が初めて同額以上になる時点：${duration(b.firstCrossingMonth)}。`;
  const reversals=b.transitions>1?` 期間中の優劣は ${b.transitions} 回切り替わっています。最初の逆転後も優位が続くとは限りません。`:'';
  $('break-even').textContent=initial+crossing+reversals;
  $('sustained').textContent=b.sustainedCrossingMonth===null?'シミュレーション終了時点では、購入時の純資産が賃貸時を下回っています。':`${duration(b.sustainedCrossingMonth)} からシミュレーション終了まで、購入時の純資産は賃貸時と同額以上を維持します。終了後については推定しません。`;
  const first=result.timeSeries[1];
  const items=[['住宅ローンの毎月返済額（予定額）',result.mortgage.scheduledMonthlyPaymentYen],['1 か月目の購入時の総支出',first.buyHousingOutflowYen],['1 か月目の賃貸総額',first.rentHousingOutflowYen],['1 か月目の共通住居費予算',first.sharedHousingBudgetYen],['保有期間末の物件価格',r.propertyValueYen],['保有期間末のローン残高',r.mortgageBalanceYen],['保有期間末の売却手取り額',r.saleProceedsYen],['保有期間末の購入者の投資口座残高',r.buyPortfolioYen]];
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
  node('line',{x1:x(holding),x2:x(holding),y1:24,y2:254,stroke:'#7f9187','stroke-dasharray':'4 5'});node('text',{x:Math.min(x(holding)+7,600),y:18},'保有期間');
  for(const [key,color] of [['buyNetWorthYen','#126453'],['rentNetWorthYen','#ce8c42']]){node('path',{d:series.map((r,i)=>`${i?'L':'M'}${x(r.month).toFixed(2)},${y(r[key]).toFixed(2)}`).join(' '),fill:'none',stroke:color,'stroke-width':2.5});const r=series[holding];node('circle',{cx:x(holding),cy:y(r[key]),r:4,fill:color});}
  $('chart-desc').textContent=`シミュレーション期間は ${series.at(-1).month} か月です。保有期間 ${holding} か月時点の純資産は、購入 ${yen(series[holding].buyNetWorthYen)}、賃貸 ${yen(series[holding].rentNetWorthYen)} です。全数値は時点別の表と JSON で確認できます。`;
}
$('preview-json').onclick=()=>{if(!exported)return;$('json-output').value=JSON.stringify(exported,null,2);$('json-panel').hidden=false;};
$('download').onclick=()=>{if(!exported)return;$('preview-json').click();const blob=new Blob([JSON.stringify(exported,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='buy-vs-rent-comparison.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);};
