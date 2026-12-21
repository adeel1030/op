// M A Products INDIA -- officeMirror (ROUND 180): a READ-ONLY copy of orders / customers / products + stock for the
// office software (Office Pro). Office Pro never writes to OMS. Contract: office-software-mirror.md (+ the answers file).
//
// index.js:
//   const mirror = require('./mirror')(db, core, requireAdmin);
//   exports.mirrorOrders = mirror.mirrorOrders; exports.mirrorCustomers = mirror.mirrorCustomers;
//   exports.mirrorItems = mirror.mirrorItems; exports.officeMirror = mirror.officeMirror; exports.mirrorNewKey = mirror.mirrorNewKey;
//
// Field names are the real OMS ones (checked against the staff app, preview204):
//   orders: orderNumber, status, createdAt, acceptedAt, packedAt, dispatchedAt (else processedAt), dispatchOn, stockDeducted,
//           customerId, customerName, customerCity, transportName, createdBy, booked, items [{key, name, size, qty, mrp, cancelled}],
//           billPay {party {name, gstin, city, address, phone, transport}, items [{sku, category, caseSize, batch}], note}, billDone
//   customers: name, city, address, gstin, phone, transport, discountPercent
//   catalogItems (doc id = key): key, name, size, cat, rawCat, mrp, caseSize
//   stock/current: readyStock {key: pcs}, filledStock {key: pcs}
'use strict';
const { onRequest, onCall } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { FieldPath } = require('firebase-admin/firestore');

const PAGE_MAX = 500;
const PER_MIN = 20;
const COLS = { orders: 'orders', customers: 'customers', items: 'catalogItems' };
const LOG_COL = 'mirrorLog';

