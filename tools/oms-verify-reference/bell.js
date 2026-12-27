// M A Products INDIA -- officeBell: rings a small bell when Office Pro has something to fetch.
// See office-software-bell.md. New file; nothing in bill.js / work.js / mirror.js changes.
//
// The bell is ONE tiny record in the Realtime Database:  bell/{bellId} = { orders: <ms>, work: <ms>, copy: <ms> }
// Only times. Never a party name, order number, amount, GSTIN, phone or anything else.
//   orders -> an order is waiting for billPull      (billWant)
//   work   -> an entry is waiting for workPull      (tallyWant)
//   copy   -> a new line in mirrorLog               (officeMirror "changes" has something)
// Office Pro listens to that one record and then calls billPull / workPull / officeMirror as it already does.
//
// index.js:
//   const bell = require('./bell')(db, core);
//   exports.officeBell = bell.officeBell;
//   exports.bellOrders = bell.bellOrders;
//   exports.bellWork = bell.bellWork;
//   exports.bellCopy = bell.bellCopy;
'use strict';
const crypto = require('crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { getDatabaseWithUrl } = require('firebase-admin/database');

// CHECK: the address shown in Firebase console > Realtime Database after it is created (region Singapore)
const DB_URL = 'https://oms-m-a-products-india-default-rtdb.asia-southeast1.firebasedatabase.app';
const ID_RE = /^[0-9a-f]{64}$/;
const KEEP_MS = 5 * 60 * 1000;
const KEEP_NONE_MS = 15 * 1000;     // OMS check: "no bell yet" is remembered only 15 s, or the first rings after setup would be lost for 5 minutes
const WAIT_MS = 10 * 1000;          // OMS check: a wrong DB_URL / no connection never answers; give up after 10 s instead of hanging until the timeout

module.exports = function makeBell(db, core, rtdbForTest){
  const rtdb = ()=>rtdbForTest || getDatabaseWithUrl(DB_URL);
  const secretRef = ()=>db.collection(core.COL.server).doc('secret');
  const num = v=>{ const n = Number(v); return isFinite(n) ? n : 0; };

  const inTime = p=>{ let t; return Promise.race([p, new Promise((_, no)=>{ t = setTimeout(()=>no(new Error('Realtime Database did not answer (check DB_URL)')), WAIT_MS); })]).finally(()=>clearTimeout(t)); };

  // the bell id, kept in memory for 5 minutes (so a busy hour costs about 1 read, not 1 read per ring)
  let mem = { id: null, at: 0 };
  async function bellId(){
    if(Date.now() - mem.at < (mem.id ? KEEP_MS : KEEP_NONE_MS)) return mem.id;
    const s = (await secretRef().get()).data() || {};
    const id = ID_RE.test(s.bellId || '') && s.bellFor && s.bellFor === s.syncKeyHash ? s.bellId : null;
    mem = { id, at: Date.now() };
    return id;
  }
  async function ring(kind){
    try{
      const id = await bellId();
      if(!id) return false;                       // Office Pro has not asked for the bell yet
      await inTime(rtdb().ref('bell/' + id).update({ [kind]: Date.now() }));
      return true;
    }catch(e){ console.error('bell ' + kind + ' failed', e && e.message); return false; }   // never blocks an order
  }

  // ---------------------------------------------------------------- when to ring
  const orderKey = o=>o && o.billWant === true ? 'w' + num(o.billSent && o.billSent.rev) + '|' + num(o.billSent && o.billSent.at) : '';
  const workKey = e=>e && e.tallyWant === true ? 'w' + num(e.tallySent && e.tallySent.rev) + '|' + ((e.tallySent && e.tallySent.op) || '') + '|' + num(e.tallySent && e.tallySent.at) : '';
  const changed = (key, ev)=>{
    const b = ev.data && ev.data.before.exists ? key(ev.data.before.data()) : '';
    const a = ev.data && ev.data.after.exists ? key(ev.data.after.data()) : '';
    return a !== '' && a !== b;                   // it is waiting now, and it was not waiting like this before
  };
  const bellOrders = onDocumentWritten('orders/{id}', async ev=>{ if(changed(orderKey, ev)) await ring('orders'); });
  const bellWork = onDocumentWritten('activityLog/{id}', async ev=>{ if(changed(workKey, ev)) await ring('work'); });
  const bellCopy = onDocumentWritten('mirrorLog/{id}', async ev=>{ if(ev.data && ev.data.after.exists) await ring('copy'); });

  // ---------------------------------------------------------------- where is the bell? (Office Pro asks once, same sync key as billPull)
  // OMS check: the id is chosen in a transaction (two calls at once get the SAME id) and the record is made again when it is missing
  // (for example when the Realtime Database did not answer the first time).
  async function where(){
    const got = await db.runTransaction(async tx=>{
      const s = (await tx.get(secretRef())).data() || {};
      const cur = ID_RE.test(s.bellId || '') ? s.bellId : null;
      if(cur && s.bellFor === s.syncKeyHash) return { id: cur, old: null };
      const id = crypto.randomBytes(32).toString('hex');            // first time, or the sync key was replaced
      tx.set(secretRef(), { bellId: id, bellFor: s.syncKeyHash }, { merge: true });
      return { id, old: cur };
    });
    const ref = rtdb().ref('bell/' + got.id);
    if(!(await inTime(ref.once('value'))).exists()){ const now = Date.now(); await inTime(ref.update({ orders: now, work: now, copy: now })); }
    if(got.old) await inTime(rtdb().ref('bell/' + got.old).remove()).catch(()=>{});
    mem = { id: got.id, at: Date.now() };
    return { ok: true, url: DB_URL + '/bell/' + got.id + '.json' };
  }

  function clientIp(req){
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xf || req.ip || 'unknown';
  }
  const officeBell = onRequest(async (req, res)=>{
    res.set('Cache-Control', 'no-store');
    if(req.method !== 'POST'){ res.status(405).json({ error: 'POST only' }); return; }
    const ip = clientIp(req);
    try{
      const m = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
      const secret = (await secretRef().get()).data() || {};
      const okKey = !!(m && secret.syncKeyHash && core.safeEq(core.sha256(m[1]), secret.syncKeyHash));
      if(!okKey){
        if(await core.overLimit(db, 'badkey|' + ip, 10)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many attempts, wait a minute' }); return; }
        res.status(401).json({ error: 'sync key is wrong or was replaced -- make a new one in OMS > Document Verification' });
        return;
      }
      if(await core.overLimit(db, 'bell|' + secret.syncKeyHash, 10)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many requests, wait a minute' }); return; }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if(String(body.action || '') !== 'where'){ res.status(400).json({ error: 'body must be JSON with "action": "where"' }); return; }
      res.status(200).json(await where());
    }catch(e){
      console.error('officeBell failed', e && e.message);
      res.status(500).json({ error: 'server error, try again' });
    }
  });

  return { officeBell, bellOrders, bellWork, bellCopy, _test: { ring, where, orderKey, workKey } };
};
