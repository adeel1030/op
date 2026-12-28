// ROUND 203 screenshots: node shot203.js FILE OUTPREFIX  -> TV (Classic), plan page and the work list window; a factory whose teams do about a third of the shift
const { openOms } = require('./harness.js');
(async()=>{ const [,, F, out, lang] = process.argv; const old = /preview22[0-7]"/.test((require('fs').readFileSync(F, 'utf8').match(/const APP_BUILD = "[^"]+"/) || [''])[0]);
  const prep = `(()=>{ const td = localDateKey(Date.now()), D = 864e5, n = Date.now(); const rt = {}; ppSizes().forEach(z=>{ rt[z.key] = { f: z.ml <= 100 ? 520 : z.ml <= 200 ? 420 : 200, p: z.ml <= 100 ? 420 : 300 }; });
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planRates:rt });
    const L = [.29,.34,.27,.31,.28,.29].map((x, i)=>({ d:localDateKey(Date.now() - (i + 1) * 864e5), ef:1, ep:1, rf:x, rp:x - .02, ff:1, fp:1, dn:0, fin:1 })).reverse();
    const at = Date.now() - 36e5, B = [...S.orders].filter(o=>o.stockDeducted && ['processing','ready'].includes(o.status)); const p = buildProductionPlan(td), f = p.days[0].fill.filter(r=>r.oids), low = p.days[0].fill.concat(p.days[1].fill, p.days[2].fill).filter(r=>!r.oids);
    const pick = [f[1] || f[0], low[0], f[0]].filter((x, i, a)=>x && a.findIndex(z=>z && z.key === x.key) === i), pk = p.days[0].pack.filter(r=>!r.waitFill).slice(0, 3).reverse();
    window.__p = { planRates:rt, planEffMode:'auto', planDayLog:L${old ? '' : `, dayWork:[{ d:td, at, by:'Adeel', f:pick.map(r=>({ k:r.key, q:Math.min(240, r.qty), a:at })), p:pk.map(r=>({ k:r.key, q:r.qty, a:at })) }]`} };
    return saveMachineSettings(window.__p); })()`;
  for(const [who, w, h, dpr] of [['tv1', 1366, 768, 1], ['a1', 390, 844, 2]]){
    const o = await openOms(F, { viewport:{ width:w, height:h }, dpr, deviceScaleFactor:dpr }), ev = o.ev, pg = o.page;
    await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:23 }))`);
    await ev(require('./demo200.js')(false)); await ev(`saveMachineSettings({ tvPrefs:{ tv1:{ theme:'light', lang:'${lang || 'en'}', at:Date.now(), snd:true } } })`);
    await ev(`(()=>{ const n = Date.now(), D = 864e5, st = __db.get('stock').get('current'), K = [...__db.get('catalogItems').values()], low = {}; const ready = Object.assign({}, st.readyStock);
      K.forEach((c, i)=>{ if(i > 6){ ready[c.key] = 20; low[c.key] = 150; for(let j = 0; j < 5; j++) __seed('orders', 'h' + i + j, { id:'h' + i + j, orderNumber:'H' + i + j, customerName:'Old ' + j, status:'processed', createdAt:n - (j * 5 + 3) * D, processedAt:n - (j * 5 + 2) * D, dispatchedAt:n - (j * 5 + 2) * D, stockDeducted:true, items:[{ key:c.key, name:c.name, size:c.size, qty:900 }] }); } });
      __seed('stock', 'current', Object.assign({}, st, { readyStock:ready, lowStock:{ raw:{}, filled:{}, ready:low } })); })()`);
    await o.login(who); await pg.waitForTimeout(1500); await ev(prep); await pg.waitForTimeout(who === 'tv1' ? 3500 : 600);
    if(who === 'a1'){ await ev(`S.view = 'plan'; S.ppDay = 0; ${lang ? `S.language = '${lang}';` : ''} render()`); await pg.waitForTimeout(500); console.log(await ev(`JSON.stringify((p=>[p.eff, p.totals.map(x=>x.fill), p.totals.map(x=>x.pack)])(buildProductionPlan()))`)); }
    console.log(await ev(`JSON.stringify((p=>[p.eff.f, p.totals[0].fill, p.totals[0].pack, p.days[0].fill.map(r=>(r.told ? '*' : '') + r.item.name + ' ' + r.item.size + ' ' + r.qty)])(tvPlanToday()))`));
    await pg.screenshot({ path:`${out}_${who}.png`, fullPage:false });
    if(who === 'a1' && !old){ await ev(`openWorkList(wlToday())`); await pg.waitForTimeout(400); await pg.screenshot({ path:`${out}_pick.png` }); await ev(`document.querySelector('[data-wl-l="p"]').click()`); await pg.waitForTimeout(300); await pg.screenshot({ path:`${out}_pickp.png` }); }
    if(o.errs.length) console.log('ERRORS', o.errs.slice(0, 3)); await o.b.close(); }
})();
