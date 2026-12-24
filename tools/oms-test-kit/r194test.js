// Round 194: goods go to the order that leaves first (dispatchOn, else etaDay), the plan in the same order, a team without order work
// makes fast-moving stock (planIdleFast), TV: names as on the bottle, what can be packed now apart from what comes after filling.
// node r194test.js FILE
const { openOms } = require('./harness.js'); const fs = require('fs');
const SETUP = eval('(' + fs.readFileSync(__dirname + '/r156test.js', 'utf8').match(/const SETUP = (\(extra\)=>`[\s\S]*?`);/)[1] + ')');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,900):''));} };
(async()=>{ const o = await openOms(process.argv[2]); const ev=o.ev, pg=o.page;
  await ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planSwitchHour:24, planShiftStart:9, planShiftEnd:18, planBreakMin:60, planLunchAt:13, planRestMin:0, planRegOrders:0 }))`);
  await o.login('a1'); await pg.waitForTimeout(300);
  await ev(SETUP(`{ planPins:[], planEffMode:'off', planIdleFast:true }`));
  ok('build is preview219 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 219 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok('planIdleFast: on by default, shared setting', await ev(`PLAN_DEFAULTS.planIdleFast === true && planRules().planIdleFast === true && PLAN_KEYS.includes('planIdleFast')`));
  await ev(`(()=>{ const W = [localDateKey(Date.now())]; while(W.length < 12) W.push(ppNextWorkingDay(W[W.length - 1])); const base = S.orders.filter(x=>x.status === 'processed');
    window.T = { W, base,
      reset(){ S.orders = base.slice(); S.lowStock = { raw:{}, filled:{}, ready:{} }; S.readyStock = {}; S.filledStock = {}; S.activityLog = []; S.attendanceSettings.planPins = []; S.attendanceSettings.planOrderFirst = true; S.attendanceSettings.planIdleFast = true; S.rawMaterial = { 'Castor Oil':1e8, 'Almond Oil':1e8, 'Mustard Oil':1e8, 'Olive Oil':1e8 }; },
      O(k, q, d, x){ const n = S.orders.length; const od = Object.assign({ id:'n' + n, orderNumber:'N' + n, customerName:'Party N' + n, status:'processing', stockDeducted:true, createdAt:Date.now() - 36e5 + n, dispatchOn:d == null ? null : W[d], items:[{ key:k, name:findItem(k).name, size:findItem(k).size, qty:q }] }, x || {}); if(od.stockDeducted) S.readyStock[k] = (S.readyStock[k] || 0) - q; S.orders.push(od); return od.id; },
      run(x){ Object.assign(S.attendanceSettings, x || {}); _ppMemo = { key:null }; _ppSalesMemo = { key:null, val:null }; return buildProductionPlan(W[0]); },
      f(l){ return l.map(r=>({ k:r.key, q:r.qty, v:r.via || '', o:!!r.oids, i:r.idleQ || 0, h:Math.round((r.hours || 0) * 100) / 100, a:r.slot ? r.slot.from : 0, b:r.slot ? r.slot.to : 0, cls:r.cls })); },
      short(){ const m = computeFifoShortages(), out = {}; S.orders.forEach(z=>{ if(z.stockDeducted && z.status !== 'processed') out[z.id] = z.items.reduce((s, i)=>s + (m.get(z.id + '::' + i.key) || 0), 0); }); return out; } }; })()`);
  // 1. who gets the goods
  const K = 'Castor Oil__100ml', al = js=>ev(`(()=>{ T.reset(); S.readyStock['${K}'] = 100; ${js}; return T.short(); })()`);
  const v = x=>Object.values(x);
  ok('100 pc: a big order for tomorrow gets it before a small one for day 5', String(v(await al(`T.O('${K}', 20, 5); T.O('${K}', 100, 1);`))) === '20,0');
  ok('no planned day: the expected day counts', String(v(await al(`T.O('${K}', 100, 6); T.O('${K}', 100, null, { etaDay:T.W[3] });`))) === '100,0');
  ok('an expected day never beats an order planned for today or tomorrow', String(v(await al(`T.O('${K}', 100, null, { etaDay:T.W[0] }); T.O('${K}', 100, 1);`))) === '100,0');
  ok('the same day: the planned order first, then the older one', String(v(await al(`T.O('${K}', 100, null, { etaDay:T.W[2] }); T.O('${K}', 100, 2);`))) === '100,0' && String(v(await al(`T.O('${K}', 100, 2); T.O('${K}', 60, 2);`))) === '0,60');
  ok('a late order is first of all', String(v(await al(`T.O('${K}', 100, 0); T.O('${K}', 100, 0, { dispatchOn:'2020-01-01' });`))) === '100,0');
  ok('Ready to dispatch keeps its goods; an order whose packing has started too', String(v(await al(`T.O('${K}', 100, 0); T.O('${K}', 100, 5, { status:'packed' });`))) === '100,0' && String(v(await al(`T.O('${K}', 100, 0); T.O('${K}', 100, 5, { status:'ready', packChecked:[{ k:'${K}', q:100 }] });`))) === '100,0');
  ok('In packing, nothing packed yet: gives way to the earlier order; on hold: last', String(v(await al(`T.O('${K}', 100, 0); T.O('${K}', 100, 5, { status:'ready' });`))) === '0,100' && String(v(await al(`T.O('${K}', 100, 0, { status:'hold' }); T.O('${K}', 100, 5);`))) === '100,0');
  ok('the admin changes the day: the goods move at once', await ev(`(()=>{ T.reset(); S.readyStock['${K}'] = 100; const a = T.O('${K}', 100, 2), b = T.O('${K}', 100, 4); const x = T.short(); S.orders.find(z=>z.id === b).dispatchOn = T.W[1]; const y = T.short(); return x[a] === 0 && x[b] === 100 && y[a] === 100 && y[b] === 0; })()`));
  // 2. random: allocation and plan agree, and the expected days settle
  const R = await ev(`(()=>{ let sd = 11; const rnd = ()=>(sd = (sd * 48271) % 2147483647) / 2147483647, ri = (a, b)=>a + Math.floor(rnd() * (b - a + 1)), KS = ['Castor Oil__100ml','Almond Oil__50ml','Castor Oil__200ml','Mustard Oil__1L','Olife__500ml','Olife__1L'], pick = ()=>KS[ri(0, 5)];
    const res = { n:0, wrong:[], fillWrong:[], unsettled:[], rounds:0, later:[], over:[], twice:[], oil:[], idleRows:0, stockFirst:0, sum:[0, 0] };
    for(let t = 0; t < 150; t++){ T.reset(); KS.forEach(k=>{ S.readyStock[k] = ri(0, 8) * 24; S.filledStock[k] = ri(0, 5) * 24; }); if(rnd() < .4) S.rawMaterial['Castor Oil'] = ri(0, 60) * 1000;
      const no = ri(1, 7); for(let i = 0; i < no; i++) T.O(pick(), ri(1, 12) * 24, rnd() < .35 ? null : ri(0, 7));
      const GO = orderGoRanker(), sh = computeFifoShortages();
      KS.forEach(k=>{ const l = S.orders.filter(z=>z.status === 'processing' && z.items[0].key === k).sort(GO.cmp); let was = false; l.forEach(z=>{ const s = sh.get(z.id + '::' + k) || 0; if(was && s < z.items[0].qty) res.wrong.push([t, z.id]); if(s > 0) was = true; }); });
      const off = T.run({ planIdleFast:false }), on = T.run({ planIdleFast:true }); res.n++;
      off.readyIdx.forEach((x, id)=>{ const y = on.readyIdx.get(id); res.sum[0] += x; res.sum[1] += y; if(y > x) res.later.push([t, id, x, y]); });
      [0, 1].forEach(d=>['fill', 'pack'].forEach(l=>{ const rows = on.days[d][l], seen = {}; rows.forEach(r=>{ if(seen[r.key]) res.twice.push([t, d, l, r.key]); seen[r.key] = 1; res.idleRows += r.idleQ > 0 ? 1 : 0; }); const team = rows.filter(r=>!['m:auto', 'm:pneu'].includes(r.via)), h = team.reduce((s, r)=>s + (r.hours || 0), 0), cap = d ? 8 : on.hoursAvail[0]; if(h > cap + 0.35) res.over.push([t, d, l, h, cap]); if(l === 'fill'){ let s = 0; team.forEach(r=>{ if(!r.oids) s = 1; else if(s) res.stockFirst++; }); } }));
      // free-time stock only from oil in the tank that no order needs
      ['Castor Oil'].forEach(c=>{ let i = 0, w = 0; [0, 1].forEach(d=>on.days[d].fill.forEach(r=>{ if(r.item.rawCat !== c) return; const ml = r.qty * r.item.ml; if(r.idleQ > 0) i += ml; else w += ml; })); on.days[2].fill.forEach(r=>{ if(r.item.rawCat === c) w += r.qty * r.item.ml; }); if(i > 0 && i + w > S.rawMaterial[c]) res.oil.push([t, i, w, S.rawMaterial[c]]); });
      // the expected day is worked out again and again as on the admin's phone: it must come to rest
      let k = 0, ch = 1; for(; k < 12 && ch; k++){ ch = 0; _ppMemo = { key:null }; const E = S.orders.filter(z=>z.status === 'processing').map(z=>[z, orderDispatchEstimate(z)]); E.forEach(([z, e])=>{ const w = e && e.day || null; if((z.etaDay || null) !== w){ z.etaDay = w; ch++; } }); S.orders = S.orders.slice(); }
      res.rounds = Math.max(res.rounds, k); if(ch) res.unsettled.push(t); }
    return res; })()`);
  console.log('   ', JSON.stringify({ n:R.n, idleRows:R.idleRows, rounds:R.rounds, sum:R.sum, later:R.later.length }));
  ok(R.n + ' random days: a later order never has goods while an earlier one is short', !R.wrong.length, R.wrong.slice(0, 6));
  ok('the expected days come to rest (no order goes back and forth)', !R.unsettled.length, R.unsettled);
  ok('free-time stock makes no order later', !R.later.length && R.idleRows > 50, R.later.slice(0, 8));
  ok('no shift runs over, no item twice a day, no stock before an order', !R.over.length && !R.twice.length && !R.stockFirst, { o:R.over.slice(0, 5), t:R.twice.slice(0, 5), s:R.stockFirst });
  ok('free-time stock takes no oil that orders need', !R.oil.length, R.oil.slice(0, 5));
  // 3. a team without work
  const E0 = await ev(`(()=>{ T.reset(); const a = T.run({ planIdleFast:false }), b = T.run({ planIdleFast:true }), s = ppSalesList(); return { a:T.f(a.days[0].fill), b:T.f(b.days[0].fill), b1:T.f(b.days[1].fill), m:b.dayMach.slice(0, 4), s:s.map(x=>[x.key, x.cls, x.eff]), free:b.free, cs:b.days[0].fill.every(r=>!r.item.caseSize || r.qty % r.item.caseSize === 0) }; })()`);
  ok('no order: off = nothing to fill, on = stock, fast seller first, whole cases', E0.a.length === 0 && E0.b.length > 0 && E0.b.every(r=>r.i === r.q) && E0.cs && !E0.b.some(r=>r.cls === 'slow'), E0);
  ok('the day still counts as free for the work factor', E0.free.f > 0.95, E0.free);
  const E1 = await ev(`(()=>{ T.reset(); T.O('Almond Oil__50ml', 200, 1); const p = T.run(); return { d:T.f(p.days[0].fill), tag:ppTagsHtml(p.days[0].fill.find(r=>r.idleQ > 0), 'fill'), pin:ppRowPin(p.days[0].fill.find(r=>r.idleQ > 0), T.W[0]), why:ppWhyHtml(p.days[0].fill.find(r=>r.idleQ > 0), 'fill', p, 0) }; })()`);
  ok('an order first, then the free-time stock; tag, Why? and pin say so', E1.d[0].o && E1.d.some(r=>r.i) && /Free time/.test(E1.tag) && !/Low stock/.test(E1.tag) && E1.pin.b === 1 && E1.pin.i === 1 && /no order work left/.test(E1.why), E1);
  const E2 = await ev(`(()=>{ T.reset(); S.filledStock['Castor Oil__100ml'] = 400; S.filledStock['Almond Oil__50ml'] = 200; const a = T.run({ planIdleFast:false }), b = T.run({ planIdleFast:true }); return { a:T.f(a.days[0].pack), b:T.f(b.days[0].pack) }; })()`);
  ok('packers without work pack the filled shelf', E2.a.length === 0 && E2.b.length > 0 && E2.b.every(r=>r.i === r.q), E2);
  const E3 = await ev(`(()=>{ T.reset(); const P = okd=>{ S.attendanceSettings.planPins = [{ day:T.W[0], at:Date.now() - 1000, ok:{ at:Date.now() - 1000, by:'A' }, rows:okd }]; return T.f(T.run().days[0].fill); }; return { a:P([{ k:'Castor Oil__100ml', q:48, v:'', b:1, t:0 }]), b:P([]) }; })()`);
  ok('an approved day with rows is left as it is; with nothing left the team gets stock', E3.a.length === 1 && E3.b.length > 0, E3);
  const E4 = await ev(`(()=>{ T.reset(); S.filledStock['Castor Oil__100ml'] = 400; T.O('Almond Oil__50ml', 200, 1); const a = T.f(T.run().days[0].fill); S.attendanceSettings.planPins = [{ day:T.W[0], at:Date.now(), pk:{ at:Date.now(), rows:[{ k:'Almond Oil__50ml' }], off:[] } }]; const b = T.f(T.run().days[0].fill); return { a, b }; })()`);
  ok('an edited packing list does not change the filling', E4.a.length > 1 && JSON.stringify(E4.a) === JSON.stringify(E4.b), E4);
  ok('Planning rules has the switch', await ev(`/id="prIdleFast" checked/.test(ppBulkRulesHtml(planRules()))`));
  // 4. if accepted now: takes its place by its day
  const AC = await ev(`(()=>{ T.reset(); S.readyStock['${K}'] = 3000; const a = T.O('${K}', 3000, 1), b = T.O('${K}', 3000, 0, { status:'pending', stockDeducted:false }); T.run(); _ppAccMemo = { key:null, at:0, map:new Map() }; const r = ppIfAccepted(S.orders.find(z=>z.id === b)); return { day:r.day, d0:T.W[0], hurt:r.hurt.map(x=>x.id), a }; })()`);
  ok('a new order for today would get the shelf before tomorrow\'s order, and the card says who it makes late', AC.day === AC.d0 && AC.hurt.length === 1 && AC.hurt[0] === AC.a, AC);
  // 5. Ready to dispatch with goods that went elsewhere
  const G = await ev(`(async()=>{ T.reset(); S.readyStock['${K}'] = 100; const a = T.O('${K}', 100, 0), b = T.O('${K}', 100, 5, { status:'ready' }); markOrderPacked(b); const x = document.getElementById('appAlertOverlay'), tx = x ? x.textContent : ''; if(x) x.remove(); return { tx, st:S.orders.find(z=>z.id === b).status }; })()`);
  ok('Ready to dispatch asks first when its goods went to an earlier order', /Still short/.test(G.tx) && /100 pc/.test(G.tx) && G.st === 'ready', G);
  ok('no page errors (staff)', o.errs.length === 0, o.errs); await o.b.close();
  // 6. the TV
  const q = await openOms(process.argv[2], { viewport:{ width:1366, height:768 } });
  await q.ev(require('./demo192.js')); await q.ev(`(()=>{ const c = __db.get('stock').get('current'), k = 'Sesame Oil__500ml', o = JSON.parse(JSON.stringify(__db.get('orders').get('a1'))); o.items.find(i=>i.key === k).qty = 96; __seed('orders','a1', o); __seed('stock','current', Object.assign({}, c, { readyStock:Object.assign({}, c.readyStock, { [k]:24 - [...__db.get('orders').values()].reduce((s, x)=>s + (x.stockDeducted && x.status !== 'processed' ? (x.id === 'a1' ? o : x).items.reduce((y, i)=>y + (i.key === k ? i.qty : 0), 0) : 0), 0) }), filledStock:Object.assign({}, c.filledStock, { [k]:24 }) })); })()`);
  await q.ev(`saveMachineSettings({ tvPrefs:{ tv1:{ look:'classic', theme:'dark', size:'n', lang:'hi', snd:false, at:Date.now() } } })`);
  await q.login('tv1'); await q.page.waitForTimeout(2500);
  const C = await q.ev(`(()=>{ const tx = document.querySelector('.tv').textContent, c = document.querySelector('.tv-tile[data-oid="a1"]') || [...document.querySelectorAll('.tv-tile')].find(x=>/Gupta Stores/.test(x.textContent)); return { eng:/Castor Oil/.test(tx) && /500ml/.test(tx), hin:/अरंडी|मिली लीटर/.test(tx), sb:[...c.querySelectorAll('.tv-sb')].map(x=>x.textContent.replace(/\\s+/g, ' ').trim()), row:[...document.querySelectorAll('.tv-ppack .tv-row')].filter(x=>/Sesame Oil 500ml/.test(x.textContent)).map(x=>x.querySelector('.tv-q').textContent) }; })()`);
  ok('Hindi TV: names and sizes as on the bottle, the other words in Hindi', C.eng && !C.hin, C);
  ok('one item: only the word on the plate; more: "11 items"', C.sb[0] === 'भरना है' && C.sb[1] === 'पैक करना है' && /^11 सामान ?पैक हुआ$/.test(C.sb[2]), C.sb);
  ok('packing plan: now and after filling apart', C.row.length === 1 && /^1 केस/.test(C.row[0]) && /\+ \d+ केस भरने के बाद/.test(C.row[0]), C.row);
  ok('no page errors (TV)', q.errs.length === 0, q.errs); await q.b.close();
  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
