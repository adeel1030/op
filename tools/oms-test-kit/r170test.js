// Round 170: order booking in one click (no billing checklist) + TV checks for a new version every 2 min
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const SEED = `(()=>{
  const n = Date.now(), today = localDateKey(n);
  const it = k=>{ const x = findItem(k); return { key:k, name:x.name, size:x.size, qty:12 }; };
  const cat = CATALOG_FLAT.map(x=>x.key);
  const K = ['Olife__1L','Castor Oil__100ml'].concat(cat.filter(k=>k!=='Olife__1L' && k!=='Castor Oil__100ml').slice(0, 3));
  const O = (id, n2)=>({ id, orderNumber:id.toUpperCase(), customerId:'c1', customerName:'Sharma Traders', status:'processed', stockDeducted:true, createdAt:n - 3600e3, items:K.slice(0, n2).filter(k=>findItem(k)).map(it) });
  S.orders = [O('b1', 5), O('b2', 4), O('b3', 1)];
  const ord = new Map(); S.orders.forEach(o=>ord.set(o.id, JSON.parse(JSON.stringify(o)))); __db.set('orders', ord);
  S.dailyWorkDate = today;
  return S.orders.map(o=>o.items.length);
})()`;
(async()=>{
  const o = await openOms(process.argv[2], { dpr: SHOT ? 2 : 1 }); const ev = o.ev;
  await o.login('a1'); await o.page.waitForTimeout(400);
  const lens = await ev(SEED); await o.page.waitForTimeout(300);
  ok('seed: two orders with 3+ items (they used to need the billing checklist)', lens[0] >= 3 && lens[1] >= 3, lens);
  ok('build is preview195 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 195 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview195 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview195'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(`(()=>{ S.view='dailywork'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(500);
  const btn = await ev(`!!document.querySelector('[data-book="orders|b1"]')`);
  ok('Daily Work: order b1 has a Book button', btn);
  await ev(`document.querySelector('[data-book="orders|b1"]').click()`); await o.page.waitForTimeout(400);
  ok('one click books a 5-item order (no checklist window)', await ev(`!document.querySelector('.modal-overlay.show, #modalOverlay.show') && S.orders.find(x=>x.id==='b1').booked === true && __db.get('orders').get('b1').booked === true`), await ev(`[S.orders.find(x=>x.id==='b1').booked, !!document.querySelector('#modalOverlay.show')]`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '_dw.png' });
  await ev(`(()=>{ lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  await ev(`document.querySelector('[data-book="orders|b1"]').click()`); await o.page.waitForTimeout(300);
  ok('Undo still works', await ev(`S.orders.find(x=>x.id==='b1').booked === false`));
  await ev(`(()=>{ lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(300);
  ok('Book all remaining button is there', await ev(`!!document.getElementById('dwBookAllBtn')`));
  await ev(`document.getElementById('dwBookAllBtn').click()`); await o.page.waitForTimeout(500);
  ok('Book all remaining books every order (3+ items too), none held back', await ev(`['b1','b2','b3'].every(id=>S.orders.find(x=>x.id===id).booked === true && __db.get('orders').get(id).booked === true)`));
  ok('no "needs its billing checklist" toast', await ev(`!/billing checklist/.test(document.body.innerText)`));
  ok('packing checklist untouched (3+ items still need it for Ready to dispatch)', await ev(`typeof orderNeedsChecklist === 'function' && orderNeedsChecklist(S.orders.find(x=>x.id==='b2')) && !!CHECKLIST_MODES.pack`));
  // ---- update checks: TV every 2 min, others every 10
  ok('TV check every 2 min, phones still 10 min', await ev(`UPDATE_CHECK_TV_MS === 120000 && UPDATE_CHECK_EVERY_MS === 600000`));
  const src = await ev(`startUpdateChecks.toString()`);
  ok('the 2-min tick checks a TV each time, others only after 10 min', /tvModeActive\(\)/.test(src) && /UPDATE_CHECK_TV_MS/.test(src) && /UPDATE_CHECK_EVERY_MS - 5000/.test(src));
  const errs = o.errs.filter(e=>!/not-found/.test(e));
  ok('no page errors', errs.length === 0, errs);
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail ? 1 : 0);
})();
