// ROUND 182 -- workPull emulator test (copy to t/work.js; work.js in ../functions/). Run from t/:
//   ../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node work.js"
const path = require('path'), crypto = require('crypto');
const M = p=>require(path.join(__dirname, '../functions/node_modules', p));
process.env.GCLOUD_PROJECT = 'demo-oms';
const admin = M('firebase-admin'); admin.initializeApp({ projectId:'demo-oms' });
const db = admin.firestore();
const sha256 = s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const core = {
  COL:{ meta:'verifyMeta', server:'verifyServer', rate:'verifyRate' }, sha256,
  safeEq:(a,b)=>{ const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||'')); return x.length===y.length && crypto.timingSafeEqual(x,y); },
  todayIST:now=>new Date((now||Date.now())+330*60000).toISOString().slice(0,10),
  overLimit: async (db, key, limit)=>{ const minute=Math.floor(Date.now()/60000); const ref=db.collection('verifyRate').doc(sha256(key).slice(0,24)+'_'+minute);
    return db.runTransaction(async tx=>{ const s=await tx.get(ref); const n=(s.exists?s.data().n:0)+1; tx.set(ref,{n,minute},{merge:true}); return n>limit; }); }
};
const { workPull } = require('../functions/work.js')(db, core);
let pass=0, fail=0; const ok=(c,m,i)=>{ if(c){pass++;console.log('ok  ',m);} else {fail++;console.log('FAIL',m, i===undefined?'':JSON.stringify(i));} };
function call(body, key){
  return new Promise(resolve=>{
    const req = { method:'POST', headers:{ authorization: key === null ? '' : 'Bearer ' + (key || 'KEY123') }, body, ip:'1.2.3.4', get:h=>req.headers[h.toLowerCase()], header:h=>req.headers[h.toLowerCase()] };
    const res = { _s:200, set(){ return res; }, setHeader(){}, getHeader(){}, status(s){ res._s=s; return res; }, json(j){ resolve({ status:res._s, body:j }); }, send(x){ resolve({ status:res._s, body:x }); }, end(){ resolve({ status:res._s }); } };
    workPull(req, res);
  });
}
const get = async id=>(await db.doc('activityLog/' + id).get()).data();
(async ()=>{
  await db.doc('verifyServer/secret').set({ syncKeyHash: sha256('KEY123') });
  const T = Date.UTC(2026,11,21,4,35); // 21/12/2026 10:05 AM IST
  const sent = (rev, op, how)=>({ at:T+3600e3, by:'a1', byName:'Adeel', rev, op: op || 'book', how: how || '' });
  await db.doc('activityLog/f1').set({ kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:120, rawCat:'Olive', mlPer:1000, actualMl:121500, method:'m:pn', at:T, by:'Arafat', byUsername:'f1', tallyWant:true, tallySent:sent(1, 'book', 'Pneumatic') });
  await db.doc('activityLog/f2').set({ kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:80, rawCat:'Olive', mlPer:1000, at:T+3*3600e3, by:'Arafat', byUsername:'f1', tallyWant:true, tallySent:sent(1) });
  await db.doc('activityLog/p1').set({ kind:'packaging', key:'Olife__1L', itemLabel:'Olife 1L', qty:96, batch:'045 / Dec 2026', note:'Box A', at:T+5*3600e3, by:'Packer', byUsername:'p1', tallyWant:true, tallySent:sent(2) });
  await db.doc('activityLog/u1').set({ kind:'purchase', cat:'Olive', ml:50000, at:T, tallyWant:true, tallySent:sent(1) }); // not filling / packing
  await db.doc('activityLog/n1').set({ kind:'filling', key:'X__1L', qty:5, mlPer:1000, at:T }); // never sent
  let r = await call({ action:'list' }, 'WRONG'); ok(r.status === 401, 'wrong key -> 401');
  r = await call({ action:'list' }, null); ok(r.status === 401, 'no key -> 401');
  r = await call({ action:'nope' }); ok(r.status === 400, 'unknown action -> 400');
  r = await call({ action:'constructor' }); ok(r.status === 400, 'action "constructor" -> 400 (no object built-ins)');
  r = await call({ action:'list' });
  ok(r.status === 200 && r.body.ok && r.body.entries.length === 3 && r.body.more === false, 'list: 3 waiting filling / packing entries (purchase and never-sent left out)', r.body);
  ok(r.body.entries.map(e=>e.id).join() === 'f1,f2,p1', 'list: oldest entry first');
  const e1 = r.body.entries[0], e3 = r.body.entries[2];
  ok(e1.kind === 'filling' && e1.op === 'book' && e1.rev === 1 && e1.key === 'Olife__1L' && e1.item === 'Olife 1L' && e1.qty === 120, 'ENTRY head: kind / op / rev / key / item / qty');
  ok(e1.day === '2026-12-21' && e1.dateText === '21/12/2026 (Mon)' && e1.time === '10:05 AM' && e1.by === 'Arafat' && e1.how === 'Pneumatic' && e1.sentBy === 'Adeel', 'ENTRY day / dateText / time (IST) / by / how / sentBy', e1);
  ok(e1.oil && e1.oil.cat === 'Olive' && e1.oil.litres === 121.5 && e1.oil.stdLitres === 120 && e1.oil.mlPerPiece === 1000, 'filling: oil litres = actual used, stdLitres = standard');
  ok(r.body.entries[1].oil.litres === 80, 'filling without actualMl: litres = standard');
  ok(e3.kind === 'packing' && e3.batch === '045 / Dec 2026' && e3.rev === 2 && e3.note === 'Box A' && !e3.oil, 'packing: batch + note, no oil');
  { const st = (await db.doc('verifyMeta/status').get()).data(); ok(st.workPull && st.workPull.n === 3 && st.workPull.waiting === 3, 'status: last pull saved'); }
  // booked before ack is refused (still waiting)
  r = await call({ action:'booked', ids:['f1'], no:'SJ-1' }); ok(r.status === 200 && r.body.n === 0 && r.body.skipped[0] === 'f1', 'booked before ack: skipped');
  r = await call({ action:'booked', ids:['f1'] }); ok(r.status === 400, 'booked without a voucher number -> 400');
  r = await call({ action:'ack', ids:[] }); ok(r.status === 400, 'ack without ids -> 400');
  r = await call({ action:'ack', ids:Array.from({ length:101 }, (_, i)=>'x' + i) }); ok(r.status === 413, 'more than 100 ids -> 413');
  r = await call({ action:'ack', ids:['f1','f2','p1','u1','n1','nope'], revs:{ p1:1 } });
  ok(r.status === 200 && r.body.n === 2 && r.body.skipped.sort().join() === 'n1,nope,p1,u1', 'ack: f1 + f2 taken; p1 (old rev), purchase, never-sent, unknown skipped', r.body);
  { const d = await get('f1'); ok(d.tallyWant === false && d.tallyTook && d.tallyTook.rev === 1, 'ack wrote tallyWant false + tallyTook'); }
  r = await call({ action:'list' }); ok(r.body.entries.length === 1 && r.body.entries[0].id === 'p1', 'list after ack: only p1');
  // the admin withdrew p1 before Office Pro took it (OMS deletes tallyWant / tallySent)
  await db.doc('activityLog/p1').update({ tallyWant: admin.firestore.FieldValue.delete(), tallySent: admin.firestore.FieldValue.delete() });
  r = await call({ action:'ack', ids:['p1'] }); ok(r.body.n === 0 && r.body.skipped[0] === 'p1', 'ack of a withdrawn entry: skipped (Office Pro drops it)');
  // a problem note
  r = await call({ action:'note', ids:['f1','f2'], text:'Item "Olife 1L (Filled)" is not in Tally' });
  ok(r.body.n === 2 && (await get('f1')).tallyMsg.text.indexOf('not in Tally') > 0, 'note: tallyMsg written');
  // one voucher for both Olife 1L fillings of the day
  r = await call({ action:'booked', ids:['f1','f2'], no:'SJ-45', revs:{ f1:1, f2:1 } });
  ok(r.status === 200 && r.body.n === 2, 'booked: f1 + f2 in SJ-45');
  { const d = await get('f1'); ok(d.booked === true && d.tally && d.tally.no === 'SJ-45' && d.tally.n === 2 && d.tally.rev === 1 && d.tallyMsg === undefined, 'booked: booked true, tally {no, n:2, rev}, note cleared', d); }
  r = await call({ action:'undone', ids:['f1'] }); ok(r.body.n === 0, 'undone without an undo from OMS: skipped');
  // the admin pressed Unbook in OMS: op undo, rev 2, waiting again
  await db.doc('activityLog/f1').update({ tallyWant:true, tallySent: sent(2, 'undo') });
  r = await call({ action:'list' });
  ok(r.body.entries.length === 1 && r.body.entries[0].op === 'undo' && r.body.entries[0].rev === 2 && r.body.entries[0].tally.no === 'SJ-45' && r.body.entries[0].tally.n === 2, 'list: the undo comes with its voucher number', r.body.entries[0]);
  r = await call({ action:'ack', ids:['f1'], revs:{ f1:2 } }); ok(r.body.n === 1, 'ack the undo');
  r = await call({ action:'booked', ids:['f1'], no:'SJ-46' }); ok(r.body.n === 0, 'booked on an undo: skipped');
  r = await call({ action:'undone', ids:['f1'], revs:{ f1:1 } }); ok(r.body.n === 0, 'undone with an old rev: skipped');
  r = await call({ action:'undone', ids:['f1'], revs:{ f1:2 } }); ok(r.body.n === 1, 'undone: f1 out of Tally');
  { const d = await get('f1'); ok(d.booked === false && !d.tally && !d.tallySent && !d.tallyTook && d.tallyWant === undefined && d.qty === 120, 'undone: back to a normal entry (all tally fields gone, data kept)', d); }
  { const d = await get('f2'); ok(d.booked === true && d.tally.no === 'SJ-45', 'f2 stays booked in SJ-45'); }
  // rate limit: 60 a minute per key
  let last; for(let i = 0; i < 62; i++) last = await call({ action:'list' });
  ok(last.status === 429, 'more than 60 calls a minute -> 429');
  console.log(`RESULT ${fail ? 'FAIL' : 'PASS'} ${pass}/${pass+fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
