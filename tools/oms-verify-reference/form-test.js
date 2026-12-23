// ROUND 186 -- copy to t/form.js with the order repo's reference-functions-form.js as ../functions/form.js (+ a stub ../functions/core.js: module.exports = { COL:{ meta:'verifyMeta' } };). Run from t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node form.js"
// ROUND 186 -- form.js emulator test: OMS-only items (catalogItems.webHide) never reach the order form.
const path = require('path');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
const fns = require('../functions/form.js')(db);
let pass=0, fail=0; const ok=(c,m,i)=>{ if(c){pass++;console.log('ok  ',m);} else {fail++;console.log('FAIL',m, i===undefined?'':JSON.stringify(i));} };
let ipN = 0;
function call(fn, query){
  return new Promise(resolve=>{
    const hd = { 'x-forwarded-for':'9.9.9.' + (ipN++), origin:'https://order.maproductsindia.com' }; const req = { method:'GET', headers:hd, query, body:{}, ip:'1.1.1.1', get:h=>hd[h.toLowerCase()], header:h=>hd[h.toLowerCase()] };
    const res = { _s:200, statusCode:200, set(){ return res; }, setHeader(){}, getHeader(){}, removeHeader(){}, on(){}, once(){}, emit(){}, header(){ return res; }, vary(){}, status(s){ res._s=s; return res; }, json(j){ resolve({ status:res._s, body:j }); }, send(x){ resolve({ status:res._s, body:x }); }, end(){ resolve({ status:res._s }); } };
    fns[fn](req, res);
  });
}
(async ()=>{
  await db.doc('catalogItems/Olife__1L').set({ key:'Olife__1L', name:'Olife', size:'1L', mrp:450, cat:'Olife', rawCat:'Olive Oil', caseSize:12 });
  await db.doc('catalogItems/Olife__5L').set({ key:'Olife__5L', name:'Olife', size:'5L', mrp:2100, cat:'Olife', rawCat:'Olive Oil', caseSize:4, webHide:true });
  await db.doc('catalogItems/Bulk__15kg').set({ key:'Bulk__15kg', name:'Bulk', size:'15kg', mrp:3000, cat:'Bulk', rawCat:'Olive Oil', caseSize:1, webHide:false });
  await db.doc('customers/c1').set({ name:'Daa Traders', city:'Agra', phone:'9876543210' });
  await db.doc('orders/o1').set({ customerId:'c1', status:'processing', createdAt:Date.now(), orderNumber:'101', items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:24 }, { key:'Olife__5L', name:'Olife', size:'5L', qty:8 }] });
  const r = await call('formCatalog', {});
  const keys = (r.body.data.catalogItems || []).map(x=>x.key).sort();
  ok(r.status === 200 && keys.join() === 'Bulk__15kg,Olife__1L', 'formCatalog: the OMS-only item is left out, the rest stay (webHide false = shown)', keys);
  ok((r.body.data.catalogItems || []).every(x=>!('hide' in x) && !('webHide' in x)), 'formCatalog: no hide / webHide field sent');
  ok(JSON.stringify(r.body.data.catalogItems.find(x=>x.key==='Olife__1L')) === JSON.stringify({ key:'Olife__1L', name:'Olife', size:'1L', mrp:450, cat:'Olife', caseSize:12 }), 'formCatalog: item shape unchanged', r.body.data.catalogItems[0]);
  const l = await call('formLastOrder', { customerId:'c1', last4:'3210' });
  ok(l.body.ok && l.body.order && l.body.order.items.map(i=>i.key).join() === 'Olife__1L', 'formLastOrder: the OMS-only item is left out', l.body);
  const bad = await call('formLastOrder', { customerId:'c1', last4:'0000' });
  ok(bad.body.ok === false, 'formLastOrder: wrong last 4 still refused');
  const tr = await call('formTrack', { mode:'byId', orderId:'o1' });
  ok(tr.body.data.order && tr.body.data.order.items.length === 2, 'formTrack: the customer\'s own order still shows every item (owner: yes)', tr.body.data.order && tr.body.data.order.items);
  console.log(`RESULT ${pass}/${pass+fail}`); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
