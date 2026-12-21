// M A Products INDIA -- workPull: Office Pro fetches the FILLING / PACKING entries that the admin
// "booked" in OMS Daily Work, makes the Tally Stock Journal (Challan company, Main Location) itself
// after the owner approves it, and tells OMS the voucher number. ROUND 182.
//
// The OMS writes on the activityLog entry (no new collection), only when the admin presses Book
// (Document Verification > "Tally: Filling / Packing" switched on):
//   tallyWant: true                                   -> waiting for Office Pro
//   tallySent: { at, by, byName, rev, op, how }       op 'book' = make it, 'undo' = take it back out of Tally
// This function writes (admin SDK):
//   tallyWant: false, tallyTook: { at, rev }          after "ack"
//   booked: true, tally: { no, at, n, rev }           after "booked" (n = entries in that voucher)
//   (all tally* fields deleted, booked: false)        after "undone"
//   tallyMsg: { text, at }                            after "note" (a problem Office Pro wants the admin to see)
//
// Same sync key as verifySync / billPull ("Authorization: Bearer <key>"). POST JSON only.
//   { action:'list' }                                   -> { ok, entries:[ENTRY], more }
//   { action:'ack', ids:[...], revs:{id:rev} }           -> { ok, n, skipped:[ids] }
//   { action:'booked', ids:[...], no, revs:{id:rev} }    -> { ok, n, skipped:[ids] }
//   { action:'undone', ids:[...], revs:{id:rev} }        -> { ok, n, skipped:[ids] }
//   { action:'note', ids:[...], text }                   -> { ok, n, skipped:[ids] }   (text '' clears it)
'use strict';
const { onRequest } = require('firebase-functions/v2/https');
const { FieldValue } = require('firebase-admin/firestore');

const LIST_MAX = 200;
const SCAN_MAX = 500;
const IDS_MAX = 100;
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const KINDS = { filling: 'filling', packaging: 'packing' };

