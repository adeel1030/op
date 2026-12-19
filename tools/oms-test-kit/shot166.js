// ROUND 166 screenshots: node shot166.js FILE OUTPREFIX  (plan: May be late card + transport note, pending order card, rules)
// Works on older builds too (for old vs new): missing parts are just not there.
const { openOms } = require('./harness.js'); const fs = require('fs');
const SEED = eval('(' + fs.readFileSync(__dirname + '/r166test.js', 'utf8').match(/const SEED = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
(async()=>{ const F = process.argv[2], OUT = process.argv[3]; const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planSameDayHour:24, planShiftStart:0, planShiftEnd:23.5, planBreakMin:0, planLunchAt:12, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SEED()); await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const n = new Date(), h = Math.ceil((n.getHours() + n.getMinutes() / 60 + 0.5) * 2) / 2; S.attendanceSettings.planDispatchCut = Math.min(23.5, h); _ppMemo = { key:null }; S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(500);
  const shot = async (sel, name)=>{ const h = await o.page.$(sel); if(!h){ console.log('missing', sel); return; } await h.scrollIntoViewIfNeeded(); await o.page.waitForTimeout(150); await h.screenshot({ path: OUT + '_' + name + '.png' }); };
  await o.page.screenshot({ path: OUT + '_plan.png' });
  await shot('.prp-late', 'late');
  await ev(`(()=>{ const c = [...document.querySelectorAll('.prp-lane')]; c.forEach((x,i)=>x.setAttribute('data-sh', i)); })()`);
  await shot('.prp-lane[data-sh="1"]', 'pack');
  await ev(`(()=>{ S.view='home'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(400);
  await o.page.screenshot({ path: OUT + '_home.png' });
  // pending order
  const D2 = await ev(SEED(`{ planDispatchCut:23.5 }`));
  await ev(`(()=>{ const n = Date.now(), wd = ${JSON.stringify(D2.wd)}; const it = findItem('Castor Oil__100ml');
    S.orders = [ { id:'p1', orderNumber:'P1', customerName:'New Party', status:'pending', stockDeducted:false, createdAt:n - 48 * 3600e3, items:[{ key:it.key, name:it.name, size:it.size, qty:2800 }] },
      { id:'k1', orderNumber:'K1', customerName:'Kept Party', status:'processing', stockDeducted:true, createdAt:n - 3600e3, dispatchOn:wd[2], items:[{ key:'Castor Oil__200ml', name:'Castor Oil', size:'200ml', qty:200 }] } ];
    S.readyStock = { 'Castor Oil__100ml':0, 'Castor Oil__200ml':-200 }; _ppMemo = { key:null }; S.view='orders'; lastRenderedHtml = null; render(); })()`); await o.page.waitForTimeout(600);
  await ev(`(()=>{ const w = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT); let n, c = null; while((n = w.nextNode())){ if(/New Party/.test(n.nodeValue)){ c = n.parentElement; break; } } while(c && c.offsetHeight < 140) c = c.parentElement; if(c) c.setAttribute('data-sh', 'p1'); })()`);
  await shot('[data-sh="p1"]', 'pending');
  await ev(`(()=>{ S.view='plan'; lastRenderedHtml = null; render(); openPlanTool('rules'); })()`); await o.page.waitForTimeout(400);
  await ev(`(()=>{ const el = document.getElementById('prCut'); if(el){ el.closest('.prp-rcap').setAttribute('data-sh', 'r'); } })()`);
  await shot('[data-sh="r"]', 'rules');
  console.log('errs', o.errs); await o.b.close();
})();
