// ROUND 182 -- activityLog rule: an entry sent to Office Pro (tallySent) is locked for its owner; only the admin
// (and workPull, admin SDK) writes the tally fields. Copy to t/al.js and activitylog-rule.test.rules to t/al.rules. From t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node al.js"
const path = require('path'), fs = require('fs');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
const { initializeTestEnvironment, assertSucceeds, assertFails } = M('@firebase/rules-unit-testing');
let pass = 0, fail = 0;
const ok = (c, m)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const DEL = ()=>M('firebase/firestore').deleteField();
const yes = p=>assertSucceeds(p).then(()=>1, ()=>0), no = p=>assertFails(p).then(()=>1, ()=>0);
(async ()=>{
  const env = await initializeTestEnvironment({ projectId:'demo-oms-al', firestore:{ host:'127.0.0.1', port:8085, rules: fs.readFileSync(path.join(__dirname, 'al.rules'), 'utf8') } });
  await env.withSecurityRulesDisabled(async c=>{
    const db = c.firestore();
    await db.doc('users/a1').set({ role:'admin' });
    await db.doc('users/f1').set({ role:'filling' });
    await db.doc('users/p2').set({ role:'packaging', perms:{ entry_carton_scan:true } });
    await db.doc('activityLog/p1e').set({ kind:'packaging', qty:48, byUsername:'p1', booked:true });
    await db.doc('activityLog/e1').set({ kind:'filling', qty:10, byUsername:'f1' });
    await db.doc('activityLog/e2').set({ kind:'filling', qty:10, byUsername:'f1', tallyWant:true, tallySent:{ at:1, rev:1, op:'book' } });
    await db.doc('activityLog/e3').set({ kind:'filling', qty:10, byUsername:'f1' });
    await db.doc('activityLog/e4').set({ kind:'filling', qty:10, byUsername:'f1', tallyWant:true, tallySent:{ at:1, rev:1, op:'book' } });
  });
  const f1 = env.authenticatedContext('f1', { username:'f1' }).firestore();
  const a1 = env.authenticatedContext('a1', { username:'a1' }).firestore();
  ok(await yes(f1.doc('activityLog/n1').set({ kind:'filling', qty:1, byUsername:'f1' })), 'staff: new entry as before');
  ok(await no(f1.doc('activityLog/n2').set({ kind:'filling', qty:1, byUsername:'f1', tallyWant:true, tallySent:{ rev:1 } })), 'staff: cannot create an entry already sent to Office Pro');
  ok(await yes(f1.doc('activityLog/e1').set({ qty:12 }, { merge:true })), 'staff: edit own entry that was not sent (as before)');
  ok(await no(f1.doc('activityLog/e1').set({ tallyWant:true, tallySent:{ rev:1 } }, { merge:true })), 'staff: cannot send for Tally (admin only)');
  ok(await no(f1.doc('activityLog/e2').set({ qty:15 }, { merge:true })), 'staff: cannot edit own entry while it is with Office Pro');
  ok(await no(f1.doc('activityLog/e2').delete()), 'staff: cannot delete own entry while it is with Office Pro');
  ok(await yes(f1.doc('activityLog/e3').delete()), 'staff: delete own entry that was not sent (as before)');
  ok(await yes(a1.doc('activityLog/e1').set({ tallyWant:true, tallySent:{ at:2, rev:1, op:'book' } }, { merge:true })), 'admin: Book sends it to Office Pro');
  ok(await yes(a1.doc('activityLog/e4').update({ tallyWant: DEL(), tallySent: DEL() })), 'admin: take it back before Office Pro took it');
  ok(await yes(f1.doc('activityLog/e4').set({ qty:9 }, { merge:true })), 'staff: editable again once taken back');
  // ROUND 223 -- labels counted on somebody else's / a booked packing entry
  const p2 = env.authenticatedContext('p2', { username:'p2' }).firestore();
  ok(await yes(p2.doc('activityLog/p1e').update({ ctn:{ n:4, got:2, at:3 } })), 'carton scanner: ctn on another packer\'s booked entry');
  ok(await no(p2.doc('activityLog/p1e').update({ ctn:{ n:4, got:3, at:4 }, qty:60 })), 'carton scanner: nothing else with it');
  ok(await no(f1.doc('activityLog/p1e').update({ ctn:{ n:4, got:4, at:5 } })), 'no carton permission: cannot');
  await env.cleanup();
  console.log(`RULES RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
