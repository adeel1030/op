// ROUND 197: the order tile names the transport once: before dispatch the party's usual one (top line), after dispatch only the one the goods
// went by (Dispatch line). TZ=Asia/Kolkata OMS_NOW=2026-12-21T12:12:00 node r197test.js ../../index.html
const { openOms } = require('./harness.js'); const F = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i)=>{ if(c){ pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (i !== undefined ? ' -- ' + JSON.stringify(i).slice(0, 500) : '')); } };
(async()=>{
  const o = await openOms(F, { viewport:{ width:390, height:900 } }), ev = o.ev;
  await ev(require('./demo192.js')); await o.login('a1'); await o.page.waitForTimeout(800);
  await ev(`(()=>{ const old = liveCustomerFor, c = { id:'cT', name:'Sagar Agency', city:'Agra', transport:'Shree Transport' }; liveCustomerFor = x=>x.customerId === 'cT' ? c : old(x);
    window.__tile = (st, x)=>{ const n = Date.now(), d = document.createElement('div'); d.innerHTML = renderOrderTile(Object.assign({ id:'T1', orderNumber:'T1', customerId:'cT', customerName:'Sagar Agency', customerCity:'Agra', status:st, stockDeducted:true, createdAt:n - 4 * 864e5,
      items:[{ key:'Olive Oil__500ml', name:'Olive Oil', size:'500ml', qty:48 }] }, st === 'processed' ? { dispatchedAt:n - 36e5, processedAt:n - 36e5 } : {}, x || {}), st === 'processed');
      const top = d.querySelector('.ot-sub').textContent, line = ([...d.querySelectorAll('.ot-meta')].find(e=>/Dispatch/.test(e.textContent) && !e.classList.contains('ot-detail')) || { textContent:'' }).textContent; return { top, line }; }; })()`);
  const T = (st, x)=>ev(`__tile('${st}', ${JSON.stringify(x || {})})`);
  for(const st of ['pending','processing','ready','packed']){ const r = await T(st); ok(st + ': top line keeps city, usual transport and date', /Agra/.test(r.top) && /Shree Transport/.test(r.top) && /17\/12\/2026/.test(r.top), r); }
  let r = await T('processed', { transportName:'Shree Transport', totalCases:4 });
  ok('dispatched: transport only on the Dispatch line, city and date stay on top', !/Shree/.test(r.top) && /Agra/.test(r.top) && /17\/12\/2026/.test(r.top) && /4 Cases By Shree Transport On 21\/12\/2026/.test(r.line), r);
  ok('dispatched: no separator left hanging', !/·\s*·|^\s*·|·\s*$/.test(r.top), r.top);
  r = await T('processed', { transportName:'VRL Logistics', totalCases:4 }); ok('sent by another transport: only that one is named', !/Shree/.test(r.top + r.line) && /VRL Logistics/.test(r.line), r);
  r = await T('processed'); ok('dispatched with no transport recorded: the usual one stays on top', /Shree Transport/.test(r.top), r);
  ok("What's new has preview222 with hi + ur, build and meta match", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview222'); return !!e && e.items.every(i=>I18N.hi[i.t] && I18N.ur[i.t] && !!oi(i.ico)) && APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name="app-build"]').content === APP_BUILD; })()`));
  ok('no page errors', o.errs.length === 0, o.errs); await o.b.close(); console.log(`RESULT ${pass} passed, ${fail} failed`);
})();
