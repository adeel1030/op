// Round 151: TV control-room look -- shift status, machines strip, % ready, KPI flash, burn-in shift, night screen
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{ const o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); const ev=o.ev;
  await ev(eval(SCEN));
  await ev(`(()=>{ const n=Date.now(); __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
    __seed('activityLog','mf1',{ id:'mf1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:240, method:'m:new', at:n-900e3 });
    localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0 })); })()`);
  await o.login('tv1'); await o.page.waitForTimeout(1500);
  ok('day screen (not night) when the shift is on', await ev(`!!document.querySelector('.tv-kpis') && !document.querySelector('.tv-night')`));
  const sh = await ev(`(document.getElementById('tvShift')||{}).textContent`);
  ok('header shows the shift status', /Shift on · Home time in/.test(sh || ''), sh);
  ok('LIVE label', await ev(`/LIVE/.test(document.querySelector('.tv-livel').textContent)`));
  // shift states at set times
  const st = await ev(`(()=>{ localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13 }));
    const d = ppNextWorkingDay(localDateKey(Date.now())); const at = (h, m)=>{ const x = new Date(d + 'T00:00:00'); x.setHours(h, m || 0, 0, 0); const s = tvShiftState(x); return s.k + '|' + (s.night ? 'N' : '') + '|' + s.txt; };
    const r = [at(8), at(8,45), at(10), at(13,30), at(15), at(18,10), at(19), at(8,29), at(8,31), at(18,29), at(18,31)];
    localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0 })); return r; })()`);
  ok('8:00 = before shift, night screen', /^pre\|N\|Shift starts at 9:00 AM/.test(st[0]), st);
  ok('8:45 = before shift, full screen', /^pre\|\|/.test(st[1]), st);
  ok('10:00 = lunch in 3 h', /^on\|\|Shift on · Lunch in 3 h$/.test(st[2]), st);
  ok('1:30 PM = lunch break, work again at 2:00 PM', /^lunch\|\|Lunch break · work again at 2:00 PM/.test(st[3]), st);
  ok('3:00 PM = home time in 3 h', /^on\|\|Shift on · Home time in 3 h$/.test(st[4]), st);
  ok('6:10 PM = shift over, still the full screen', /^over\|\|/.test(st[5]), st);
  ok('7:00 PM = night screen', /^over\|N\|/.test(st[6]), st);
  ok('8:29 AM = still night (30 min before the shift)', /^pre\|N\|/.test(st[7]), st);
  ok('8:31 AM = full screen', /^pre\|\|/.test(st[8]), st);
  ok('6:29 PM = still full screen (30 min after the shift)', /^over\|\|/.test(st[9]), st);
  ok('6:31 PM = night screen', /^over\|N\|/.test(st[10]), st);
  // machines strip
  await ev(`saveMachineSettings({ machineDown:{ pneu:{ at:Date.now(), note:'belt' } } })`); await o.page.waitForTimeout(1800);
  ok('no machines strip on the TV (ROUND 153)', await ev(`!document.querySelector('.tv-mach')`));
  ok('"Made today" line takes the full width', await ev(`(()=>{ const m=document.querySelector('.tv-foot .tv-made'), tv=document.querySelector('#root > .tv'); return m.getBoundingClientRect().width > tv.getBoundingClientRect().width * 0.95; })()`));
  // % ready on tiles
  const pc = await ev(`[...document.querySelectorAll('.tv-tile .tv-sb')].map(x=>x.textContent.trim())`);
  ok('order tiles show how much is ready (ROUND 193: count per state, in place of the %)', pc.length > 0 && pc.every(x=>/^(\d+ items)?\s*(To fill|To pack|Packed|Dispatched)$/.test(x)), pc);
  // KPI flash
  await ev(`__seed('activityLog','mf2',{ id:'mf2', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:12, at:Date.now(), method:'m:new' })`); await o.page.waitForTimeout(2500);
  ok('changed number flashes once (Filled today)', await ev(`!!document.querySelector('.tv-kpi.k-fill.tv-kflash')`));
  ok('unchanged numbers do not flash', await ev(`!document.querySelector('.tv-kpi.k-late.tv-kflash')`));
  ok('burn-in shift: the picture is moved by a few pixels', await ev(`/translate\\((-?\\d+)px, (-?\\d+)px\\)/.test(document.querySelector('#root > .tv').style.transform)`));
  // night screen + tap to wake
  const night = await ev(`(()=>{ const n = new Date(), h = n.getHours() + n.getMinutes() / 60; if(h < 1) return 'skip';
    localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:Math.max(0.5, Math.floor((h - 0.5) * 2) / 2), planBreakMin:0 })); lastRenderedHtml = null; render(); return 'set'; })()`);
  if(night === 'set'){
    await o.page.waitForTimeout(400);
    ok('night screen after the shift', await ev(`!!document.querySelector('#root > .tv-night') && !!document.getElementById('tvClock').textContent && /Shift over/i.test(document.querySelector('.tv-night').innerText)`));
    ok('night screen shows next shift + tomorrow plan', await ev(`/Next shift/.test(document.querySelector('.tv-night').innerText) && document.querySelectorAll('.tvx-box').length >= 1`));
    await o.page.mouse.click(640, 400); await o.page.waitForTimeout(700);
    ok('a tap shows the full TV again', await ev(`!document.querySelector('.tv-night') && !!document.querySelector('.tv-kpis')`));
  } else console.log('  (night check skipped just after midnight)');
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