module.exports = function makeMirror(db, core, requireAdmin){
  const str = (v, max)=>v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200);
  const num = v=>{ const n = Number(v); return isFinite(n) ? n : 0; };
  const has = v=>v !== undefined && v !== null && v !== '';
  const pick = (o, keys)=>{ const r = {}; for(const k of keys) if(has(o[k])) r[k] = o[k]; return r; };
  const statusRef = ()=>db.collection(core.COL.meta).doc('status');

  // ---------------------------------------------------------------- shapes (allow-list only)
  function orderOut(id, o){
    const pay = o.billPay || {}, done = o.billDone || {}, pp = pay.party || {};
    const payItems = Array.isArray(pay.items) ? pay.items : [];
    const items = (Array.isArray(o.items) ? o.items : []).filter(it=>it && !it.cancelled && num(it.qty) > 0).map(it=>{
      const key = str(it.key, 160), pi = payItems.find(x=>x && str(x.sku, 160) === key) || {};
      return pick({ key, sku: key, name: str(it.name || pi.name, 120), size: str(it.size || pi.size, 40), category: str(pi.category, 80),
        qty: Math.round(num(it.qty)), caseSize: Math.round(num(pi.caseSize)) || undefined, mrp: num(has(it.mrp) ? it.mrp : pi.mrp) || undefined,
        batch: str(pi.batch, 40) }, ['key', 'sku', 'name', 'size', 'category', 'qty', 'caseSize', 'mrp', 'batch']);
    });
    const bill = k=>done[k] ? pick({ no: str(done[k].no, 60), at: num(done[k].at) || undefined, total: has(done[k].total) ? num(done[k].total) : undefined }, ['no', 'at', 'total']) : undefined;
    const party = pick({ name: str(pp.name || o.customerName, 120), city: str(pp.city || o.customerCity, 80), gstin: str(pp.gstin, 20).toUpperCase(),
      address: str(pp.address, 300), phone: str(pp.phone, 40), transport: str(pp.transport || o.transportName, 80) },
      ['name', 'city', 'gstin', 'address', 'phone', 'transport']);
    return pick({
      id, orderNo: str(o.orderNumber, 40), status: str(o.status, 20),
      createdAt: num(o.createdAt) || undefined, acceptedAt: num(o.acceptedAt) || undefined,
      packedAt: num(o.packedAt) || undefined, dispatchedAt: num(o.dispatchedAt || o.processedAt) || undefined,
      dispatchOn: str(o.dispatchOn, 10), stockDeducted: o.stockDeducted === true,
      customerId: str(o.customerId, 120), party, items, note: str(pay.note, 1000), createdBy: str(o.createdBy, 80),
      billDone: (done.challan || done.gst) ? pick({ challan: bill('challan'), gst: bill('gst') }, ['challan', 'gst']) : undefined,
      booked: o.booked === true || undefined
    }, ['id', 'orderNo', 'status', 'createdAt', 'acceptedAt', 'packedAt', 'dispatchedAt', 'dispatchOn', 'stockDeducted',
        'customerId', 'party', 'items', 'note', 'createdBy', 'billDone', 'booked']);
  }
  function customerOut(id, c){
    return pick({ id, name: str(c.name, 120), city: str(c.city, 80), address: str(c.address, 300),
                  gstin: str(c.gstin, 20).toUpperCase(), phone: str(c.phone, 40), transport: str(c.transport, 80),
                  discountPct: has(c.discountPercent) ? num(c.discountPercent) : undefined, category: str(c.category, 60) },
                ['id', 'name', 'city', 'address', 'gstin', 'phone', 'transport', 'discountPct', 'category']);
  }
  function itemOut(id, it){
    return pick({ key: str(it.key || id, 160), name: str(it.name, 120), size: str(it.size, 40), category: str(it.cat || it.rawCat, 80),
                  rawCat: str(it.rawCat, 80), mrp: num(it.mrp) || undefined, caseSize: Math.round(num(it.caseSize)) || undefined,
                  hasFilled: true, active: it.active === false ? false : true },   // every OMS item is filled first, then packed
                ['key', 'name', 'size', 'category', 'rawCat', 'mrp', 'caseSize', 'hasFilled', 'active']);
  }
  const OUT = { orders: orderOut, customers: customerOut, items: itemOut };
  const KIND = { orders: 'orders', customers: 'customers', catalogItems: 'items' };

  // ---------------------------------------------------------------- 1. change register
  // One small doc per OMS doc, overwritten. Written ONLY when something the copy carries changed, so the many
  // writes Office Pro does not care about (ETA every 20 s, bill fields, checklists, ...) cost nothing extra.
  function needsLog(col, id, before, after){
    if(!before || !after) return true;
    const f = OUT[KIND[col]];
    return JSON.stringify(f(id, before)) !== JSON.stringify(f(id, after));
  }
  async function onWrite(col, ev){
    const id = ev.params.id, b = ev.data && ev.data.before, a = ev.data && ev.data.after;
    const before = b && b.exists ? b.data() || {} : null, after = a && a.exists ? a.data() || {} : null;
    if(!before && !after) return null;
    if(!needsLog(col, id, before, after)) return null;
    await db.collection(LOG_COL).doc(col + '_' + id).set({ col, id, at: Date.now(), del: !after });
    return true;
  }
  const logger = col=>onDocumentWritten(col + '/{id}', ev=>onWrite(col, ev));

  // ---------------------------------------------------------------- 2. officeMirror
  async function doStock(body){
    const s = await db.collection('stock').doc('current').get();
    const d = s.exists ? s.data() || {} : {};
    const unwrap = v=>(v && typeof v === 'object' && 'value' in v && Object.keys(v).length <= 2) ? v.value : v;
    const clean = m=>{ const r = {}; if(m && typeof m === 'object') for(const k of Object.keys(m)) r[k] = Math.round(num(m[k])); return r; };
    const out = { ok: true, at: Date.now(), ready: clean(unwrap(d.readyStock)), filled: clean(unwrap(d.filledStock)) };
    if(body && body.withItems === true){   // the catalog costs one read per product: only when asked
      const qs = await db.collection('catalogItems').get();
      out.items = qs.docs.map(x=>itemOut(x.id, x.data() || {}));
    }
    return out;
  }

  async function doFull(body){
    const what = String(body.what || '');
    if(!COLS[what]) return { status: 400, json: { error: '"what" must be orders, customers or items' } };
    const lim = Math.min(PAGE_MAX, Math.max(1, Math.round(num(body.limit)) || PAGE_MAX));
    let q = db.collection(COLS[what]).orderBy(FieldPath.documentId()).limit(lim);
    if(body.after) q = q.startAfter(str(body.after, 200));
    const qs = await q.get();
    const rows = qs.docs.map(d=>OUT[what](d.id, d.data() || {}));
    return { status: 200, json: { ok: true, rows, next: qs.size === lim ? qs.docs[qs.size - 1].id : null } };
  }

  async function doChanges(body){
    const since = num(body.since);
    const lim = Math.min(PAGE_MAX, Math.max(1, Math.round(num(body.limit)) || PAGE_MAX));
    const qs = await db.collection(LOG_COL).where('at', '>', since).orderBy('at').limit(lim).get();
    const out = { ok: true, until: since, more: qs.size === lim, orders: [], customers: [], items: [],
                  deleted: { orders: [], customers: [], items: [] } };
    const want = { orders: [], customers: [], items: [] };
    for(const d of qs.docs){
      const l = d.data() || {}, k = KIND[l.col];
      out.until = Math.max(out.until, num(l.at));
      if(!k || !l.id) continue;
      if(l.del) out.deleted[k].push(String(l.id)); else want[k].push(String(l.id));
    }
    // a full page may cut through entries that share the last `at`: start the next page one ms earlier (an entry may
    // come twice, which is harmless), unless the whole page has one `at` (then moving on is the only way forward)
    if(out.more && qs.size > 1){
      const first = num(qs.docs[0].data().at), last = num(qs.docs[qs.size - 1].data().at);
      if(first !== last) out.until = last - 1;
    }
    for(const k of Object.keys(want)){
      const ids = [...new Set(want[k])];
      for(let i = 0; i < ids.length; i += 100){
        const snaps = await db.getAll(...ids.slice(i, i + 100).map(id=>db.collection(COLS[k]).doc(id)));
        for(const s of snaps){
          if(s.exists) out[k].push(OUT[k](s.id, s.data() || {}));
          else out.deleted[k].push(s.id);
        }
      }
    }
    return out;
  }

  function clientIp(req){
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xf || req.ip || 'unknown';
  }

  async function handle(req, res){
    res.set('Cache-Control', 'no-store');
    if(req.method !== 'POST'){ res.status(405).json({ error: 'POST only' }); return; }
    const ip = clientIp(req);
    try{
      const m = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
      const secret = (await db.collection(core.COL.server).doc('secret').get()).data() || {};
      const okKey = !!(m && secret.mirrorKeyHash && core.safeEq(core.sha256(m[1]), secret.mirrorKeyHash));
      if(!okKey){
        if(await core.overLimit(db, 'badkey|' + ip, 10)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many attempts, wait a minute' }); return; }
        res.status(401).json({ error: 'read key is wrong or was replaced -- make a new one in OMS (More > Document Verification > New read key for Office Pro)' });
        return;
      }
      if(await core.overLimit(db, 'mirror|' + secret.mirrorKeyHash, PER_MIN)){ res.set('Retry-After', '60'); res.status(429).json({ error: 'too many requests, wait a minute' }); return; }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const action = String(body.action || '');
      let r;
      if(action === 'ping') r = { status: 200, json: { ok: true, at: Date.now() } };
      else if(action === 'stock') r = { status: 200, json: await doStock(body) };
      else if(action === 'full') r = await doFull(body);
      else if(action === 'changes') r = { status: 200, json: await doChanges(body) };
      else r = { status: 400, json: { error: 'body must be JSON with "action": "ping", "stock", "full" or "changes"' } };
      const j = r.json || {};
      const n = j.rows ? j.rows.length : j.orders ? j.orders.length + j.customers.length + j.items.length : 0;
      if(r.status === 200) await statusRef().set({ mirror: { at: Date.now(), action, n } }, { merge: true });
      res.status(r.status).json(j);
    }catch(e){
      console.error('officeMirror failed', e);
      res.status(500).json({ error: 'server error, try again' });
    }
  }
  const officeMirror = onRequest(handle);

  // ---------------------------------------------------------------- 3. read key (admin only)
  async function newKey(req){
    const by = await requireAdmin(req);
    const off = !!(req.data && req.data.off);
    const ref = db.collection(core.COL.server).doc('secret'), at = Date.now();
    if(off){
      await ref.set({ mirrorKeyHash: null, mirrorKeyAt: at }, { merge: true });
      await statusRef().set({ mirrorKeySet: false, mirrorKeyBy: by, mirrorKeyAt: at }, { merge: true });
      return { off: true, at };
    }
    const key = 'mapr_' + core.newSyncKey().replace(/^mapv_/, '');   // its own prefix: never mixed up with the sync key
    await ref.set({ mirrorKeyHash: core.sha256(key), mirrorKeyAt: at }, { merge: true });
    await statusRef().set({ mirrorKeySet: true, mirrorKeyBy: by, mirrorKeyAt: at }, { merge: true });
    return { key, at };   // shown once in the admin screen; only the hash is kept
  }
  const mirrorNewKey = onCall(newKey);

  return {
    mirrorOrders: logger('orders'), mirrorCustomers: logger('customers'), mirrorItems: logger('catalogItems'),
    officeMirror, mirrorNewKey, _test: { orderOut, customerOut, itemOut, onWrite, needsLog, doChanges, doFull, doStock, handle, newKey }
  };
};
