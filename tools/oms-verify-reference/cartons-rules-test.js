// ROUND 221 -- carton stock rules. Copy to t/ct.js and cartons-rule.test.rules to t/ct.rules; from t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node ct.js"
const path = require('path'), fs = require('fs');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
const { initializeTestEnvironment, assertSucceeds, assertFails } = M('@firebase/rules-unit-testing');
let pass = 0, fail = 0;
const ok = (c, m)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const yes = p=>assertSucceeds(p).then(()=>1, ()=>0), no = p=>assertFails(p).then(()=>1, ()=>0);
(async ()=>{
  const env = await initializeTestEnvironment({ projectId:'demo-oms-ct', firestore:{ host:'127.0.0.1', port:8085, rules: fs.readFileSync(path.join(__dirname, 'ct.rules'), 'utf8') } });
  const raw = f=>env.withSecurityRulesDisabled(c=>f(c.firestore()));
  await raw(async db=>{ for(const [u, r] of [['a1','admin'],['m1','manager'],['f1','filling'],['p1','packaging'],['p2','packaging'],['s1','sales']]) await db.doc('users/' + u).set({ role:r }); });
  const as = u=>env.authenticatedContext(u, { username:u }).firestore();
  const stock = (code, by)=>({ code, st:'stock', itemKey:'K', itemLabel:'K 1L', pcs:12, batch:'001 / Jan 2027', packedAt:5, packedByUsername:by, packedByName:by, lblAt:5, lblByUsername:by, lblByName:by, scannedAt:5, scannedByUsername:by, scannedByName:by });
  const put = (code, d)=>raw(db=>db.doc('cartons/' + code).set(d));
  const toOrder = (u, code)=>as(u).doc('cartons/' + code).update({ st:'order', orderId:'O1', orderNumber:'O1', customerName:'Sagar', scannedAt:9, scannedByUsername:u, scannedByName:u });
  // create at packing
  ok(await yes(as('p1').doc('cartons/C1').set(stock('C1', 'p1'))), 'packing: label a case (st stock)');
  ok(await no(as('f1').doc('cartons/C2').set(stock('C2', 'f1'))), 'filling (no carton permission): cannot label');
  ok(await no(as('p1').doc('cartons/C3').set(stock('C3', 'p2'))), 'packing: cannot label in somebody else\'s name');
  // to an order
  await put('C4', stock('C4', 'p1')); ok(await yes(toOrder('p2', 'C4')), 'another packer: a godown case onto an order');
  await put('C5', stock('C5', 'p1')); ok(await no(as('p2').doc('cartons/C5').update({ st:'order', orderId:'O1', scannedAt:9, scannedByUsername:'p2', itemKey:'X' })), 'onto an order: the item cannot change');
  await put('C6', stock('C6', 'p1')); ok(await no(as('p2').doc('cartons/C6').update({ st:'order', orderId:'O1', scannedAt:9, scannedByUsername:'p1' })), 'onto an order: in your own name only');
  ok(await no(toOrder('p2', 'C4')), 'a case already on an order: only admin moves it');
  ok(await yes(toOrder('a1', 'C4')), 'admin: may move it');
  ok(await no(toOrder('s1', 'C6')), 'sales (no carton permission): cannot');
  // open for loose
  await put('C7', stock('C7', 'p1')); ok(await yes(as('m1').doc('cartons/C7').update({ st:'open', openedAt:9, openedByUsername:'m1', openedByName:'M', openFor:'O1', openNo:'O1', openParty:'Sagar' })), 'manager: open a godown case for loose pieces');
  await put('C7b', stock('C7b', 'p1')); ok(await yes(as('p2').doc('cartons/C7b').update({ st:'open', openedAt:9, openedByUsername:'p2', openedByName:'P', openFor:'', openNo:'', openParty:'', openWhy:'damage' })), 'packer: open a godown case with a reason (ROUND 223)');
  ok(await no(as('p1').doc('cartons/C7').update({ st:'stock' })), 'an opened case cannot go back to the godown (staff)');
  // back to the godown
  await put('C8', Object.assign(stock('C8', 'p1'), { st:'order', orderId:'O1', orderNumber:'O1', customerName:'S', scannedByUsername:'p2' }));
  const FV = require(path.join(__dirname, '../functions/node_modules/firebase/compat/app')).default;
  const back = u=>as(u).doc('cartons/C8').update({ st:'stock', orderId: FV.firestore.FieldValue.delete(), orderNumber: FV.firestore.FieldValue.delete(), customerName: FV.firestore.FieldValue.delete(), scannedAt:10, scannedByUsername:u, scannedByName:u });
  ok(await no(back('p1')), 'undo: only the one who put it on the order');
  ok(await yes(back('p2')), 'undo by them: back to the godown');
  // delete
  await put('C9', stock('C9', 'p1')); ok(await no(as('p1').doc('cartons/C9').delete()), 'a godown case cannot be deleted by staff (even the packer)');
  ok(await yes(as('a1').doc('cartons/C9').delete()), 'admin may delete it');
  await put('L1', { code:'L1', kind:'loose', orderId:'O1', itemKey:'K', pcs:6, scannedAt:5, scannedByUsername:'p1' });
  ok(await yes(as('p1').doc('cartons/L1').delete()), 'a loose box label made on the order: its scanner may delete it (as before)');
  // shelf
  const sh = (u, k, x)=>as(u).doc('cartonShelf/' + k).set(Object.assign({ key:k, label:'K', pcs:4, at:1, byUsername:u, byName:u }, x || {}), { merge:true });
  ok(await yes(sh('p1', 'K')), 'packing: shelf pieces');
  ok(await yes(sh('m1', 'K')), 'manager: shelf (godown check)');
  ok(await no(sh('f1', 'K')), 'filling: no');
  ok(await no(sh('p1', 'K', { key:'Z' })), 'shelf: key must match the doc');
  ok(await no(sh('p1', 'K', { byUsername:'p2' })), 'shelf: own name only');
  ok(await yes(as('s1').doc('cartonShelf/K').get()), 'shelf readable by staff');
  // checks
  const ck = (u, id, x)=>as(u).doc('cartonChecks/' + id).set(Object.assign({ id, at:1, key:'K', byUsername:u, byName:u, exp:2, found:['C1'], miss:[{ c:'C9' }] }, x || {}));
  ok(await yes(ck('m1', 'k1')), 'manager: save a godown check');
  ok(await yes(ck('a1', 'k2')), 'admin: save a godown check');
  ok(await no(ck('p1', 'k3')), 'packing: cannot');
  ok(await no(ck('m1', 'k4', { byUsername:'a1' })), 'check: own name only');
  ok(await no(as('m1').doc('cartonChecks/k1').update({ miss:[] })), 'manager cannot change a saved check');
  ok(await yes(as('a1').doc('cartonChecks/k1').delete()), 'admin may delete a check');
  ok(await yes(as('m1').doc('cartonChecks/k2').get()), 'manager reads checks');
  ok(await no(as('p1').doc('cartonChecks/k2').get()), 'packing cannot read checks');
  // ROUND 224 -- the manager fixes a label's batch / item, nothing else; packers cannot; delete stays admin
  await put('F1', stock('F1', 'p1'));
  ok(await yes(as('m1').doc('cartons/F1').update({ batch:'001 / Jan 2027', itemKey:'K2', itemLabel:'K2 1L', pcs:12, editAt:9, editByUsername:'m1', editByName:'M' })), 'manager: correct batch / item of a label');
  ok(await no(as('m1').doc('cartons/F1').update({ batch:'002', st:'open', editAt:9, editByUsername:'m1', editByName:'M' })), 'manager: cannot move the case with it');
  ok(await no(as('m1').doc('cartons/F1').update({ batch:'002', editAt:9, editByUsername:'a1', editByName:'A' })), 'manager: only in own name');
  ok(await no(as('p1').doc('cartons/F1').update({ batch:'003', editAt:9, editByUsername:'p1', editByName:'P' })), 'packer: cannot fix a label');
  ok(await no(as('m1').doc('cartons/F1').delete()), 'manager: cannot delete a label');
  await env.cleanup();
  console.log(`RULES RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
