const path = require('path'), fs = require('fs');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
const { initializeTestEnvironment, assertSucceeds, assertFails } = M('@firebase/rules-unit-testing');
let pass = 0, fail = 0;
const ok = (c, m)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
(async ()=>{
  const env = await initializeTestEnvironment({ projectId:'demo-oms', firestore:{ host:'127.0.0.1', port:8085, rules: fs.readFileSync(path.join(__dirname,'test.rules'),'utf8') } });
  await env.withSecurityRulesDisabled(async c=>{
    const db = c.firestore();
    await db.doc('users/a1').set({ role:'admin' });
    await db.doc('users/p1').set({ role:'packaging', perms:{ entry_order_stage:true, entry_packing:true } });
    await db.doc('users/f1').set({ role:'filling', perms:{ entry_filling:true } });
    await db.doc('users/c1').set({ role:'packaging', perms:{ entry_carton_scan:true } });
    await db.doc('orders/o1').set({ status:'ready', items:[{key:'A',qty:1}] });
    await db.doc('orders/o2').set({ status:'processed', items:[{key:'A',qty:1}] });
    await db.doc('orders/o3').set({ status:'processed', booked:false, items:[{key:'A',qty:2}], bookWas:{ at:1, by:'a1', p:'X', items:[{k:'A',q:1,n:'A'}] } });
  });
  const pay = { party:{ name:'X' }, items:[{ sku:'A', qty:1 }], note:'' };
  const bill = { billWant:true, billSent:{ at:1, by:'p1', byName:'P', rev:1, sig:'s' }, billPay:pay };
  const p1 = env.authenticatedContext('p1', { username:'p1' }).firestore();
  const f1 = env.authenticatedContext('f1', { username:'f1' }).firestore();
  const a1 = env.authenticatedContext('a1', { username:'a1' }).firestore();
  ok(await assertSucceeds(p1.doc('orders/o1').set(Object.assign({ status:'packed', packedAt:2, packedBy:'P', updatedByUsername:'p1' }, bill), { merge:true })).then(()=>1,()=>0), 'packing: Ready to dispatch + bill fields in one write');
  ok(await assertSucceeds(p1.doc('orders/o2').set(bill, { merge:true })).then(()=>1,()=>0), 'packing: send for bill on a dispatched order');
  ok(await assertFails(p1.doc('orders/o2').set({ items:[] , billWant:true }, { merge:true })).then(()=>1,()=>0), 'packing: items still locked on a dispatched order');
  ok(await assertFails(p1.doc('orders/o1').set({ billTook:{ at:1 } }, { merge:true })).then(()=>1,()=>0), 'packing: cannot write billTook');
  ok(await assertFails(p1.doc('orders/o1').set({ billDone:{ gst:{ no:'1' } } }, { merge:true })).then(()=>1,()=>0), 'packing: cannot write billDone');
  ok(await assertFails(f1.doc('orders/o1').set({ billWant:true, billSent:{ rev:9 } }, { merge:true })).then(()=>1,()=>0), 'filling (no stage perm): cannot send for bill');
  ok(await assertSucceeds(a1.doc('orders/o2').set({ billWant:true, billSent:{ rev:2 } }, { merge:true })).then(()=>1,()=>0), 'admin: send again on a dispatched order');
  ok(await assertFails(a1.doc('orders/o2').set({ items:[] }, { merge:true })).then(()=>1,()=>0), 'admin: dispatched lock still holds');
  // ROUND 171 -- booking a dispatched order again deletes bookWas (full set without it)
  ok(await assertSucceeds(a1.doc('orders/o3').set({ status:'processed', booked:true, items:[{key:'A',qty:2}] })).then(()=>1,()=>0), 'admin: book a dispatched order again, bookWas removed');
  ok(await assertFails(p1.doc('orders/o2').set({ bookWas:{ at:1 } }, { merge:true })).then(()=>1,()=>0), 'packing: cannot write bookWas');
  // ROUND 222 -- the carton scan's summary (ctnScan) on the order
  const c1 = env.authenticatedContext('c1', { username:'c1' }).firestore();
  const cs = { ctnScan:{ at:1, un:'c1', nm:'C', n:2, by:{ A:[2, 0] } } };
  ok(await assertSucceeds(c1.doc('orders/o1').update(cs)).then(()=>1,()=>0), 'carton scanner: ctnScan on an open order');
  ok(await assertFails(c1.doc('orders/o1').update(Object.assign({ totalCases:9 }, cs))).then(()=>1,()=>0), 'carton scanner: nothing else with it');
  ok(await assertFails(c1.doc('orders/o2').update(cs)).then(()=>1,()=>0), 'carton scanner: not on a dispatched order');
  ok(await assertFails(f1.doc('orders/o1').update({ ctnScan:{ at:2, n:3, by:{ A:[3, 0] } } })).then(()=>1,()=>0), 'filling (no carton permission): cannot');
  await env.cleanup();
  console.log(`RULES RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