module.exports = function makeWorkFunctions(db, core){
  const str = (v, max)=>v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200);
  const num = v=>{ const n = Number(v); return isFinite(n) ? n : 0; };
  function clientIp(req){
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xf || req.ip || 'unknown';
  }
  function dateText(day){ // "18/12/2026 (Fri)"
    if(!day) return '';
    const d = new Date(day + 'T12:00:00Z');
    return day.slice(8, 10) + '/' + day.slice(5, 7) + '/' + day.slice(0, 4) + ' (' + DAYS[d.getUTCDay()] + ')';
  }
  function timeText(at){ // "03:10 PM" (IST)
    const d = new Date(num(at) + 330 * 60000);
    let h = d.getUTCHours(); const m = d.getUTCMinutes(), pm = h >= 12;
    h = h % 12 || 12;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + (pm ? ' PM' : ' AM');
  }
  const revOf = e=>Math.max(1, Math.round(num(e.tallySent && e.tallySent.rev)) || 1);
  const opOf = e=>(e.tallySent && e.tallySent.op === 'undo') ? 'undo' : 'book';

  function entryOut(id, e){
    const kind = KINDS[e.kind] || '';
    const sent = e.tallySent || {}, at = num(e.at), qty = Math.max(0, Math.round(num(e.qty)));
    const day = at > 0 ? core.todayIST(at) : null;
    const out = {
      id, rev: revOf(e), op: opOf(e), kind, key: str(e.key, 160), item: str(e.itemLabel, 160), qty,
      day, dateText: dateText(day), at: at || null, time: at > 0 ? timeText(at) : '',
      by: str(e.by || e.byUsername, 80), sentAt: num(sent.at) || null, sentBy: str(sent.byName || sent.by, 80),
      how: str(sent.how, 80), note: str(e.note, 300)
    };
    if(kind === 'filling'){
      const mlPer = Math.max(0, num(e.mlPer)), std = qty * mlPer;
      const ml = e.actualMl != null && isFinite(Number(e.actualMl)) ? Math.max(0, Number(e.actualMl)) : std;
      out.oil = { cat: str(e.rawCat, 80), litres: Math.round(ml) / 1000, stdLitres: Math.round(std) / 1000, mlPerPiece: mlPer };
    }
    if(kind === 'packing') out.batch = str(e.batch, 40);
    if(e.tally && e.tally.no) out.tally = { no: str(e.tally.no, 60), at: num(e.tally.at) || null, n: Math.round(num(e.tally.n)) || 1 };
    return out;
  }

  const statusRef = ()=>db.collection(core.COL.meta).doc('status');

  async function doList(){
    const qs = await db.collection('activityLog').where('tallyWant', '==', true).limit(SCAN_MAX).get();
    const rows = qs.docs.map(d=>({ id: d.id, e: d.data() || {} })).filter(r=>KINDS[r.e.kind])
      .sort((a, b)=>num(a.e.at) - num(b.e.at) || (a.id < b.id ? -1 : 1));
    const entries = rows.slice(0, LIST_MAX).map(r=>entryOut(r.id, r.e));
    await statusRef().set({ workPull: { at: Date.now(), n: entries.length, waiting: rows.length } }, { merge: true });
    return { ok: true, entries, more: rows.length > LIST_MAX };
  }

  function idsOf(body){
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.map(x=>str(x, 120)).filter(Boolean))] : [];
    if(!ids.length) return { err: { status: 400, json: { error: '"ids" must be a list of entry ids' } } };
    if(ids.length > IDS_MAX) return { err: { status: 413, json: { error: 'at most ' + IDS_MAX + ' ids per request' } } };
    return { ids };
  }
  // Runs `decide(entry)` on each entry; it returns the update (object) or null (skipped). Each update has a precondition
  // on the read, so an entry the admin changed in between is skipped and comes again.
  async function eachEntry(ids, revs, decide){
    const refs = ids.map(id=>db.collection('activityLog').doc(id));
    const snaps = await db.getAll(...refs);
    const skipped = [];
    let n = 0;
    await Promise.all(snaps.map(async (s, i)=>{
      const id = ids[i];
      if(!s.exists){ skipped.push(id); return; }
      const e = s.data() || {};
      if(!KINDS[e.kind] || !e.tallySent){ skipped.push(id); return; }
      if(revs && revs[id] != null && Math.round(num(revs[id])) !== revOf(e)){ skipped.push(id); return; } // a newer version came in
      const upd = decide(e);
      if(!upd){ skipped.push(id); return; }
      try{ await refs[i].update(upd, { lastUpdateTime: s.updateTime }); n++; }
      catch(err){ skipped.push(id); }
    }));
    return { status: 200, json: { ok: true, n, skipped } };
  }
  const revsOf = body=>body.revs && typeof body.revs === 'object' ? body.revs : null;

  async function doAck(body){
    const r = idsOf(body); if(r.err) return r.err;
    const now = Date.now();
    return eachEntry(r.ids, revsOf(body), e=>e.tallyWant === true ? { tallyWant: false, tallyTook: { at: now, rev: revOf(e) } } : null);
  }
  async function doBooked(body){
    const r = idsOf(body); if(r.err) return r.err;
    const no = str(body.no, 60);
    if(!no) return { status: 400, json: { error: '"no" (the Stock Journal voucher number) is missing' } };
    const now = Date.now(), n = r.ids.length;
    // only entries Office Pro has taken (ack) for making: not still waiting, not an undo
    return eachEntry(r.ids, revsOf(body), e=>(opOf(e) === 'book' && e.tallyWant !== true)
      ? { booked: true, tally: { no, at: now, n, rev: revOf(e) }, tallyMsg: FieldValue.delete() } : null);
  }
  async function doUndone(body){
    const r = idsOf(body); if(r.err) return r.err;
    const del = FieldValue.delete();
    return eachEntry(r.ids, revsOf(body), e=>opOf(e) === 'undo'
      ? { booked: false, tally: del, tallySent: del, tallyTook: del, tallyWant: del, tallyMsg: del } : null);
  }
  async function doNote(body){
    const r = idsOf(body); if(r.err) return r.err;
    const text = str(body.text, 200);
    return eachEntry(r.ids, null, ()=>({ tallyMsg: text ? { text, at: Date.now() } : FieldValue.delete() }));
  }

  const workPull = onRequest(async (req, res)=>{
    res.set('Cache-Control', 'no-store');
    if(req.method !== 'POST'){ res.status(405).json({ error: 'POST only' }); return; }
    const ip = clientIp(req);
    try{
      const m = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
      const secret = (await db.collection(core.COL.server).doc('secret').get()).data() || {};
      const okKey = !!(m && secret.syncKeyHash && core.safeEq(core.sha256(m[1]), secret.syncKeyHash));
      if(!okKey){
        if(await core.overLimit(db, 'badkey|' + ip, 10)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many attempts, wait a minute' }); return; }
        res.status(401).json({ error: 'sync key is wrong or was replaced -- make a new one in OMS > Document Verification' });
        return;
      }
      if(await core.overLimit(db, 'work|' + secret.syncKeyHash, 60)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many requests, wait a minute' }); return; }
      const body = req.body && typeof req.body === 'object' ? req.body : null;
      const action = body && String(body.action || '');
      if(action === 'list'){ res.status(200).json(await doList()); return; }
      const ACTS = { ack: doAck, booked: doBooked, undone: doUndone, note: doNote };
      const fn = Object.prototype.hasOwnProperty.call(ACTS, action) ? ACTS[action] : null;
      if(fn){ const r = await fn(body); res.status(r.status).json(r.json); return; }
      res.status(400).json({ error: 'body must be JSON with "action": "list", "ack", "booked", "undone" or "note"' });
    }catch(e){
      console.error('workPull failed', e);
      res.status(500).json({ error: 'server error, try again' });
    }
  });

  return { workPull, _test: { entryOut, doList, doAck, doBooked, doUndone, doNote } }; // index.js exports only workPull
};
