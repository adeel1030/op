// ROUND 172 screenshots: node shot172.js FILE OUTPREFIX  (the owner's case: approved day, Pneumatic full with a 500 ml
// order + batch, then a new 1 L order due that day -> filling list of that day). Works on older builds (old vs new).
const { openOms } = require('./harness.js'); const fs = require('fs');
const src = fs.readFileSync(__dirname + '/r172test.js', 'utf8');
const SETUP = eval('(' + src.match(/const SETUP = (\(orders, extra\)=>`[\s\S]*?`);/)[1] + ')');
(async()=>{ const F = process.argv[2], OUT = process.argv[3]; const o = await openOms(F, { dpr:2, viewport:{ width:390, height:844 } }); const ev = o.ev;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:0, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0 }))`);
  await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(SETUP(`[O('Olife__500ml', 300, 0, 4)]`));
  await ev(`(()=>{ const nx = ppNextWorkingDay(localDateKey(Date.now())); const pins = [{ day:nx, rows:[{ k:'Olife__500ml', q:300, v:'m:pneu', b:0, t:0 }, { k:'Olife__500ml', q:450, v:'m:pneu', b:1, t:0 }], off:[], ok:{ at:Date.now() - 1000, by:'a1', auto:true } }];
    S.attendanceSettings = Object.assign({}, S.attendanceSettings, { planPins: pins }); })()`);
  await ev(`saveMachineSettings(Object.assign({}, S.attendanceSettings))`); await o.page.waitForTimeout(300);
  await ev(`(()=>{ const n = Date.now(), nx = ppNextWorkingDay(localDateKey(n)); S.orders.push({ id:'new1', orderNumber:'N1', customerName:'Gee Emm Trading', status:'processing', stockDeducted:true, createdAt:n, dispatchOn:nx, items:[{ key:'Olife__1L', name:findItem('Olife__1L').name, size:findItem('Olife__1L').size, qty:120 }] }); S.readyStock['Olife__1L'] = -120; _ppMemo = { key:null }; S.view='plan'; S.ppDay=0; lastRenderedHtml = null; render(); })()`);
  await o.page.waitForTimeout(600);
  await ev(`(()=>{ const c = [...document.querySelectorAll('.prp-lane')]; c.forEach((x,i)=>x.setAttribute('data-sh', i)); })()`);
  const h = await o.page.$('.prp-lane[data-sh="0"]'); if(h){ await h.scrollIntoViewIfNeeded(); await o.page.waitForTimeout(150); await h.screenshot({ path: OUT + '_fill.png' }); } else console.log('missing lane');
  console.log('errs', o.errs.filter(e=>!/not-found/.test(e))); await o.b.close();
})();
