// Round 186: (1) Catalog item "Don't show on the order website" (catalogItems.webHide) -- saved by the admin, tag in the list,
// still everywhere in OMS. (2) TV update window counts down 10 -> 0, then reloads. node r186test.js FILE [SHOTPREFIX]
const { openOms } = require('./harness.js'); const fs = require('fs');
const SHOT = process.argv[3];
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(500);
  ok('build is preview211 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 211 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview211 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview211'); if(!e) return false; return e.items.length === 2 && e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  const key = await ev(`CATALOG_FLAT[0].key`);
  const docOf = k=>ev(`JSON.parse(JSON.stringify(__db.get('catalogItems').get(${JSON.stringify(k)}) || null))`);
  // edit an item: tick
  await ev(`openCatalogItemModal(findItem(${JSON.stringify(key)}))`); await pg.waitForTimeout(300);
  ok('edit window has the tick, off by default', await ev(`!!document.getElementById('ciWebHide') && !document.getElementById('ciWebHide').checked`));
  if(SHOT){ await ev(`document.getElementById('ciWebHide').checked = true`); await ev(`document.getElementById('ciWebHide').scrollIntoView({block:'center'})`); await pg.waitForTimeout(200); await pg.screenshot({ path: SHOT + '_edit.png' }); }
  await ev(`(()=>{ document.getElementById('ciWebHide').checked = true; document.querySelector('#addItemForm button[type=submit]').click(); })()`); await pg.waitForTimeout(500);
  let d = await docOf(key);
  ok('ticked: saved as webHide true on the catalog item', d && d.webHide === true, d);
  ok('the item stays in OMS (catalog, stock lists, order item search)', await ev(`!!findItem(${JSON.stringify(key)}) && findItem(${JSON.stringify(key)}).webHide === true && CATALOG_FLAT.some(x=>x.key === ${JSON.stringify(key)})`));
  await ev(`openManageCatalogModal()`); await pg.waitForTimeout(300);
  const tagN = await ev(`document.querySelectorAll('#modalOverlay .ci-hide-tag').length`);
  ok('catalog list: one "Not on the order website" tag', tagN === 1 && /Not on the order website/.test(await ev(`document.querySelector('.ci-hide-tag').innerText`)), tagN);
  if(SHOT){ await pg.screenshot({ path: SHOT + '_list.png' }); }
  await ev(`closeModal()`);
  // reopen: ticked; untick
  await ev(`openCatalogItemModal(findItem(${JSON.stringify(key)}))`); await pg.waitForTimeout(300);
  ok('edit window shows it ticked', await ev(`document.getElementById('ciWebHide').checked`));
  await ev(`(()=>{ document.getElementById('ciWebHide').checked = false; document.querySelector('#addItemForm button[type=submit]').click(); })()`); await pg.waitForTimeout(500);
  d = await docOf(key);
  ok('unticked: webHide removed', d && !('webHide' in d), d);
  // new item with the tick
  await ev(`openCatalogItemModal(null)`); await pg.waitForTimeout(300);
  await ev(`(()=>{ const v = (id, x)=>{ document.getElementById(id).value = x; }; v('ciName','Olife Bulk'); v('ciSize','15L'); v('ciMrp','3000'); v('ciCat','Olife'); v('ciRawCat','Olive Oil'); v('ciCase','1'); document.getElementById('ciWebHide').checked = true; document.querySelector('#addItemForm button[type=submit]').click(); })()`); await pg.waitForTimeout(500);
  const nk = await ev(`(CATALOG_FLAT.find(x=>x.name==='Olife Bulk') || {}).key`);
  d = nk ? await docOf(nk) : null;
  ok('new item with the tick: saved with webHide true', d && d.webHide === true && d.name === 'Olife Bulk', d);
  ok('other items untouched (no webHide)', await ev(`[...__db.get('catalogItems').values()].filter(x=>x.webHide).length === 1`));
  ok('Hindi / Urdu for the tick and tag', await ev(`["Don't show on the order website", 'Not on the order website', 'Only for OMS and billing — customers will not see it on order.maproductsindia.com.', 'TV screen: updating by itself in {n} seconds.'].every(k=>{ S.language='hi'; const h = t(k); S.language='ur'; const u = t(k); S.language='en'; return h !== k && u !== k && (k.indexOf('{n}') < 0 || (h.indexOf('{n}') >= 0 && u.indexOf('{n}') >= 0)); })`));
  // phone: update window has no countdown
  await ev(`(()=>{ window.__reloads = 0; reloadToLatest = function(){ __reloads++; }; showUpdateBar('x'); })()`); await pg.waitForTimeout(1500);
  ok('phone: no countdown, no reload by itself', (await ev(`!document.getElementById('updCount') && __reloads === 0`)));
  await ev(`(()=>{ const g = document.getElementById('updateBar'); if(g) g.remove(); document.documentElement.classList.remove('update-gated'); })()`);
  ok('no page errors (phone part)', o.errs.length === 0, o.errs);
  await o.b.close();
  // TV
  const v = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1, viewport:{ width:1366, height:768 } }); const tev = v.ev, tp = v.page;
  await tev(eval(SCEN)); await tev(`__seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' })`);
  await v.login('tv1'); await tp.waitForTimeout(2000);
  ok('TV is on', await tev(`tvModeActive()`));
  await tev(`(()=>{ window.__reloads = 0; reloadToLatest = function(){ __reloads++; }; showUpdateBar('x'); })()`); await tp.waitForTimeout(200);
  const seen = [];
  for(let i = 0; i < 12; i++){ seen.push(await tev(`(()=>{ const c = document.getElementById('updCount'); return c ? Number(c.innerText) : null; })()`)); await tp.waitForTimeout(1000); }
  const note = await tev(`document.getElementById('updGateNote').innerText`);
  ok('TV: countdown starts at 10', seen[0] === 10, seen);
  ok('TV: the seconds go down one by one to 0', seen.filter(x=>x != null).every((x, i, a)=>i === 0 || x <= a[i - 1]) && seen.includes(5) && seen.includes(0), seen);
  ok('TV: reloads once, after 10 s', (await tev(`__reloads`)) === 1, await tev(`__reloads`));
  ok('TV: note reads "updating by itself in N seconds"', /updating by itself in\s*0\s*seconds/.test(note), note);
  if(SHOT){ await tev(`(()=>{ const g = document.getElementById('updateBar'); if(g) g.remove(); document.documentElement.classList.remove('update-gated'); window.__r2 = 0; reloadToLatest = function(){}; showUpdateBar('y'); })()`); await tp.waitForTimeout(3200); await tp.screenshot({ path: SHOT + '_tv.png' }); }
  ok('no page errors (TV part)', v.errs.length === 0, v.errs);
  console.log(`RESULT ${pass}/${pass+fail}`); await v.b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
