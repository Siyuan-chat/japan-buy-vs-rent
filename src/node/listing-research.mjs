import {parseHTML} from 'linkedom';
const compact=value=>(value??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const identity=value=>compact(value).replace(/[\s・･\-ー]/g,'');
const fail=(code,message)=>Object.assign(new Error(message),{code,status:422});
export function listingUrl(value){
 let u;try{u=new URL(value.trim());}catch{throw fail('INVALID_LISTING_URL','物件URLを確認してください。');}
 if(u.username||u.password||u.port&&u.port!=='443'||!['http:','https:'].includes(u.protocol))throw fail('INVALID_LISTING_URL','公開物件の HTTPS URL を指定してください。');
 const host=u.hostname.replace(/^www\./,'');
 if(!(host==='suumo.jp'&&/^\/ms\/chuko\/[a-z_]+\/sc_[a-z_]+\/nc_\d+\/?$/.test(u.pathname))&&!(host==='mec-h.com'&&/^\/mansion\/detail\/[a-zA-Z0-9]+\/?$/.test(u.pathname)))throw fail('UNSUPPORTED_LISTING','SUUMOの中古マンション、または三菱地所の住まいリレーの物件詳細URLに対応しています。');
 return 'https://'+(host==='mec-h.com'?'www.mec-h.com':'suumo.jp')+u.pathname;
}
function publicUrl(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.port&&!['443'].includes(u.port)||!['suumo.jp','www.suumo.jp','www.mec-h.com','mec-h.com'].includes(u.hostname))throw fail('UNSAFE_REDIRECT','掲載サイト外への転送を停止しました。');
 return u;
}
export async function fetchPublicPage(url){
 let current=publicUrl(url);
 const original=current,unitPage=/\/nc_\d+\/?$|\/bc_\d+\/?$|\/mansion\/detail\//.test(original.pathname);
 for(let redirects=0;redirects<=3;redirects++){
  const response=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html'}});
  if(response.status>=300&&response.status<400){const location=response.headers.get('location');await response.body?.cancel();if(!location)throw fail('SOURCE_UNAVAILABLE','掲載サイトの転送先を確認できません。');const next=publicUrl(new URL(location,current));if(unitPage&&(next.hostname.replace(/^www\./,'')!==original.hostname.replace(/^www\./,'')||next.pathname.replace(/\/$/,'')!==original.pathname.replace(/\/$/,'')))throw fail('SOURCE_CHANGED','別の住戸・一覧への転送を停止しました。元の物件情報を確認できません。');current=next;continue;}
  if(!response.ok){await response.body?.cancel();throw fail('SOURCE_UNAVAILABLE','掲載ページを取得できません（HTTP '+response.status+'）。');}
  if(!response.headers.get('content-type')?.includes('text/html')){await response.body?.cancel();throw fail('SOURCE_UNAVAILABLE','物件のHTMLページを指定してください。');}
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{for(;;){const{done,value}=await reader.read();if(done)break;size+=value.length;if(size>2500000)throw fail('SOURCE_TOO_LARGE','掲載ページが取得可能なサイズを超えています。');chunks.push(value);}}finally{await reader.cancel();}
  const html=Buffer.concat(chunks).toString('utf8');
  return{url:current.href,html};
 }
 throw fail('SOURCE_UNAVAILABLE','掲載サイトの転送が多いため取得を停止しました。');
}
export function yenAmount(raw){
 const s=compact(raw).replace(/[, ]/g,'');
 const match=s.match(/((?:\d+(?:\.\d+)?億)?(?:\d+(?:\.\d+)?万)?(?:\d+(?:\.\d+)?)?)円/);
 if(!match?.[1])return null;
 let rest=match[1],total=0;
 rest=rest.replace(/(\d+(?:\.\d+)?)億/,(_,n)=>{total+=Number(n)*1e8;return'';});
 rest=rest.replace(/(\d+(?:\.\d+)?)万/,(_,n)=>{total+=Number(n)*1e4;return'';});
 return Math.round(total+(rest?Number(rest):0));
}
function page(html){
 const{document}=parseHTML(html);
 for(const e of document.querySelectorAll('script,style,noscript'))e.remove();
 const fullText=compact(document.body?.textContent??document.textContent);
 if(/現在、この物件情報は掲載終了|この物件の掲載は終了|ご指定の物件情報は見つかりません|掲載が終了しました|お探しの物件は見つかりません/.test(fullText))throw fail('ENDED_LISTING','この物件は掲載終了、または物件情報を確認できません。おすすめ物件の値は代用しません。');
 for(const e of document.querySelectorAll('aside,.cassetteitem,[class*="recommend"],[id*="recommend"]'))e.remove();
 const cells=[...document.querySelectorAll('th,dt')].map(e=>({label:compact(e.textContent).replace(/\s*ヒント.*$/,''),value:compact(e.nextElementSibling?.textContent)}));
 const get=pattern=>cells.find(x=>pattern.test(x.label))?.value??'';
 const title=compact(document.querySelector('h1')?.textContent);
 const text=compact(document.body?.textContent??document.textContent);
 return{document,cells,get,title,text};
}
function dateFrom(raw){const m=compact(raw).match(/(20\d{2})[年/.-](\d{1,2})[月/.-](\d{1,2})/);return m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):null;}
const japanDate=iso=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
function district(raw){return compact(raw).replaceAll(' ','').match(/^(?:東京都|北海道|京都府|大阪府|.{2,3}県)(?:[^0-9]+?[市区郡])/u)?.[0]??null;}
export function parseSalePage(html,url,accessedAt){
 const p=page(html),name=p.get(/^物件名$/)||p.title.replace(/^\[?【[^】]*】/,'').replace(/\s*(?:中古マンション物件情報|[（(].*|[-｜|].*)$/,'').trim();
 const priceText=p.get(/^価格$/),areaText=p.get(/^専有面積$/),price=yenAmount(priceText),area=Number(areaText.match(/([\d.]+)\s*m[2²]/)?.[1]);
 if(!name||!price||!area||/[～~]/.test(priceText))throw fail('LISTING_FIELDS_MISSING','対象物件の名称・価格・面積を正確に読み取れません。別の物件の値で補完せず停止しました。');
 const source={id:'listing-target',kind:'url',locator:url,accessedAt};
 const propertyCase={property:{},ownershipCosts:{},sources:[source],evidence:[]};
 function fact(field,value,quote){if(value==null||value==='')return;const[,section,key]=field.split('/');propertyCase[section]??={};propertyCase[section][key]=value;propertyCase.evidence.push({field,value,category:'FACT',sourceId:source.id,note:'掲載ページの対象住戸（空白・全角を正規化）: '+quote});}
 fact('/property/purchasePriceYen',price,priceText);fact('/property/exclusiveAreaSqm',area,areaText);
 const built=p.get(/^(?:完成時期|築年月)/),year=Number(built.match(/(20\d{2}|19\d{2})年/)?.[1]);if(year)fact('/property/builtYear',year,built);
 const structure=p.get(/^構造/ )||p.get(/^所在階\/構造/);fact('/property/structure',structure,structure);
 const address=p.get(/^所在地$/).replace(/\s*地図.*$/,'');fact('/property/address',address,address);
 const transport=p.get(/^交通$/),station=transport.match(/[「『]([^」』]+)[」』]/)?.[1],walk=transport.match(/(?:徒歩|歩)\s*(\d+)分/)?.[1];
 fact('/property/stationName',station,transport);if(walk)fact('/property/walkMinutes',Number(walk),transport);
 for(const[label,field]of [[/^管理費$/,'managementFeeMonthlyYen'],[/^修繕積立金$/,'repairReserveMonthlyYen']]){const value=p.get(label);fact('/ownershipCosts/'+field,yenAmount(value),value);}
 const other=p.cells.filter(x=>/その他(?:費用|面積)/.test(x.label)).map(x=>x.value);
 const unique=[...new Set(other)],fees=[];
 for(const text of unique){for(const m of text.matchAll(/使用料[：:]?\s*[（(]?\s*([\d,.万億]+円)\s*[／/]\s*月/g)){const value=yenAmount(m[1]);if(value!=null)fees.push({value,quote:m[0]});}}
 if(fees.length)fact('/ownershipCosts/otherMonthlyYen',fees.reduce((sum,x)=>sum+x.value,0),fees.map(x=>x.quote).join(' / '));
 const updated=dateFrom(p.get(/^情報(?:更新|提供)日$/)||p.text.match(/情報(?:更新|提供)日[：:\s]*[^。]{0,30}/)?.[0]);
 const nextUpdate=dateFrom(p.get(/^次回更新予定日$/)||p.text.match(/次回更新予定日[：:\s]*[^。]{0,30}/)?.[0]);
 return{propertyCase,metadata:{name,address,layout:p.get(/^間取り$/),district:district(address),station,informationDate:updated,nextUpdateDate:nextUpdate,targetUrl:url}};
}
export function rentSearchUrl(keyword,region){return'https://suumo.jp/jj/chintai/ichiran/FR301FC001/?ar='+region+'&bs=040&fw2='+encodeURIComponent(keyword);}
function regionFor(address){
 const regions=[['010',/北海道/],['020',/青森|岩手|宮城|秋田|山形|福島/],['030',/茨城|栃木|群馬|埼玉|千葉|東京|神奈川/],['040',/新潟|富山|石川|福井|山梨|長野/],['050',/岐阜|静岡|愛知|三重/],['060',/滋賀|京都|大阪|兵庫|奈良|和歌山/],['070',/鳥取|島根|岡山|広島|山口/],['080',/徳島|香川|愛媛|高知/],['090',/福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄/]];
 return regions.find(([,r])=>r.test(address))?.[0]??null;
}
export function searchCandidates(html,target,sameBuilding=true){
 const{document}=parseHTML(html),result=[];
 for(const card of document.querySelectorAll('.cassetteitem')){
  const name=compact(card.querySelector('.cassetteitem_content-title')?.textContent),address=compact(card.querySelector('.cassetteitem_detail-col1')?.textContent);
  if(sameBuilding&&identity(name)!==identity(target.name))continue;
  if(target.district&&!address.replaceAll(' ','').startsWith(target.district))continue;
  for(const row of card.querySelectorAll('.cassetteitem_other tbody tr')){
   const area=Number(compact(row.querySelector('.cassetteitem_menseki')?.textContent).match(/[\d.]+/)?.[0]);
   if(!area||area/target.area<.75||area/target.area>1.35)continue;
   const href=row.querySelector('a[href*="/chintai/"]')?.getAttribute('href');if(!href)continue;
   const u=new URL(href,'https://suumo.jp'),bc=u.searchParams.get('bc')??u.pathname.match(/\/bc_(\d+)\//)?.[1];if(!/^\d+$/.test(bc??''))continue;
   result.push({url:'https://suumo.jp/chintai/bc_'+bc+'/',name,address,area,score:Math.abs(area/target.area-1)+(compact(row.querySelector('.cassetteitem_madori')?.textContent)!==compact(target.layout)?0.15:0)});
  }
 }
 return[...new Map(result.sort((a,b)=>a.score-b.score).map(x=>[x.url,x])).values()].slice(0,4);
}
export function parseRentPage(html,url,target,accessedAt,sameBuilding=true){
 const p=page(html),d=p.document,name=p.title.split(/\s+-\s+/)[0].trim();
 const body=compact(d.querySelector('.property_view_detail--floor_type')?.textContent),address=compact(d.querySelector('.property_view_detail--location .property_view_detail-body')?.textContent);
 const area=Number(body.match(/専有面積\s*([\d.]+)\s*m[2²]/)?.[1]),layout=body.match(/間取り\s*([0-9A-Z+]+)/)?.[1];
 const rentText=compact(d.querySelector('.property_view_main-emphasis')?.textContent),rent=yenAmount(rentText);
 if(!rent||!area||!layout||sameBuilding&&identity(name)!==identity(target.name)||target.district&&!address.replaceAll(' ','').startsWith(target.district)||area/target.area<.75||area/target.area>1.35)throw fail('NOT_COMPARABLE','物件の同一性・地域・面積を確認できない賃貸候補を除外しました。');
 const built=p.get(/^築年月$/),year=Number(built.match(/(20\d{2}|19\d{2})年/)?.[1]);
 if(!sameBuilding&&target.builtYear&&(!year||Math.abs(year-target.builtYear)>10))throw fail('NOT_COMPARABLE','築年の差が大きい、または不明な近隣候補を除外しました。');
 const contract=p.get(/^契約期間$/),lease=contract.match(/定期借家\s*(\d+)\s*年/);
 const managementText=compact(d.querySelector('.property_view_main-data')?.textContent),management=yenAmount(managementText);
 const guarantee=p.get(/^保証会社$/),monthly=guarantee.match(/月額保証(?:委託)?料[：:]\s*([\d,.万]+円)/),knownGuarantee=monthly?yenAmount(monthly[1]):null;
 const knownFees=(management??0)+(knownGuarantee??0),unknownFees=management==null||knownGuarantee==null;
 const mandatoryMonthlyFeesYen=knownFees+(unknownFees?3000:0);
 const update=dateFrom(p.get(/^情報更新日$/)),nextUpdate=dateFrom(p.get(/^次回更新予定日$/));
 if(nextUpdate&&nextUpdate<japanDate(accessedAt))throw fail('STALE_COMPARABLE','更新予定日を過ぎた賃貸候補を除外しました。');
 if(!sameBuilding&&target.station){const access=compact(d.querySelector('.property_view_detail--train')?.textContent);if(!access.includes(target.station))throw fail('NOT_COMPARABLE','同じ最寄り駅を確認できない候補を除外しました。');}
 return{comparable:{monthlyRentYen:rent,mandatoryMonthlyFeesYen,areaSqm:area,active:true,layout,leaseTermMonths:lease?Number(lease[1])*12:null,source:{id:'rent-'+url.match(/bc_(\d+)/)[1],kind:'url',locator:url,accessedAt}},observation:{name,address,layout,areaSqm:area,monthlyRentYen:rent,mandatoryMonthlyFeesYen,knownFeesMonthlyYen:knownFees,unconfirmedFeeAllowanceMonthlyYen:unknownFees?3000:0,leaseType:lease?'定期借家':'記載確認要',contract,informationDate:update,nextUpdateDate:nextUpdate,sourceUrl:url,rentQuote:rentText,managementQuote:managementText,guaranteeQuote:guarantee}};
}
export async function researchListing(value,{loadPage=fetchPublicPage,now=new Date().toISOString()}={}){
 const url=listingUrl(value),warnings=[],searches=[],excluded=[];
 let target;try{target=await loadPage(url);}catch(error){throw fail(error.code??'SOURCE_UNAVAILABLE',error.status===422?error.message:'物件ページの取得に失敗しました。接続または掲載状況を確認してください。');}
 const parsed=parseSalePage(target.html,target.url??url,now),meta=parsed.metadata,targetInfo={...meta,area:parsed.propertyCase.property.exclusiveAreaSqm,builtYear:parsed.propertyCase.property.builtYear};
 if(meta.nextUpdateDate&&meta.nextUpdateDate<japanDate(now))warnings.push('売買ページの更新予定日を過ぎています。価格は掲載時点の参考値です。');
 const region=regionFor(meta.address),rentComparables=[],observations=[],seenUnits=new Set();
 if(!region)warnings.push('所在地の地域を特定できず、賃貸調査を実行できませんでした。');
 else{
  const plans=[{keyword:meta.name,same:true},...(meta.station?[{keyword:meta.station,same:false}]:[])];
  for(const plan of plans){
   if(rentComparables.length>=2)break;
   const searchUrl=rentSearchUrl(plan.keyword,region);const search={keyword:plan.keyword,kind:plan.same?'同棟':'近隣・同駅',url:searchUrl,status:'searched'};searches.push(search);
   try{
    const result=await loadPage(searchUrl),candidates=searchCandidates(result.html,targetInfo,plan.same);search.candidateCount=candidates.length;
    const details=await Promise.allSettled(candidates.map(async x=>{const r=await loadPage(x.url);return parseRentPage(r.html,x.url,targetInfo,now,plan.same);}));
    for(let i=0;i<details.length;i++){const r=details[i];if(r.status==='rejected'){excluded.push({url:candidates[i].url,reason:r.reason.message});continue;}const value=r.value,key=identity(value.observation.name)+'|'+value.comparable.areaSqm+'|'+value.comparable.monthlyRentYen;if(seenUnits.has(key))continue;seenUnits.add(key);rentComparables.push(value.comparable);observations.push(value.observation);}
   }catch(error){search.status='failed';search.reason=error.message;warnings.push(plan.same?'同棟賃料の調査に失敗しました。':'近隣賃料の調査に失敗しました。');}
  }
 }
 if(!rentComparables.length)warnings.push('採用できる賃貸募集が見つからなかったため、賃料は広い予算仮定を使用します。調査済みの市場賃料ではありません。');
 return{propertyCase:parsed.propertyCase,rentComparables,research:{...meta,accessedAt:now,searches,comparables:observations,excluded,warnings,extractedFacts:parsed.propertyCase.evidence.map(e=>({field:e.field,value:e.value,normalizedExcerpt:e.note.replace('掲載ページの対象住戸（空白・全角を正規化）: ',''),sourceUrl:parsed.propertyCase.sources[0].locator}))}};
}
