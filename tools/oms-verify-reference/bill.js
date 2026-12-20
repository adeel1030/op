// M A Products INDIA -- billPull: the office (PDF) software fetches orders that the OMS
// sent "for bill" (party + items) and makes the Tally challan / GST bill itself.
//
// The OMS writes on the order doc (no new collection):
//   billWant: true                      -> waiting for the office software
//   billSent: { at, by, byName, rev, sig }
//   billPay:  { party:{...}, items:[...], note }   (snapshot made by the OMS when it was sent)
//   ROUND 173: each list item also has `batch` (the OMS batch number, e.g. "045 / Dec 2026"; '' when none)
//   ROUND 175: each ORDER also has `status` and `gstReady` (true once the order is Ready to Dispatch / dispatched).
//   Rule (owner): a Challan can be made any time; the GST bill only after the Challan AND once gstReady -- "billed" gst is
//   refused otherwise (409, code challan-first / not-ready). A Challan also books the order in OMS (booked: true).
// This function writes (admin SDK):
//   billWant: false, billTook: { at, rev }          after "ack"
//   billDone.challan / billDone.gst: { no, at, rev, total? }  after "billed"
//
// Same sync key as verifySync ("Authorization: Bearer <key>"). POST JSON only.
//   { action:'list' }                         -> { ok, orders:[ORDER], more }
//   { action:'ack', ids:[...], revs:{id:rev} } -> { ok, n, skipped:[ids] }
//   { action:'billed', id, type:'challan'|'gst', no, total } -> { ok }   (total = bill grand total in rupees, optional)
'use strict';
const { onRequest } = require('firebase-functions/v2/https');
const { FieldPath, FieldValue } = require('firebase-admin/firestore');

const LIST_MAX = 50;
const SCAN_MAX = 200;
const ACK_MAX = 100;
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

