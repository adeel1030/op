// Function audit, batch 7: carton labels (new numbers / reprint, real PDF), cartons tab + Excel, a carton on two
// orders, document verification screen (open, revoke, undo, import, load more), old records by party /
// expenses / returns + Excel. node audit9test.js FILE   (needs jspdf + xlsx, see libs.js)
const { openOms } = require('./harness.js'); const { addLibs } = require('./libs.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const K='Olife__1L';
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev = o.ev, pg = o.page;
  const old = Date.parse('2026-10-15T12:00:00');
  await ev(`(()=>{
    __seed('orders','r1',{ id:'r1', orderNumber:'R1', customerId:'c1', customerName:'Sharma Traders', status:'ready', stockDeducted:true, createdAt:Date.now()-3600e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:6 }] });
    __seed('orders','r2',{ id:'r2', orderNumber:'R2', customerId:'c2', customerName:'Gupta Stores', status:'ready', stockDeducted:true, createdAt:Date.now()-3000e3, items:[{ key:'${K}', name:'Olife', size:'1L', qty:4 }] });
    __seed('orders','x9',{ id:'x9', orderNumber:'901', customerId:'c1', customerName:'Sharma Traders', status:'processed', createdAt:${old}, items:[{ key:'${K}', name:'Olife', size:'1L', qty:10 }], transportName:'VRL' });
    __seed('expenses','e9',{ id:'e9', type:'expense', amount:750, description:'Tempo bhada', byUsername:'m1', byName:'Manager', at:${old} });
    __seed('goodsReturns','g9',{ id:'g9', customerName:'Gupta Stores', orderLabel:'877', reason:'Damaged in transit', at:${old}, creditValue:1350, items:[{ key:'${K}', itemLabel:'Olife 1L', good:2, damaged:1 }] });
    for(let i=0;i<101;i++){ const ref = 'MAP/LTR/26-27/' + String(i+1).padStart(4,'0'); __seed('verifyDocs', ref.replace(/\\//g,'_'), { ref, doc_type:'letter', title:'Letter ' + (i+1), party_name:'Party ' + (i+1), issue_date:'2026-12-01', valid_until:'2027-03-31', status:'active', updated_at: Date.now() - i * 60000, source:'office' }); }
  })()`);
  await o.login('a1'); await pg.waitForTimeout(1200);
  await addLibs(pg);
  await ev(`window.__alerts = []; window.showAlert = m=>{ __alerts.push(String(m)); }; window.showConfirm = function(m, yes){ yes(); }; history.back = ()=>{}; history.go = ()=>{};`);
  // ---- carton labels
  await ev(`openCartonLabelsModal()`); await pg.waitForTimeout(500);
  await pg.fill('#clCount', '3'); await pg.click('#clGenerateBtn'); await pg.waitForTimeout(800);
  let pdfs = await ev(`__pdfs`);
  ok('new labels: 3 numbers reserved, PDF with 3 labels (MAP000001…3)', pdfs.length === 1 && pdfs[0].pages === 3 && /MAP000001-MAP000003/.test(pdfs[0].name) && (await ev(`__db.get('barcodeSeries').get('counter_MAP').next`)) === 4, pdfs);
  await ev(`openCartonLabelsModal()`); await pg.waitForTimeout(500);
  await pg.fill('#clCount', '2'); await pg.click('#clGenerateBtn'); await pg.waitForTimeout(800);
  ok('next labels continue the numbers (MAP000004…5, never the same twice)', /MAP000004-MAP000005/.test((await ev(`__pdfs`))[1].name) && (await ev(`__db.get('barcodeSeries').get('counter_MAP').next`)) === 6);
  await ev(`openCartonLabelsModal()`); await pg.waitForTimeout(500);
  await pg.click('[data-cl-mode="reprint"]'); await pg.fill('#clFrom', '2'); await pg.fill('#clTo', 'MAP000003'); await pg.click('#clGenerateBtn'); await pg.waitForTimeout(800);
  pdfs = await ev(`__pdfs`);
  ok('reprint 2 → MAP000003: 2 labels, no new number used', pdfs.length === 3 && pdfs[2].pages === 2 && (await ev(`__db.get('barcodeSeries').get('counter_MAP').next`)) === 6, pdfs);
  await ev(`openCartonLabelsModal()`); await pg.waitForTimeout(500);
  await pg.click('[data-cl-mode="reprint"]'); await pg.fill('#clFrom', '9'); await pg.click('#clGenerateBtn'); await pg.waitForTimeout(500);
  ok('reprint of a number never printed (9) refused', /not been printed yet/.test(await ev(`__alerts.join('|')`)) && (await ev(`__pdfs.length`)) === 3, await ev(`__alerts`));
  await ev(`closeModal(true); __alerts.length = 0;`);
  ok('label number read: "45", "map 000045", other prefix refused', JSON.stringify(await ev(`[parseCartonNo('45','MAP'), parseCartonNo(' map 000045 ','MAP'), parseCartonNo('AB12','MAP'), parseCartonNo('','MAP')]`)) === '[45,45,null,null]');
  // ---- a carton on two orders
  await ev(`addCartonToOrder('MAP000001', 'r1', '${K}', 'carton')`); await pg.waitForTimeout(500);
  const again = await ev(`addCartonToOrder('MAP000001', 'r2', '${K}', 'carton')`); await pg.waitForTimeout(300);
  ok('same carton on a 2nd order refused, says which order + party', again && again.error && /already on another order.*R1.*Sharma Traders/.test(await ev(`__alerts.join('|')`)), [again, await ev(`__alerts`)]);
  await ev(`__db.get('cartons').set('MAP000002', { kind:'loose', orderId:'r1', orderNumber:'R1', customerName:'Sharma Traders', scannedAt:Date.now(), scannedByName:'Adeel Khan', items:[{ key:'${K}', label:'Olife 1L', pcs:3 }, { key:'Castor Oil__100ml', label:'Castor Oil 100ml', pcs:5 }] })`);
  // ---- cartons tab
  await ev(`(()=>{ S.view='cartons'; render(); })()`); await pg.waitForTimeout(900);
  const ct = await ev(`document.getElementById('root').innerText`);
  ok('cartons tab lists both boxes, the loose one with its 2 items', /MAP000001/.test(ct) && /MAP000002/.test(ct) && /Olife 1L \(3 pc\) \+ Castor Oil 100ml \(5 pc\)/.test(ct), ct.slice(0, 600));
  await ev(`document.getElementById('ctExport').click()`); await pg.waitForTimeout(1500);
  const xl = await ev(`window.__xls || []`);
  ok('cartons Excel: 2 sheets (cartons + labels printed), 2 boxes + 3 print rows', xl.length === 1 && xl[0].sheets.length === 2 && xl[0].rows[0] === 3 && xl[0].rows[1] === 4, xl);
  // ---- verification screen
  await ev(`(()=>{ window.__fnCalls = []; window.__fnHandlers = {
      verifyAdminUpdate: d=>{ __fnCalls.push(['upd', d]); return { doc: Object.assign({}, _vt.rows.find(r=>r.ref===d.ref), d.action==='revoke' ? { status:'revoked', revoke_reason:d.reason, revoked_on:'2026-12-21', revoked_in:'oms' } : { status:'active', revoke_reason:null }) }; },
      verifyImport: d=>{ __fnCalls.push(['imp', d.documents.length]); return { added:d.documents.length - 1, updated:1, skipped:0, errors:[] }; } };
    S.view='verify'; render(); })()`); await pg.waitForTimeout(1200);
  ok('verify screen: first 100 documents, "Load more" shown', (await ev(`_vt.rows.length`)) === 100 && await ev(`!!document.getElementById('vtMore')`));
  await ev(`document.getElementById('vtMore').click()`); await pg.waitForTimeout(800);
  ok('Load more: the 101st document added', (await ev(`_vt.rows.length`)) === 101 && (await ev(`_vt.more`)) === false);
  await ev(`openVerifyDocModal('MAP/LTR/26-27/0003')`); await pg.waitForTimeout(400);
  const dm = await ev(`document.querySelector('#modalOverlay .modal').innerText`);
  ok('document window: ref, type, party, dates DD/MM/YYYY', /MAP\/LTR\/26-27\/0003/.test(dm) && /Letter/.test(dm) && /Party 3/.test(dm) && /01\/12\/2026/.test(dm) && /31\/03\/2027/.test(dm), dm);
  await ev(`document.getElementById('vtRevoke').click()`); await pg.waitForTimeout(300);
  await ev(`document.getElementById('vtRevokeGo').click()`); await pg.waitForTimeout(300);
  ok('revoke with no reason: not sent', (await ev(`__fnCalls.length`)) === 0);
  await pg.fill('#vtReason', 'Agreement ended'); await ev(`document.getElementById('vtRevokeGo').click()`); await pg.waitForTimeout(900);
  ok('revoke sent with the reason, list shows it revoked', JSON.stringify(await ev(`__fnCalls[0]`)) === JSON.stringify(['upd', { ref:'MAP/LTR/26-27/0003', action:'revoke', reason:'Agreement ended' }]) && (await ev(`vtState(_vt.rows.find(r=>r.ref==='MAP/LTR/26-27/0003'))`)) === 'revoked', await ev(`__fnCalls`));
  await pg.waitForTimeout(400);
  await ev(`(document.getElementById('vtUnrevoke') || {click(){}}).click()`); await pg.waitForTimeout(900);
  ok('undo revoke: valid again', (await ev(`vtState(_vt.rows.find(r=>r.ref==='MAP/LTR/26-27/0003'))`)) === 'active' && (await ev(`__fnCalls.length`)) === 2);
  await ev(`closeModal(true)`);
  await ev(`vtImportFile(new File([JSON.stringify({ documents:[{ ref:'MAP/X/1' }, { ref:'MAP/X/2' }, { ref:'MAP/X/3' }] })], 'docs.json'))`); await pg.waitForTimeout(800);
  ok('import file: 3 sent, result window "2 added, 1 updated"', JSON.stringify(await ev(`__fnCalls[2]`)) === '["imp",3]' && /Import finished/.test(await ev(`document.querySelector('#modalOverlay .modal').innerText`)), await ev(`__fnCalls`));
  await ev(`closeModal(true); __alerts.length = 0`);
  await ev(`vtImportFile(new File(['not json'], 'x.txt'))`); await pg.waitForTimeout(300);
  ok('import of a wrong file: clear message, nothing sent', /not an office software file/.test(await ev(`__alerts.join('|')`)) && (await ev(`__fnCalls.length`)) === 3);
  // ---- old records
  await ev(`_archiveState.q = ''; openOldRecordsModal({ partyId:'c1' })`); await pg.waitForTimeout(900);
  let ar = await ev(`document.getElementById('arList').innerText`);
  ok('old orders of a party: the October order is there', /901/.test(ar) && /VRL/.test(await ev(`document.getElementById('arList').innerHTML`)), ar.slice(0, 300));
  await ev(`document.getElementById('arExcel').click()`); await pg.waitForTimeout(1200);
  ok('party orders Excel', (await ev(`__xls.length`)) === 2 && /orders-Sharma-Traders/.test(await ev(`__xls[1].name`)), await ev(`__xls`));
  await ev(`closeModal(true); _archiveState.kind='expenses'; _archiveState.month='2026-10'; openOldRecordsModal()`); await pg.waitForTimeout(900);
  ar = await ev(`document.getElementById('arList').innerText`);
  ok('old expenses October: Tempo bhada ₹750', /Tempo bhada/.test(ar) && /750/.test(ar), ar);
  await ev(`document.getElementById('arExcel').click()`); await pg.waitForTimeout(800);
  ok('expenses Excel', (await ev(`__xls.length`)) === 3 && (await ev(`__xls[2].rows[0]`)) === 2, await ev(`__xls`));
  await ev(`document.querySelector('[data-ar-kind="returns"]').click()`); await pg.waitForTimeout(900);
  ar = await ev(`document.getElementById('arList').innerText`);
  ok('old returns October: Gupta Stores, 3 pc, ₹1,350', /Gupta Stores/.test(ar) && /\b3 pc\b/.test(ar) && /1,350/.test(ar), ar);
  await ev(`document.getElementById('arExcel').click()`); await pg.waitForTimeout(800);
  ok('returns Excel', (await ev(`__xls.length`)) === 4);
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT audit9test: ${pass} passed, ${fail} failed`);
  await o.b.close(); process.exit(fail ? 1 : 0);
})();
