// Round 183: a refused write to an order already deleted on another device (stale list) leaves the screen with a plain
// note instead of the red "Save failed (orders)" / "(orders (status))"; a refused write to an order still on the server
// keeps the red message; a refused CREATE (never seen on the server) keeps it too. node r183test.js FILE
const { openOms } = require('./harness.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:390, height:844 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(400);
  ok('build is preview208 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 208 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview208 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview208'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  await ev(`(()=>{ const n = Date.now();
    for(const id of ['g1','g2','g3']) __seed('orders', id, { id, orderNumber:'N'+id, customerName:'Daa Traders '+id, customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-864e5, items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:24 }] });
  })()`); await pg.waitForTimeout(800);
  ok('seeded orders are in the list and remembered as seen on the server', await ev(`['g1','g2','g3'].every(id=>S.orders.some(x=>x.id===id) && _ordSrvSeen.has(id))`));
  // a fake rules layer: writes to these ids are refused (like the real rules for a create / a locked order)
  await ev(`(()=>{ window.__deny = new Set(); const col = fsDb.collection.bind(fsDb);
    fsDb.collection = function(c){ const r = col(c); if(c !== 'orders') return r; const doc = r.doc.bind(r);
      r.doc = function(id){ const d = doc(id); const set = d.set.bind(d);
        d.set = function(){ if(__deny.has(String(id))) return Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'), { code:'permission-denied' })); return set.apply(null, arguments); };
        return d; };
      return r; };
    window.__unh = []; window.addEventListener('unhandledrejection', e=>__unh.push(String(e.reason && e.reason.code) + (e.reason && e.reason._omsGone ? ':gone' : ''))); })()`);
  const probs = ()=>ev(`(probLoad() || []).map(p=>p.k + '|' + p.lvl + '|' + p.t + '|' + p.d)`);
  const p0 = (await probs()).length;
  // 1. g1 deleted on the server but still in this device's list (stale listener): auto-advance + edit write
  await ev(`(()=>{ const keep = S.orders.find(x=>x.id==='g1'); __db.get('orders').delete('g1'); if(!S.orders.some(x=>x.id==='g1')) S.orders.push(keep); __deny.add('g1'); __toasts.length = 0; })()`);
  const r0 = await ev(`__dbStats.reads`);
  await ev(`(()=>{ const g = S.orders.find(x=>x.id==='g1'); g.status = 'ready'; fsSaveOrderStatusFields(g).catch(()=>{}); saveOrderStageFields(g, { readyAt: Date.now(), readyBy:'Auto' }); savePartitionForItem('orders', g); })()`);
  await pg.waitForTimeout(900);
  const T1 = await ev(`__toasts.slice()`);
  ok('deleted elsewhere: no red "Save failed" message', !T1.some(x=>/Save failed/.test(x)), T1);
  ok('deleted elsewhere: one plain note with the party name', T1.filter(x=>/deleted on another device/.test(x) && /Daa Traders g1/.test(x)).length === 1, T1);
  ok('deleted elsewhere: the order leaves this screen', await ev(`!S.orders.some(x=>x.id==='g1')`));
  ok('deleted elsewhere: the order is NOT created again on the server', await ev(`!__db.get('orders').has('g1')`));
  ok('deleted elsewhere: 3 refused writes cost one server check (1 read)', (await ev(`__dbStats.reads`)) - r0 === 1, (await ev(`__dbStats.reads`)) - r0);
  let P = (await probs()).slice(p0);
  ok('App problems: one info line, no "Red message" / "App error"', P.length === 1 && /^save\|info\|Order already deleted on another device/.test(P[0]) && /Daa Traders g1/.test(P[0]), P);
  ok('a caller that does not catch gets the rejection marked _omsGone (the App problems catcher skips it)', (await ev(`__unh`)).every(x=>/:gone$/.test(x)), await ev(`__unh`));
  // 2. g2 still on the server, write refused (e.g. a locked order): red message as before
  await ev(`(()=>{ __deny.add('g2'); __toasts.length = 0; const g = S.orders.find(x=>x.id==='g2'); fsSaveOrderStatusFields(g).catch(()=>{}); })()`);
  await pg.waitForTimeout(700);
  const T2 = await ev(`__toasts.slice()`);
  ok('still on the server: red "Save failed … (orders (status))" as before', T2.some(x=>/Save failed — you don't have permission.*\(orders \(status\)\)/.test(x)) && !T2.some(x=>/deleted on another device/.test(x)), T2);
  ok('still on the server: the order stays on the screen', await ev(`S.orders.some(x=>x.id==='g2')`));
  // 3. a refused create (an order never seen on the server): red message, no server check
  await ev(`(()=>{ __deny.add('n9'); __toasts.length = 0; window.__r3 = __dbStats.reads; fsSetItem('orders', { id:'n9', status:'pending', items:[], createdAt:Date.now() }).catch(()=>{}); })()`);
  await pg.waitForTimeout(700);
  const T3 = await ev(`__toasts.slice()`);
  ok('refused create: red "Save failed … (orders)", no extra read', T3.some(x=>/Save failed.*\(orders\)/.test(x)) && (await ev(`__dbStats.reads - __r3`)) === 0, { T3, r: await ev(`__dbStats.reads - __r3`) });
  // 4. other errors are untouched
  await ev(`(()=>{ __toasts.length = 0; fsOrderWriteFailed({ code:'unavailable' }, 'orders', 'g3').catch(()=>{}); })()`); await pg.waitForTimeout(300);
  ok('a non-permission error keeps its usual message', (await ev(`__toasts.slice()`)).some(x=>/Save failed — \[unavailable\]/.test(x)));
  // 5. normal writes still work
  await ev(`(()=>{ const g = S.orders.find(x=>x.id==='g3'); g.status = 'ready'; fsSaveOrderStatusFields(g); })()`); await pg.waitForTimeout(400);
  ok('a normal status write still saves', await ev(`__db.get('orders').get('g3').status === 'ready'`));
  ok('Hindi / Urdu for the note', await ev(`(()=>{ const k = 'This order was deleted on another device — removed from this screen.'; S.language='hi'; const h = t(k); S.language='ur'; const u = t(k); S.language='en'; return h !== k && u !== k; })()`));
  ok('no page errors (besides the 2 marked rejections the test left uncaught)', o.errs.filter(x=>!/Missing or insufficient permissions/.test(x)).length === 0 && o.errs.length <= 2, o.errs);
  console.log(`RESULT ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
