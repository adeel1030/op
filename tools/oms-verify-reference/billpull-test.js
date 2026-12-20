const path = require('path'), crypto = require('crypto');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
// the same helpers core.js has (copied)
const sha256 = s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const core = {
  COL:{ meta:'verifyMeta', server:'verifyServer', rate:'verifyRate' }, sha256,
  safeEq:(a,b)=>{ const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||'')); return x.length===y.length && crypto.timingSafeEqual(x,y); },
  todayIST:now=>new Date((now||Date.now())+330*60000).toISOString().slice(0,10),
  overLimit: async (db, key, limit)=>{ const minute=Math.floor(Date.now()/60000); const ref=db.collection('verifyRate').doc(sha256(key).slice(0,24)+'_'+minute);
    return db.runTransaction(async tx=>{ const s=await tx.get(ref); const n=(s.exists?s.data().n:0)+1; tx.set(ref,{n,minute},{merge:true}); return n>limit; }); }
};
const { billPull } = require('../functions/bill.js')(db, core);
let pass=0, fail=0; const ok=(c,m)=>{ if(c){pass++;console.log('ok  ',m);} else {fail++;console.log('FAIL',m);} };
function call(body, key){
  return new Promise(resolve=>{
    const req = { method:'POST', headers:{ authorization: key === null ? '' : 'Bearer ' + (key || 'KEY123') }, body, ip:'1.2.3.4', get:h=>req.headers[h.toLowerCase()], header:h=>req.headers[h.toLowerCase()] };
    const res = { _s:200, set(){ return res; }, setHeader(){}, getHeader(){}, status(s){ res._s=s; return res; }, json(j){ resolve({ status:res._s, body:j }); }, send(x){ resolve({ status:res._s, body:x }); }, end(){ resolve({ status:res._s }); } };
    billPull(req, res);
  });
}
(async ()=>{
  await db.doc('verifyServer/secret').set({ syncKeyHash: sha256('KEY123') });
  const T = Date.UTC(2026,11,18,4,0); // 18/12/2026 09:30 IST
  const pay = (n)=>({ party:{ name:'Sharma Traders', gstin:'09abcde1234f1z5', city:'Agra', address:'Main rd', phone:'99', transport:'VRL', omsDiscountPct:10 },
    items:[{ sku:'Olife__1L', name:'Olife', size:'1L', category:'Olife', qty:125, caseSize:12, mrp:450, batch:'045 / Dec 2026' }, { sku:'X__5L', name:'X', size:'5L', category:'X', qty:0, caseSize:4, mrp:1 }], note:n||'' });
  await db.doc('orders/o1').set({ status:'packed', orderNumber:'12182026-001', createdAt:T, dispatchOn:'2026-12-19', customerName:'Sharma Traders', billWant:true, billSent:{ at:T+2000, by:'p1', byName:'Packer', rev:1, sig:'a' }, billPay:pay('Fragile') });
  await db.doc('orders/o2').set({ status:'processing', orderNumber:'12182026-002', createdAt:T, billWant:true, billSent:{ at:T+1000, by:'a1', byName:'Adeel', rev:3, sig:'b' }, billPay:{ party:{ name:'Y' }, items:[{ sku:'Q__1L', name:'Q', size:'1L', qty:5, caseSize:0, mrp:1 }] } });
  await db.doc('orders/o3').set({ status:'ready', billWant:false });
  let r = await call({ action:'list' }, 'WRONG'); ok(r.status === 401, 'wrong key -> 401');
  r = await call({ action:'list' }, null); ok(r.status === 401, 'no key -> 401');
  r = await call({ action:'list' });
  ok(r.status === 200 && r.body.ok && r.body.orders.length === 2, 'list: 2 waiting orders');
  ok(r.body.orders[0].id === 'o2', 'list: oldest sent first');
  const o1 = r.body.orders[1];
  ok(o1.rev === 1 && o1.orderNo === '12182026-001' && o1.date === '2026-12-18' && o1.dateText === '18/12/2026 (Fri)' && o1.dispatchOn === '2026-12-19', 'ORDER head fields');
  ok(o1.party.gstin === '09ABCDE1234F1Z5' && o1.party.stateCode === '09' && o1.party.omsDiscountPct === 10 && o1.party.transport === 'VRL', 'party + stateCode');
  ok(o1.items.length === 1 && o1.items[0].cases === 10 && o1.items[0].loose === 5 && o1.items[0].mrp === 450, 'items: 0-qty dropped, cases + loose');
  ok(o1.items[0].batch === '045 / Dec 2026', 'items: the OMS batch number goes through (ROUND 173)');
  ok(o1.status === 'packed' && o1.gstReady === true && r.body.orders[0].status === 'processing' && r.body.orders[0].gstReady === false, 'status + gstReady (ROUND 175)');
  ok(o1.note === 'Fragile' && o1.sentBy === 'Packer', 'note + sentBy');
  ok(r.body.orders[0].items[0].cases === 0 && r.body.orders[0].items[0].loose === 5 && r.body.orders[0].party.stateCode === '', 'no case size -> all loose; no GSTIN -> no state');
  const st = (await db.doc('verifyMeta/status').get()).data();
  ok(st.billPull && st.billPull.n === 2, 'status: last pull saved');
  r = await call({ action:'ack', ids:['o1','o2','o3','nope'], revs:{ o2:2 } });
  ok(r.status === 200 && r.body.n === 1 && r.body.skipped.sort().join() === 'nope,o2,o3', 'ack: o1 taken; o2 (old rev), o3, unknown skipped');
  const d1 = (await db.doc('orders/o1').get()).data();
  ok(d1.billWant === false && d1.billTook && d1.billTook.rev === 1, 'ack wrote billWant false + billTook');
  r = await call({ action:'list' }); ok(r.body.orders.length === 1 && r.body.orders[0].id === 'o2', 'list after ack: only o2');
  r = await call({ action:'billed', id:'o1', type:'gst', no:'GST-0' }); ok(r.status === 409 && r.body.code === 'challan-first', 'gst before the challan -> 409 challan-first');
  await db.doc('orders/o1').update({ booked:false, bookWas:{ at:1, items:[] } });
  r = await call({ action:'billed', id:'o1', type:'challan', no:'45' }); ok(r.status === 200, 'billed challan');
  { const d = (await db.doc('orders/o1').get()).data(); ok(d.booked === true && d.bookWas === undefined, 'challan books the order (booked, bookWas gone)'); }
  r = await call({ action:'billed', id:'o1', type:'gst', no:'GST-123' }); ok(r.status === 200, 'billed gst after the challan (Ready to Dispatch)');
  r = await call({ action:'billed', id:'o2', type:'challan', no:'50' }); ok(r.status === 200, 'challan on an order in packing is fine');
  r = await call({ action:'billed', id:'o2', type:'gst', no:'GST-50' }); ok(r.status === 409 && r.body.code === 'not-ready', 'gst before Ready to Dispatch -> 409 not-ready');
  { const d = (await db.doc('orders/o2').get()).data(); ok(!d.billDone.gst && d.booked === true, 'refused gst wrote nothing'); }
  const d2 = (await db.doc('orders/o1').get()).data();
  ok(d2.billDone.gst.no === 'GST-123' && d2.billDone.challan.no === '45', 'billDone keeps both');
  ok(d2.billDone.gst.total === undefined, 'billed without total: no total field (old office software still works)');
  r = await call({ action:'billed', id:'o1', type:'challan', no:'46', total:'12345.678' }); ok(r.status === 200, 'billed challan with total');
  const d3 = (await db.doc('orders/o1').get()).data();
  ok(d3.billDone.challan.no === '46' && d3.billDone.challan.total === 12345.68 && d3.billDone.gst.no === 'GST-123', 'total stored (rounded to paise), GST kept');
  r = await call({ action:'billed', id:'o1', type:'gst', no:'GST-9', total:'abc' }); ok(r.status === 400, 'bad total -> 400');
  r = await call({ action:'billed', id:'o1', type:'gst', no:'GST-9', total:-5 }); ok(r.status === 400, 'negative total -> 400');
  r = await call({ action:'billed', id:'o1', type:'cash', no:'1' }); ok(r.status === 400, 'bad type -> 400');
  r = await call({ action:'billed', id:'zz', type:'gst', no:'1' }); ok(r.status === 404, 'unknown order -> 404');
  r = await call({ action:'bogus' }); ok(r.status === 400, 'unknown action -> 400');
  r = await call({ action:'ack', ids:[] }); ok(r.status === 400, 'empty ack -> 400');
  console.log(`FN RESULT: ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
