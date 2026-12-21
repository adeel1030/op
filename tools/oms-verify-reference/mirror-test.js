// ROUND 180 -- officeMirror + the change register + mirrorNewKey, against the Firestore emulator.
// Run from t/ (see README): ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node mirror.js"
const path = require('path'), crypto = require('crypto');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
const sha256 = s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const core = {
  COL:{ meta:'verifyMeta', server:'verifyServer', rate:'verifyRate' }, sha256,
  safeEq:(a,b)=>{ const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||'')); return x.length===y.length && crypto.timingSafeEqual(x,y); },
  newSyncKey:()=>'mapv_' + crypto.randomBytes(20).toString('hex').toUpperCase(),
  overLimit: async (db, key, limit)=>{ const minute=Math.floor(Date.now()/60000); const ref=db.collection('verifyRate').doc(sha256(key).slice(0,24)+'_'+minute);
    return db.runTransaction(async tx=>{ const s=await tx.get(ref); const n=(s.exists?s.data().n:0)+1; tx.set(ref,{n,minute},{merge:true}); return n>limit; }); }
};
let adminOk = true;
const requireAdmin = async req=>{ if(!adminOk) throw new Error('Only admin can do this.'); return 'a1'; };
const mir = require('../functions/mirror.js')(db, core, requireAdmin);
const T = mir._test;
let pass=0, fail=0; const ok=(c,m,i)=>{ if(c){pass++;console.log('ok  ',m);} else {fail++;console.log('FAIL',m, i === undefined ? '' : JSON.stringify(i).slice(0,500));} };
function call(body, key, ip){
  return new Promise(resolve=>{
    const req = { method:'POST', headers:{ authorization: key === null ? '' : 'Bearer ' + key, 'x-forwarded-for': ip || '1.2.3.4' }, body, ip:ip || '1.2.3.4' };
    const res = { _s:200, set(){ return res; }, status(s){ res._s=s; return res; }, json(j){ resolve({ status:res._s, body:j }); } };
    T.handle(req, res);
  });
}
const snap = d=>d ? { exists:true, data:()=>JSON.parse(JSON.stringify(d)) } : { exists:false, data:()=>undefined };
const ev = (id, before, after)=>({ params:{ id }, data:{ before:snap(before), after:snap(after) } });
const logOf = async (col, id)=>{ const s = await db.collection('mirrorLog').doc(col + '_' + id).get(); return s.exists ? s.data() : null; };