module.exports = function makeBillFunctions(db, core){
  const str = (v, max)=>v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200);
  const num = v=>{ const n = Number(v); return isFinite(n) ? n : 0; };
  const dayKey = v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
  function clientIp(req){
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xf || req.ip || 'unknown';
  }
  function dateText(day){ // "18/12/2026 (Fri)"
    if(!day) return '';
    const d = new Date(day + 'T12:00:00Z');
    return day.slice(8, 10) + '/' + day.slice(5, 7) + '/' + day.slice(0, 4) + ' (' + DAYS[d.getUTCDay()] + ')';
  }
  function orderDay(o){
    const t = num(o.createdAt);
    return t > 0 ? core.todayIST(t) : null;
  }
  // ROUND 175 -- the GST bill may be made once the order is Ready to Dispatch (packed) or dispatched (processed)
  function gstReadyOf(o){ return o.status === 'packed' || o.status === 'processed'; }
  function orderOut(id, o){
    const pay = o.billPay || {}, p = pay.party || {}, sent = o.billSent || {};
    const gstin = str(p.gstin, 20).toUpperCase().replace(/\s+/g, '');
    const items = (Array.isArray(pay.items) ? pay.items : []).map(it=>{
      const qty = Math.max(0, Math.round(num(it.qty)));
      const cs = Math.max(0, Math.round(num(it.caseSize)));
      return {
        sku: str(it.sku, 160), name: str(it.name, 120), size: str(it.size, 40), category: str(it.category, 80),
        qty, caseSize: cs, cases: cs > 0 ? Math.floor(qty / cs) : 0, loose: cs > 0 ? qty % cs : qty, mrp: num(it.mrp),
        batch: str(it.batch, 40) // ROUND 173: the OMS batch number of the item ("045 / Dec 2026"), '' when it has none
      };
    }).filter(it=>it.qty > 0 && (it.sku || it.name));
    const day = orderDay(o);
    return {
      id, rev: Math.max(1, Math.round(num(sent.rev)) || 1),
      status: str(o.status, 20), gstReady: gstReadyOf(o), // ROUND 175
      orderNo: str(o.orderNumber, 40), date: day, dateText: dateText(day),
      dispatchOn: dayKey(o.dispatchOn), sentAt: num(sent.at) || null, sentBy: str(sent.byName || sent.by, 80),
      party: {
        name: str(p.name || o.customerName, 120), gstin, stateCode: /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : '',
        city: str(p.city, 80), address: str(p.address, 300), phone: str(p.phone, 40), transport: str(p.transport, 80),
        omsDiscountPct: num(p.omsDiscountPct)
      },
      items, note: str(pay.note, 1000)
    };
  }

  const statusRef = ()=>db.collection(core.COL.meta).doc('status');

  async function doList(){
    const qs = await db.collection('orders').where('billWant', '==', true).limit(SCAN_MAX).get();
    const rows = qs.docs.map(d=>({ id: d.id, o: d.data() || {} }))
      .sort((a, b)=>num(a.o.billSent && a.o.billSent.at) - num(b.o.billSent && b.o.billSent.at) || (a.id < b.id ? -1 : 1));
    const orders = rows.slice(0, LIST_MAX).map(r=>orderOut(r.id, r.o));
    await statusRef().set({ billPull: { at: Date.now(), n: orders.length, waiting: rows.length } }, { merge: true });
    return { ok: true, orders, more: rows.length > LIST_MAX };
  }

  async function doAck(body){
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.map(x=>str(x, 120)).filter(Boolean))] : [];
    if(!ids.length) return { status: 400, json: { error: '"ids" must be a list of order ids' } };
    if(ids.length > ACK_MAX) return { status: 413, json: { error: 'at most ' + ACK_MAX + ' ids per request' } };
    const revs = body.revs && typeof body.revs === 'object' ? body.revs : {};
    const refs = ids.map(id=>db.collection('orders').doc(id));
    const snaps = await db.getAll(...refs);
    const now = Date.now(), skipped = [];
    let n = 0;
    await Promise.all(snaps.map(async (s, i)=>{
      const id = ids[i];
      if(!s.exists){ skipped.push(id); return; }
      const o = s.data() || {}, rev = Math.round(num(o.billSent && o.billSent.rev)) || 1;
      if(o.billWant !== true){ skipped.push(id); return; }
      if(revs[id] != null && Math.round(num(revs[id])) !== rev){ skipped.push(id); return; } // a newer version came in meanwhile
      try{
        await refs[i].update({ billWant: false, billTook: { at: now, rev } }, { lastUpdateTime: s.updateTime });
        n++;
      }catch(e){ skipped.push(id); } // changed between read and write: it stays in the list
    }));
    return { status: 200, json: { ok: true, n, skipped } };
  }

  async function doBilled(body){
    const id = str(body.id, 120), type = String(body.type || ''), no = str(body.no, 60);
    if(!id) return { status: 400, json: { error: '"id" is missing' } };
    if(type !== 'challan' && type !== 'gst') return { status: 400, json: { error: '"type" must be "challan" or "gst"' } };
    if(!no) return { status: 400, json: { error: '"no" (the bill number) is missing' } };
    const ref = db.collection('orders').doc(id), s = await ref.get();
    if(!s.exists) return { status: 404, json: { error: 'order not found' } };
    // ROUND 171 -- optional "total": the bill's grand total in rupees; the OMS order card shows it
    const hasTotal = body.total != null && body.total !== '';
    const total = hasTotal ? Number(body.total) : null;
    if(hasTotal && !(isFinite(total) && total >= 0 && total < 1e9)) return { status: 400, json: { error: '"total" must be the bill amount in rupees (a number)' } };
    const o = s.data() || {}, rev = Math.round(num(o.billSent && o.billSent.rev)) || 1;
    if(type === 'gst'){ // ROUND 175 -- Challan first, and only once the order is Ready to Dispatch
      if(!(o.billDone && o.billDone.challan)) return { status: 409, json: { error: 'make the challan first', code: 'challan-first' } };
      if(!gstReadyOf(o)) return { status: 409, json: { error: 'order is not ready to dispatch yet', code: 'not-ready' } };
    }
    const rec = { no, at: Date.now(), rev };
    if(hasTotal) rec.total = Math.round(total * 100) / 100;
    if(type === 'challan') await ref.update(new FieldPath('billDone', type), rec, 'booked', true, 'bookWas', FieldValue.delete()); // ROUND 175 -- the Challan books the order in OMS
    else await ref.update(new FieldPath('billDone', type), rec);
    return { status: 200, json: { ok: true } };
  }

  const billPull = onRequest(async (req, res)=>{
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
      if(await core.overLimit(db, 'bill|' + secret.syncKeyHash, 60)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many requests, wait a minute' }); return; }
      const body = req.body && typeof req.body === 'object' ? req.body : null;
      const action = body && String(body.action || '');
      if(action === 'list'){ res.status(200).json(await doList()); return; }
      if(action === 'ack' || action === 'billed'){
        const r = action === 'ack' ? await doAck(body) : await doBilled(body);
        res.status(r.status).json(r.json);
        return;
      }
      res.status(400).json({ error: 'body must be JSON with "action": "list", "ack" or "billed"' });
    }catch(e){
      console.error('billPull failed', e);
      res.status(500).json({ error: 'server error, try again' });
    }
  });

  return { billPull, _test: { orderOut, doList, doAck, doBilled } }; // index.js exports only billPull
};
