import {browserMode,compare} from './transport.js';
import {groups,fields,parseForm,syntheticExample,valueAt,readImport} from './form-model.js';
const $=id=>document.getElementById(id),yen=n=>'¥'+Math.round(n).toLocaleString('ja-JP'),duration=m=>m===0?'開始時':+(m/12).toFixed(2)+' 年（'+m+' か月）';
const labels=Object.fromEntries(fields.map(([,label,,path])=>[path,label]));
let origin='manual',exported=null,base={property:{},sources:[],evidence:[]},rentComparables=[],revision=0,pending=null;
for(const [i,[title,items]]of groups.entries()){
 const set=document.createElement(i===2?'details':'fieldset');set.className='group';
 const legend=document.createElement(i===2?'summary':'legend');legend.textContent=title;set.append(legend);
 const grid=document.createElement('div');grid.className='field-grid';
 for(const [key,label,unit,,,required]of items){
  const cell=document.createElement('div');cell.className='field';const lab=document.createElement('label');lab.htmlFor=key;lab.textContent=label+(required?' *':'')+' ';const units=document.createElement('span');units.textContent=unit;lab.append(units);
  const input=document.createElement('input');input.id=key;input.name=key;input.type='number';input.step=key==='builtYear'?'1':'any';input.inputMode='decimal';input.placeholder=required?'必須':'空欄で補完';input.required=!!required;input.setAttribute('aria-describedby',key+'-error');
  const error=document.createElement('p');error.id=key+'-error';error.className='field-error';cell.append(lab,input,error);grid.append(cell);
 }set.append(grid);$(i===1?'fields':'manual-fields').append(set);
}
function clearErrors(){for(const [key]of fields){$(key).removeAttribute('aria-invalid');$(key+'-error').textContent='';}$('form-status').className='';$('form-status').textContent='';}
function syncUrlMode(){for(const input of $('manual-fields').querySelectorAll('input'))input.disabled=!!$('listing-url').value.trim();}
function invalidate(){revision++;pending?.abort();pending=null;$('compare').disabled=false;exported=null;$('results').hidden=true;$('empty').hidden=false;$('json-panel').hidden=true;$('json-output').value='';}
function report(issue){
 const item=fields.find(x=>x[0]===issue.field||x[3]===issue.field),key=item?.[0],label=item?.[1]??'入力値';
 const message=issue.message??label+'が対応範囲外です。数値を確認してください。';$('form-status').className='error';$('form-status').textContent=message;
 if(key){$(key).setAttribute('aria-invalid','true');$(key+'-error').textContent=message;$(key).closest('details')?.setAttribute('open','');$(key).focus();}
}
function serverIssue(error){
 const d=error.detail,row=d?.errors?.[0]??d?.missingCriticalFields?.[0]??d?.conflictingFields?.[0]??d?.missingEvidenceFields?.[0],field=typeof row==='string'?row.split(':')[0]:undefined;
 if(d?.errors?.some(x=>x.includes('insufficient upfront assets')))return{field:'/assumptions/initialLiquidAssetsYen',message:'使える資金が初期費用を下回っています。実額を確認してください。空欄なら比較用の仮定資金を使います。'};
 if(d?.conflictingFields?.length)return{field:d.conflictingFields[0],message:'資料の数値が競合しています。採用する値を明示してください。'};
 return{field,message:field?(labels[field]??'入力値')+'を確認してください。負の費用、範囲外の値、端数月は使えません。':error.message};
}
$('calculator').addEventListener('input',()=>{syncUrlMode();invalidate();clearErrors();if(origin==='synthetic')origin='synthetic-edited';$('form-status').textContent='条件が変わりました。再度比較してください。';});
$('calculator').addEventListener('submit',async event=>{
 event.preventDefault();clearErrors();invalidate();let parsed;
 const url=$('listing-url').value.trim(),values=Object.fromEntries(new FormData(event.currentTarget));
 if(!browserMode&&!url&&!$('manual-tools').open&&!origin.startsWith('synthetic')&&origin!=='imported'){report({message:'物件URLを入力してください。'});$('listing-url').focus();return;}
 const personalKeys=['downPaymentYen','annualMortgageRate','mortgageTermYears','holdingPeriodYears','initialLiquidAssetsYen','annualAlternativeReturn'];
 try{parsed=url?parseForm(Object.fromEntries(personalKeys.map(k=>[k,values[k]])),undefined,[],false):parseForm(values,base,rentComparables);}catch{report({message:'読み込んだ JSON の構造を確認してください。'});return;}
 if(!parsed.ok){report(parsed.error);return;}
 const current=revision;pending=new AbortController();$('compare').disabled=true;$('form-status').textContent=url?'物件ページを読み取り、同棟・近隣の賃貸募集を確認しています…':'不足条件の補完と比較を実行しています…';
 try{
  const data=await compare(parsed.request,url,pending.signal);if(current!==revision)return;
  exported={...data,inputKind:url?'listing-url':origin,request:data.request??parsed.request};render(data);$('form-status').className='success';$('form-status').textContent='自動補完・減価計算・感度分析が完了しました。';
 }catch(error){if(current!==revision||error.name==='AbortError')return;report(error.code||error.detail?serverIssue(error):{message:browserMode?'計算できませんでした。入力値と JSON の内容を確認してください。':'ローカルサーバーに接続できません。起動状態を確認して再実行してください。'});}
 finally{if(current===revision){pending=null;$('compare').disabled=false;}}
});
function reset(){invalidate();clearErrors();$('calculator').reset();document.querySelector('details.group').open=false;base={property:{},sources:[],evidence:[]};rentComparables=[];origin='manual';$('case-file').value='';$('listing-url').value='';syncUrlMode();$('manual-tools').open=browserMode;$('case-kind').textContent=browserMode?'購入価格と専有面積を入力してください。分かる費用や条件も追加できます。':'物件URLを貼り付けて比較してください。分かる個人条件だけ追加できます。';$('import-status').textContent='保存済みの物件・比較JSONを再利用できます。';}
function loadExample(){reset();$('manual-tools').open=true;origin='synthetic';for(const [key,value]of Object.entries(syntheticExample))$(key).value=String(value);$('case-kind').textContent='架空のサンプル · 実物件や市場の標準値ではありません。';$('calculator').requestSubmit();}
$('example').onclick=loadExample;$('example-empty').onclick=loadExample;$('clear').onclick=()=>{reset();$('purchasePriceYen').focus();};
$('case-file').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file)return;invalidate();clearErrors();const current=revision;
 try{
  if(file.size>1048576)throw new Error('読み込むファイルは 1 MB 以下にしてください。');
  const data=JSON.parse(await file.text());if(current!==revision)return;const imported=readImport(data),check=parseForm({},imported.propertyCase,imported.rentComparables);
  if(!check.ok)throw new Error('JSON に購入価格と専有面積を含めてください。');
  base=imported.propertyCase;rentComparables=imported.rentComparables;origin='imported';$('calculator').reset();$('listing-url').value='';syncUrlMode();$('manual-tools').open=true;
  for(const [key,,,path,scale]of fields){const value=valueAt(base,path);if(value!=null)$(key).value=String(value/scale);}
  $('case-kind').textContent='読み込み資料を使用 · 空欄は元資料を優先し、不明分を補完します。変更値は元の値と区別して記録します。';
  $('import-status').textContent=file.name+' を読み込みました。賃貸比較事例 '+rentComparables.length+' 件。内容を確認して比較してください。';
 }catch(error){if(current===revision){reset();$('form-status').textContent=error instanceof SyntaxError?'JSON ファイルを読み取れません。形式を確認してください。':error.message;}}
});
function formatted(path,value){if(path.endsWith('Months'))return +(value/12).toFixed(2)+' 年';if(path.includes('Rate'))return +(value*100).toFixed(2)+'%';return yen(value);}
const methods={
 annualPropertyTaxYen:'面積 × 2,500円/年の税金予算。実際の課税額ではなく、1,500–4,500円/㎡の幅で検査します。',
 annualInsuranceYen:'年間3万円の予算。補償範囲の違いを1.5万–5万円で確認します。',
 purchaseCostsYen:'中古物件の諸費用6–9%という公開ガイドの中点7.5%。仲介費用を重ねて加算しません。',
 saleCostRate:'売却の仲介費用などの割合を予算化。合意済み手数料ではありません。',
 saleFixedCostsYen:'仲介の固定部分6.6万円と、登記等の暫定予算10万円です。',
 comparableRentMonthlyYen:'比較事例があれば面積調整した必須費用込み賃料の中央値。なければ価格の年3.5%を基準に保険・更新等の準備金を加えた粗い予算です。',
 initialCostsYen:'礼金1か月・仲介1.1か月・保証0.5か月と鍵等3.2万円。返還される敷金や前払家賃は経費に重ねません。',
 depreciationLandShareRate:'配分不明なら土地60%・建物40%。土地40–80%で不確実性を確認します。',
 depreciationRemainingMonths:'RC/SRCの47年を参考に築年から残存期間を仮定。築年不明なら30年、経過済みなら10年を仮置き。税法上の年数は実際の寿命とは異なります。',
 initialLiquidAssetsYen:'初期費用の高い予算にも対応できる共通資金の仮定。本人の貯蓄や返済能力の確認ではありません。',
 annualInterestRate:'不明な金利は年2%固定の比較条件。融資承認や銀行の提示金利ではありません。',
 downPaymentYen:'不明な頭金は購入価格の10%という比較条件です。',
 termMonths:'返済期間不明なら35年で比較します。',
 holdingPeriodMonths:'保有期間不明なら10年で比較します。',
 annualInvestmentReturnRate:'代替投資を年2%で比較し、0%・4%でも確認。収益予測ではありません。',
 annualGrowthRate:'賃貸総額の増加を年1%で仮置きし、0%・3%でも比較します。',
 annualOwnershipCostGrowthRate:'所有費用の増加を年2%で仮置きし、0%・4%でも比較します。',
 managementFeeMonthlyYen:'実額不明なら面積×200円/月の予算。建物の実額を優先します。',
 repairReserveMonthlyYen:'実額不明なら面積×200円/月の予算。追加徴収を保証する値ではありません。',
 otherMonthlyYen:'不明な維持費を月3,000円、幅0–10,000円で予算化します。'
};
function appendRow(target,values){const row=document.createElement('tr');for(const value of values){const td=document.createElement('td');td.textContent=value;row.append(td);}$(target).append(row);}
function sourceLink(url,label){const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noreferrer';return a;}
function renderResearch(research){
 $('research-panel').hidden=!research;if(!research)return;
 $('research-target').replaceChildren(sourceLink(research.targetUrl,research.name+' · '+research.address));
 const accessed=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'medium',timeStyle:'short'}).format(new Date(research.accessedAt));
 $('research-dates').textContent='取得：'+accessed+'（日本時間） · 掲載情報日：'+(research.informationDate??'未記載')+' · 次回更新：'+(research.nextUpdateDate??'未記載');
 const extra={'/property/structure':'構造','/property/address':'所在地','/property/stationName':'最寄り駅','/property/walkMinutes':'駅から徒歩'};
 $('research-facts').replaceChildren();for(const f of research.extractedFacts){let value=typeof f.value==='number'?formatted(f.field,f.value):f.value;if(f.field==='/property/exclusiveAreaSqm')value=f.value+' ㎡';if(f.field==='/property/builtYear')value=f.value+' 年';if(f.field==='/property/walkMinutes')value=f.value+' 分';appendRow('research-facts',[labels[f.field]??extra[f.field]??'掲載情報',value]);}
 $('research-rents').replaceChildren();for(const c of research.comparables){const tr=document.createElement('tr'),name=document.createElement('td');name.append(sourceLink(c.sourceUrl,c.name));tr.append(name);for(const text of [yen(c.monthlyRentYen),yen(c.mandatoryMonthlyFeesYen)+(c.unconfirmedFeeAllowanceMonthlyYen?'（うち未確認費用の予算 '+yen(c.unconfirmedFeeAllowanceMonthlyYen)+'）':''),c.areaSqm+' ㎡ / '+c.layout,c.contract+' / '+(c.informationDate??'日付未記載')]){const td=document.createElement('td');td.textContent=text;tr.append(td);}$('research-rents').append(tr);}
 $('research-searches').textContent=research.searches.map(x=>x.kind+'「'+x.keyword+'」：'+(x.status==='failed'?'取得失敗':x.candidateCount+'件の候補')).join(' / ')+'。採用 '+research.comparables.length+'件、除外 '+research.excluded.length+'件。募集条件は掲載時点の情報で、現在の空室を保証しません。';
 $('research-warnings').hidden=!research.warnings.length;$('research-warnings').textContent=research.warnings.join(' ');
}
function render(data){
 const result=data.result,r=result.decision,p=data.preparation,c=p.propertyCase,comps=data.request?.rentComparables??rentComparables;
 renderResearch(data.research);
 $('empty').hidden=true;$('results').hidden=false;
 $('result-period').textContent='保有期間 '+duration(r.month)+' · 建物減価を使った比較';
 $('leader').textContent={buy:'この条件では購入が有利',rent:'この条件では賃貸が有利',tie:'この条件では購入と賃貸は同程度'}[result.leader];
 $('difference').textContent='購入 − 賃貸：'+yen(r.buyMinusRentYen);
 $('result-kind').textContent=data.research?'公開ページの読取値・賃貸比較事例と、明示した仮定に基づく分析です。':origin.startsWith('synthetic')?'架空のサンプル結果 · 実物件の分析ではありません':'入力・読み込み資料と、表示した予算・仮定に基づく比較です。';
 $('buy-worth').textContent=yen(r.buyNetWorthYen);$('rent-worth').textContent=yen(r.rentNetWorthYen);
 $('capital-note').textContent=(p.hypotheticalAssets?'初期資金は比較用の仮定（本人の貯蓄ではありません）：':'双方の共通初期資金：')+yen(c.assumptions.initialLiquidAssetsYen)+'。残金と毎月の支出差額を年'+c.assumptions.annualInvestmentReturnRate*100+'%で運用する条件です。';
 const first=result.timeSeries[1],items=[['住宅ローンの毎月返済額',result.mortgage.scheduledMonthlyPaymentYen],['1か月目の購入総支出',first.buyHousingOutflowYen],['1か月目の賃貸総額',first.rentHousingOutflowYen],['購入の初期資金（頭金＋諸費用）',c.financing.downPaymentYen+c.transaction.purchaseCostsYen],['賃貸の初期費用（返還なし）',c.rent.initialCostsYen],['保有期間末の物件計算値',r.propertyValueYen],['保有期間末のローン残高',r.mortgageBalanceYen],['保有期間末の売却手取り',r.saleProceedsYen]];
 $('details').replaceChildren();for(const [label,value]of items){const div=document.createElement('div');div.className='detail';const span=document.createElement('span');span.textContent=label;const strong=document.createElement('strong');strong.textContent=yen(value);div.append(span,strong);$('details').append(div);}
 $('valuation-details').textContent='現在価格の土地 '+formatted('/Rate',c.assumptions.depreciationLandShareRate)+' は固定し、建物部分を残り '+duration(c.assumptions.depreciationRemainingMonths)+' で直線的に減価します。将来の成約価格ではありません。';
 const rentFilled=p.filled.find(x=>x.field==='/rent/comparableRentMonthlyYen');
 $('research-note').textContent=!comps.some(x=>x.active)&&rentFilled?'賃貸比較事例がないため、賃料は利回りから置いた幅の広い予算です。市場賃料の調査値ではありません。':comps.some(x=>x.leaseTermMonths&&x.leaseTermMonths<r.month)?'比較事例は面積・間取り等が異なります。定期借家の終了後は同程度の住み替えを仮定し、更新・引越し費用を概算しています。':'賃貸総額は入力・資料を使用します。必須費用と更新等の扱いを確認してください。';
 $('completion-summary').textContent=p.filled.length+' 項目を自動補完しました。推定・予算と資料の実額を区別します。';
 $('completion-rows').replaceChildren();$('basis').replaceChildren();
 for(const x of p.filled){appendRow('completion-rows',[labels[x.field]??x.field.split('/').at(-1),formatted(x.field,x.value),x.range.low===x.range.high?'基準条件':formatted(x.field,x.range.low)+'–'+formatted(x.field,x.range.high)]);const item=document.createElement('p');item.className='subtle';item.textContent=(labels[x.field]??'比較条件')+'：'+(methods[x.field.split('/').at(-1)]??'根拠と仮定を含めた予算です。');$('basis').append(item);}
 $('sources').replaceChildren();for(const s of c.sources??[]){if(s.kind!=='url')continue;let url;try{url=new URL(s.locator);}catch{continue;}if(!['http:','https:'].includes(url.protocol))continue;const line=document.createElement('p'),a=document.createElement('a');a.href=url.href;a.textContent='資料：'+url.hostname;a.target='_blank';a.rel='noreferrer';line.append(a);$('sources').append(line);}
 $('checkpoints').replaceChildren();for(const point of result.checkpoints)appendRow('checkpoints',[duration(point.month),yen(point.buyNetWorthYen),yen(point.rentNetWorthYen),yen(point.buyMinusRentYen)]);
 const b=result.breakEven;$('break-even').textContent=(b.alreadyAheadAtMonthZero?'開始時点では購入が同額以上です。 ':'')+(b.firstCrossingMonth===null?'比較期間内に、購入が賃貸を上回る逆転はありません。':'購入が初めて同額以上になる時点：'+duration(b.firstCrossingMonth)+'。')+(b.transitions>1?' 優劣は '+b.transitions+' 回切り替わっています。':'');
 $('sustained').textContent=b.sustainedCrossingMonth===null?'終了時点では購入の純資産が賃貸を下回っています。':duration(b.sustainedCrossingMonth)+' から終了まで、購入が同額以上を維持します。';
 const names={'land-allocation':'土地の配分','building-remaining-life':'建物の残存期間','investment-return':'投資収益率','rent-growth':'賃貸総額の増加率','ownership-growth':'所有費用の増加率','completion-budget-low':'補完予算を同時に低め','completion-budget-high':'補完予算を同時に高め','comparable-rent-low':'比較賃料を低め','comparable-rent-high':'比較賃料を高め','loan-rate-plus-1pct':'金利を1ポイント上げる'};
 $('scenario-rows').replaceChildren();for(const s of data.sensitivity.scenarios){const prefix=Object.keys(names).find(k=>s.name.startsWith(k));let name=names[prefix]??'比較条件';if(s.patches.length===1&&prefix!=='loan-rate-plus-1pct')name+=' '+formatted(s.patches[0].path,s.patches[0].value);appendRow('scenario-rows',[name,{buy:'購入',rent:'賃貸',tie:'同程度'}[s.leader],yen(s.decision.buyMinusRentYen)]);}
 const flips=data.sensitivity.scenarios.filter(s=>s.leader!==result.leader).length;
 $('sensitivity-note').textContent=data.sensitivity.scenarios.length+' 条件を比較し、有利な側が変わる条件は '+flips+' 件です。価格動向は予測せず、配分・残存期間や費用の幅を確認します。'+(p.skippedScenarios.length?'資金不足で実行できない条件：'+p.skippedScenarios.length+' 件。':'');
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

if(browserMode){$('listing-url').disabled=true;$('manual-tools').open=true;$('manual-tools').after($('fields'));}
