// Round 183 screenshot: an order deleted on another device, still on this PC's list, gets the auto Ready write.
// node shot183.js FILE OUT.png
const { openOms } = require('./harness.js');
(async()=>{
  const o = await openOms(process.argv[2], { dpr:2, viewport:{ width:1280, height:646 } }); const ev = o.ev, pg = o.page;
  await o.login('a1'); await pg.waitForTimeout(500);
  await ev(`(()=>{ const n = Date.now(); __seed('orders','g1',{ id:'g1', orderNumber:'N101', customerName:'Daa Traders', customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-864e5, items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:24 }] }); })()`);
  await pg.waitForTimeout(800);
  await ev(`(()=>{ window.showToast = function(msg, isErr){ if(isErr) problemLog('red','error',msg,''); S.toast = { msg, isErr, id: ++toastSeq }; render(); };
    window.__deny = new Set(['g1']); const col = fsDb.collection.bind(fsDb);
    fsDb.collection = function(c){ const r = col(c); if(c !== 'orders') return r; const doc = r.doc.bind(r);
      r.doc = function(id){ const d = doc(id); const set = d.set.bind(d);
        d.set = function(){ if(__deny.has(String(id))) return Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'), { code:'permission-denied' })); return set.apply(null, arguments); }; return d; };
      return r; };
    const keep = S.orders.find(x=>x.id==='g1'); __db.get('orders').delete('g1'); if(!S.orders.some(x=>x.id==='g1')) S.orders.push(keep);
    S.view = 'home'; lastRenderedHtml = null; render();
    const g = S.orders.find(x=>x.id==='g1'); g.status = 'ready'; fsSaveOrderStatusFields(g).catch(()=>{}); saveOrderStageFields(g, { readyAt: Date.now(), readyBy:'Auto' }).catch(()=>{}); })()`);
  await pg.waitForTimeout(1200);
  await pg.screenshot({ path: process.argv[3] });
  await o.b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
