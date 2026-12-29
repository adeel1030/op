// ROUND 203 -- attendanceSettings rule: the manager may change dayWork only, and only while the admin's switch (dayWorkMgr) is on.
// Copy to t/wl.js and worklist-rule.test.rules to t/wl.rules. From t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node wl.js"
const path = require('path'), fs = require('fs');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
const { initializeTestEnvironment, assertSucceeds, assertFails } = M('@firebase/rules-unit-testing');
let pass = 0, fail = 0;
const ok = (c, m)=>{ if(c){ pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const yes = p=>assertSucceeds(p).then(()=>1, ()=>0), no = p=>assertFails(p).then(()=>1, ()=>0);
(async ()=>{
  const env = await initializeTestEnvironment({ projectId:'demo-oms-wl', firestore:{ host:'127.0.0.1', port:8085, rules: fs.readFileSync(path.join(__dirname, 'wl.rules'), 'utf8') } });
  const base = x=>env.withSecurityRulesDisabled(c=>c.firestore().doc('attendanceSettings/current').set(Object.assign({ planShiftStart:9, machines:[{ id:'new' }] }, x)));
  await env.withSecurityRulesDisabled(async c=>{ const db = c.firestore(); for(const [u, r] of [['a1','admin'],['m1','manager'],['f1','filling'],['p1','packaging']]) await db.doc('users/' + u).set({ role:r }); });
  const as = u=>env.authenticatedContext(u, { username:u }).firestore().doc('attendanceSettings/current');
  const W = [{ d:'2026-12-29', at:1, by:'M', f:[{ k:'A', q:10, a:1 }], p:[] }], set = (u, x)=>as(u).set(x, { merge:true });
  await base({});
  ok(await no(set('m1', { dayWork:W })), 'switch off: the manager cannot save the list');
  ok(await yes(set('a1', { dayWork:W })), 'admin saves the list (as before)');
  ok(await no(set('m1', { dayWorkMgr:true })), 'the manager cannot turn the switch on');
  ok(await yes(set('a1', { dayWorkMgr:true })), 'admin turns the switch on');
  ok(await yes(set('m1', { dayWork:W.concat(W) })), 'switch on: the manager saves the list');
  ok(await yes(set('m1', { dayWork:[] })), 'the manager removes the list');
  ok(await no(set('m1', { dayWork:W, planShiftStart:7 })), 'the manager cannot change another setting along with it');
  ok(await no(set('m1', { planPins:[] })), 'the manager cannot change the plan / other settings');
  ok(await no(as('m1').set({ dayWork:W })), 'the manager cannot replace the whole settings doc');
  ok(await no(as('m1').delete()), 'the manager cannot delete the settings');
  ok(await no(set('m1', { dayWork:'x' })), 'only a list is taken');
  ok(await no(set('f1', { dayWork:W })) && await no(set('p1', { dayWork:W })), 'filling / packing staff cannot save the list');
  ok(await yes(set('a1', { planShiftStart:8 })), 'admin changes any setting (as before)');
  ok(await yes(as('f1').get()) && await no(env.unauthenticatedContext().firestore().doc('attendanceSettings/current').get()), 'every login reads it, nobody without a login');
  await env.cleanup();
  console.log(`RULES RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