(async ()=>{
  const TS = Date.UTC(2026,11,21,6,0);
  await db.doc('verifyServer/secret').set({ syncKeyHash: sha256('SYNC123') });
  // the read key
  const k = await T.newKey({ data:{} });
  ok(/^mapr_/.test(k.key) && k.at > 0, 'mirrorNewKey makes a read key (mapr_ prefix), shown once');
  { const s = (await db.doc('verifyServer/secret').get()).data(); ok(s.mirrorKeyHash === sha256(k.key) && s.syncKeyHash === sha256('SYNC123'), 'only the hash is kept; the sync key is untouched'); }
  { const st = (await db.doc('verifyMeta/status').get()).data(); ok(st.mirrorKeySet === true && st.mirrorKeyBy === 'a1', 'status: read key set'); }
  adminOk = false; let thrown = false; try{ await T.newKey({ data:{} }); }catch(e){ thrown = true; } adminOk = true;
  ok(thrown, 'mirrorNewKey: admin only');
  const KEY = k.key;
  // data
  const order = { orderNumber:'12212026-001', status:'packed', createdAt:TS, acceptedAt:TS+1000, packedAt:TS+5000, dispatchOn:'2026-12-22', stockDeducted:true,
    customerId:'c1', customerName:'Sharma Traders', customerCity:'Agra', transportName:'VRL', createdBy:'Adeel', booked:true, etaDay:'2026-12-22',
    items:[ { key:'Olife__1L', name:'Olife', size:'1L', qty:24, mrp:450 }, { key:'Castor Oil__100ml', name:'Castor Oil', size:'100ml', qty:72, cancelled:true }, { key:'X__1L', name:'X', size:'1L', qty:0 } ],
    billWant:false, billPay:{ party:{ name:'Sharma Traders', gstin:'09abcde1234f1z5', city:'Agra', address:'Main rd', phone:'98765', transport:'VRL' },
      items:[ { sku:'Olife__1L', name:'Olife', size:'1L', category:'Olife', qty:24, caseSize:12, mrp:450, batch:'045 / Dec 2026' } ], note:'Fragile' },
    billDone:{ challan:{ no:'45', at:TS+7000, total:9720 } }, salary:999, phoneOfStaff:'x' };
  await db.doc('orders/o1').set(order);
  await db.doc('orders/o2').set({ orderNumber:'12212026-002', status:'processed', createdAt:TS, processedAt:TS+9000, customerName:'Gupta Stores', customerCity:'Kanpur', items:[{ key:'Olife__500ml', name:'Olife', size:'500ml', qty:12 }] });
  await db.doc('customers/c1').set({ id:'c1', name:'Sharma Traders', city:'Agra', address:'Main rd', gstin:'09abcde1234f1z5', phone:'98765', transport:'VRL', discountPercent:10, password:'nope', notes:'private' });
  await db.doc('catalogItems/Olife__1L').set({ key:'Olife__1L', name:'Olife', size:'1L', cat:'Olife', rawCat:'Olive Oil', mrp:450, caseSize:12 });
  await db.doc('catalogItems/Olife__500ml').set({ key:'Olife__500ml', name:'Olife', size:'500ml', cat:'Olife', rawCat:'Olive Oil', mrp:240 });
  await db.doc('stock/current').set({ readyStock:{ 'Olife__1L':120, 'Olife__500ml':-4 }, filledStock:{ 'Olife__1L':36.4 }, rawMaterial:{ 'Olive Oil':1e6 }, lowStock:{ ready:{} } });
  await db.doc('users/a1').set({ role:'admin', salary:5 });
  // keys
  let r = await call({ action:'ping' }, KEY); ok(r.status === 200 && r.body.ok && r.body.at > 0, 'ping with the read key');
  r = await call({ action:'ping' }, 'SYNC123', '5.5.5.5'); ok(r.status === 401, 'the sync key does NOT open officeMirror');
  r = await call({ action:'ping' }, null, '5.5.5.5'); ok(r.status === 401, 'no key -> 401');
  for(let i = 0; i < 9; i++) await call({ action:'ping' }, 'WRONG', '6.6.6.6');
  r = await call({ action:'ping' }, 'WRONG', '6.6.6.6'); ok(r.status === 401, '10th wrong key -> still 401');
  r = await call({ action:'ping' }, 'WRONG', '6.6.6.6'); ok(r.status === 429, '11th wrong key in a minute -> 429');
  r = await call({ action:'nope' }, KEY); ok(r.status === 400, 'unknown action -> 400');
  // stock
  r = await call({ action:'stock' }, KEY);
  ok(r.status === 200 && r.body.ready['Olife__1L'] === 120 && r.body.ready['Olife__500ml'] === -4 && r.body.filled['Olife__1L'] === 36, 'stock: Ready + Filled per item key', r.body);
  ok(!r.body.items && !r.body.raw && !('rawMaterial' in r.body) && !('lowStock' in r.body), 'stock: no catalog unless asked, no raw / low stock');
  r = await call({ action:'stock', withItems:true }, KEY);
  ok(Array.isArray(r.body.items) && r.body.items.length === 2 && r.body.items[0].key === 'Olife__1L' && r.body.items[0].category === 'Olife', 'stock withItems: the catalog too');
  // full
  r = await call({ action:'full', what:'orders' }, KEY);
  const o1 = r.body.rows.find(x=>x.id === 'o1'), o2 = r.body.rows.find(x=>x.id === 'o2');
  ok(r.status === 200 && r.body.rows.length === 2 && r.body.next === null, 'full orders: 2 rows, no next page');
  ok(o1.orderNo === '12212026-001' && o1.status === 'packed' && o1.createdAt === TS && o1.acceptedAt === TS+1000 && o1.packedAt === TS+5000 && o1.dispatchOn === '2026-12-22' && o1.stockDeducted === true, 'ORDER head fields (real OMS names)', o1);
  ok(o1.party.name === 'Sharma Traders' && o1.party.city === 'Agra' && o1.party.gstin === '09ABCDE1234F1Z5' && o1.party.phone === '98765' && o1.party.transport === 'VRL', 'ORDER party (bill data first)', o1.party);
  ok(o1.items.length === 1 && o1.items[0].key === 'Olife__1L' && o1.items[0].sku === 'Olife__1L' && o1.items[0].qty === 24 && o1.items[0].caseSize === 12 && o1.items[0].batch === '045 / Dec 2026' && o1.items[0].category === 'Olife', 'ORDER items: cancelled / 0 dropped; batch + case size from the bill data', o1.items);
  ok(o1.note === 'Fragile' && o1.createdBy === 'Adeel' && o1.booked === true && o1.billDone.challan.no === '45' && o1.billDone.challan.total === 9720 && !o1.billDone.gst, 'ORDER note / createdBy / booked / billDone');
  ok(!('salary' in o1) && !('phoneOfStaff' in o1) && !('etaDay' in o1) && !('billPay' in o1), 'ORDER: allow-list only');
  ok(o2.dispatchedAt === TS+9000 && o2.party.name === 'Gupta Stores' && o2.party.city === 'Kanpur' && !o2.party.gstin, 'ORDER without bill data: dispatchedAt from processedAt, party from the order');
  r = await call({ action:'full', what:'customers' }, KEY);
  ok(r.body.rows.length === 1 && r.body.rows[0].discountPct === 10 && r.body.rows[0].gstin === '09ABCDE1234F1Z5' && !('password' in r.body.rows[0]) && !('notes' in r.body.rows[0]), 'full customers: discountPercent -> discountPct, nothing private', r.body.rows[0]);
  r = await call({ action:'full', what:'items', limit:1 }, KEY);
  ok(r.body.rows.length === 1 && r.body.next === 'Olife__1L', 'full items: paging (limit 1 -> next)');
  r = await call({ action:'full', what:'items', limit:1, after:r.body.next }, KEY);
  ok(r.body.rows.length === 1 && r.body.rows[0].key === 'Olife__500ml' && r.body.rows[0].hasFilled === true && r.body.rows[0].active === true, 'full items: page 2');
  r = await call({ action:'full', what:'users' }, KEY); ok(r.status === 400, 'full users -> 400 (never sent)');
  // change register
  const t0 = Date.now() - 1;
  ok(await T.onWrite('orders', ev('o1', order, Object.assign({}, order, { etaDay:'2026-12-23', billWant:true }))) === null && !(await logOf('orders', 'o1')), 'register: an ETA / bill-field change is NOT logged (0 writes)');
  ok(await T.onWrite('orders', ev('o1', order, Object.assign({}, order, { status:'processed', dispatchedAt:TS+20000 }))) === true, 'register: a status change is logged');
  { const l = await logOf('orders', 'o1'); ok(l && l.col === 'orders' && l.id === 'o1' && l.del === false && l.at >= t0, 'register: mirrorLog/orders_o1', l); }
  await T.onWrite('customers', ev('c1', { name:'Sharma Traders' }, { name:'Sharma Traders', phone:'1' }));
  await db.doc('customers/c9').set({ name:'Temp' }); await T.onWrite('customers', ev('c9', null, { name:'Temp' }));
  await db.doc('customers/c9').delete(); await T.onWrite('customers', ev('c9', { name:'Temp' }, null));
  ok(await T.onWrite('catalogItems', ev('Olife__1L', { key:'Olife__1L', mrp:450 }, { key:'Olife__1L', mrp:460 })) === true, 'register: a product price change is logged');
  { const l = await logOf('customers', 'c9'); ok(l && l.del === true, 'register: a deleted customer -> del true'); }
  // changes
  r = await call({ action:'changes', since:t0 }, KEY);
  ok(r.status === 200 && r.body.orders.length === 1 && r.body.orders[0].id === 'o1' && r.body.customers.length === 1 && r.body.customers[0].id === 'c1' && r.body.items.length === 1, 'changes: the changed order, customer and product', { o:r.body.orders.length, c:r.body.customers.length, i:r.body.items.length });
  ok(r.body.deleted.customers.join() === 'c9' && r.body.more === false && r.body.until > t0, 'changes: deleted customer id, until moves on');
  const u1 = r.body.until;
  r = await call({ action:'changes', since:u1 }, KEY); ok(r.body.orders.length + r.body.customers.length + r.body.items.length === 0 && r.body.until === u1, 'changes since until: nothing new');
  r = await call({ action:'changes', since:t0, limit:2 }, KEY); ok(r.body.more === true, 'changes: a full page says more');
  { const st = (await db.doc('verifyMeta/status').get()).data(); ok(st.mirror && st.mirror.action === 'changes' && st.mirror.at > 0, 'status: last copy (verifyMeta/status.mirror)'); }
  // nothing private anywhere
  { const all = JSON.stringify([ (await call({ action:'full', what:'orders' }, KEY)).body, (await call({ action:'full', what:'customers' }, KEY)).body, (await call({ action:'stock', withItems:true }, KEY)).body ]);
    ok(!/salary|password|private|phoneOfStaff|rawMaterial/.test(all), 'no salary / password / private notes / raw material in any reply'); }
  // rate limit per key
  let last; for(let i = 0; i < 25; i++) last = await call({ action:'ping' }, KEY);
  ok(last.status === 429, 'more than 20 requests a minute -> 429');
  // turn off
  const off = await T.newKey({ data:{ off:true } });
  ok(off.off === true, 'turn off');
  r = await call({ action:'ping' }, KEY, '7.7.7.7'); ok(r.status === 401, 'after turn off the old read key -> 401');
  { const st = (await db.doc('verifyMeta/status').get()).data(); ok(st.mirrorKeySet === false, 'status: read key off'); }
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
