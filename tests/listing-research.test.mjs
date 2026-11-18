import test from 'node:test';
import assert from 'node:assert/strict';
import {listingUrl,yenAmount,parseSalePage,parseRentPage,searchCandidates,researchListing,fetchPublicPage} from '../src/node/listing-research.mjs';
const url='https://suumo.jp/ms/chuko/tokyo/sc_koto/nc_21503913/',now='2026-11-18T01:00:00Z';
const tr=(label,value)=>'<tr><th>'+label+'</th><td>'+value+'</td></tr>';
const sale='<html><body><aside><table>'+tr('価格','999万円')+'</table></aside><h1>テスト豊洲</h1><table>'+tr('物件名','テスト豊洲')+tr('価格','9480万円')+tr('専有面積','65.77m<sup>2</sup>')+tr('完成時期（築年月）','2007年2月')+tr('所在地','東京都江東区豊洲４')+tr('構造・階建て','SRC18階建')+tr('交通','東京メトロ「豊洲」歩4分')+tr('管理費','1万2032円／月')+tr('修繕積立金','1万2630円／月')+tr('その他面積','専用庭35m2（使用料1100円／月）')+tr('情報更新日','2026/11/18')+'</table></body></html>';
const target={name:'テスト豊洲',area:65.77,layout:'2LDK',district:'東京都江東区',station:'豊洲',builtYear:2007};
function rental({name='テスト豊洲',next='2026/12/02',management='-',ended=false}={}){return'<html><body>'+(ended?'現在、この物件情報は掲載終了しています':'')+'<h1>'+name+' - 仲介会社の物件</h1><div class="property_view_main-emphasis">28万円</div><div class="property_view_main-data">管理費 '+management+'</div><div class="property_view_detail--floor_type">間取り 3LDK 専有面積 71.21m2</div><div class="property_view_detail--location"><div class="property_view_detail-body">東京都江東区豊洲４</div></div><table>'+tr('築年月','2007年2月')+tr('契約期間','定期借家 3年')+tr('保証会社','月額保証委託料：１，０００円')+tr('次回更新予定日',next)+'</table></body></html>';}
function card(name='テスト豊洲'){return'<div class="cassetteitem"><div class="cassetteitem_content-title">'+name+'</div><div class="cassetteitem_detail-col1">東京都江東区豊洲４</div><table class="cassetteitem_other"><tbody><tr><td><span class="cassetteitem_menseki">71.21m2</span><span class="cassetteitem_madori">3LDK</span><a href="/chintai/jnc_000000001/?bc=100000000001">詳細</a></td></tr></tbody></table></div>';}
test('listing reader handles Japanese units and restricts public listing destinations',()=>{
 assert.equal(yenAmount('1億2345万円'),123450000);assert.equal(yenAmount('1万2032円／月'),12032);assert.equal(yenAmount('-'),null);assert.equal(yenAmount('0円'),0);
 assert.equal(listingUrl(url+'?utm_source=tracking#x'),url);
 assert.equal(listingUrl('https://www.mec-h.com/mansion/detail/D73X00346'),'https://www.mec-h.com/mansion/detail/D73X00346');
 for(const u of ['file:///private','https://127.0.0.1/','https://suumo.jp.evil.example/ms/chuko/a/sc_a/nc_1/','https://user:pass@suumo.jp/ms/chuko/a/sc_a/nc_1/','https://suumo.jp:8080/ms/chuko/a/sc_a/nc_1/'])assert.throws(()=>listingUrl(u));
});
test('target extraction ignores recommendation prices and does not replace ended listings',()=>{
 const p=parseSalePage(sale,url,now);assert.equal(p.propertyCase.property.purchasePriceYen,94800000);assert.equal(p.propertyCase.property.exclusiveAreaSqm,65.77);assert.equal(p.propertyCase.ownershipCosts.otherMonthlyYen,1100);assert.equal(p.metadata.informationDate,'2026-11-18');
 assert.throws(()=>parseSalePage(sale.replace('<body>','<body>現在、この物件情報は掲載終了しています'),url,now),e=>e.code==='ENDED_LISTING');
 assert.throws(()=>parseSalePage('<h1>読取不能</h1><aside>9480万円 65.77m2</aside>',url,now),e=>e.code==='LISTING_FIELDS_MISSING');
});
test('rent search verifies building identity and details retain lease and partial-fee uncertainty',()=>{
 assert.equal(searchCandidates(card('無関係な建物'),target).length,0);
 assert.equal(searchCandidates(card(),target)[0].url,'https://suumo.jp/chintai/bc_100000000001/');
 const r=parseRentPage(rental(),'https://suumo.jp/chintai/bc_100000000001/',target,now);
 assert.equal(r.comparable.monthlyRentYen,280000);assert.equal(r.comparable.mandatoryMonthlyFeesYen,4000);assert.equal(r.observation.unconfirmedFeeAllowanceMonthlyYen,3000);assert.equal(r.comparable.leaseTermMonths,36);
 assert.equal(parseRentPage(rental({management:'0円'}),'https://suumo.jp/chintai/bc_100000000001/',target,now).comparable.mandatoryMonthlyFeesYen,1000);
 for(const args of [{name:'違う建物'},{next:'2026/10/01'},{ended:true}])assert.throws(()=>parseRentPage(rental(args),'https://suumo.jp/chintai/bc_100000000001/',target,now));
 assert.throws(()=>parseRentPage(rental({next:'2026/11/17'}),'https://suumo.jp/chintai/bc_100000000001/',target,'2026-11-17T18:00:00Z'),e=>e.code==='STALE_COMPARABLE');
});
test('research uses actual detail records and makes empty/failed rent research explicit',async()=>{
 const loadPage=async u=>({url:u,html:u.includes('/ms/')?sale:u.includes('FR301FC001')?card():rental()});
 const r=await researchListing(url,{loadPage,now});assert.equal(r.rentComparables.length,1);assert.equal(r.research.searches[0].keyword,'テスト豊洲');assert.ok(r.research.extractedFacts.every(x=>x.sourceUrl===url));
 const noRents=await researchListing(url,{loadPage:async u=>({url:u,html:u.includes('/ms/')?sale:'<h1>該当なし</h1>'}),now});assert.equal(noRents.rentComparables.length,0);assert.ok(noRents.research.warnings.some(x=>x.includes('市場賃料ではありません')));
 const failed=await researchListing(url,{loadPage:async u=>{if(!u.includes('/ms/'))throw new Error('network');return{url:u,html:sale};},now});assert.ok(failed.research.searches.every(x=>x.status==='failed'));
});
test('retriever rejects redirect to a private destination without following it',async()=>{
 const original=globalThis.fetch,calls=[];globalThis.fetch=async u=>{calls.push(String(u));return new Response('',{status:302,headers:{location:'http://127.0.0.1/private'}});};
 try{await assert.rejects(()=>fetchPublicPage(url),e=>e.code==='UNSAFE_REDIRECT');assert.equal(calls.length,1);globalThis.fetch=async()=>new Response('',{status:302,headers:{location:'https://suumo.jp/ms/chuko/tokyo/sc_koto/nc_99999999/'}});await assert.rejects(()=>fetchPublicPage(url),e=>e.code==='SOURCE_CHANGED');}finally{globalThis.fetch=original;}
});
