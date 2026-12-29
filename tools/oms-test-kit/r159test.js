// Round 159: TV -- a whole order on one card (every item; compact, then 2 columns, then smaller text, per card), Tomorrow / Later
// share their column by need, and the production plan in two boxes (Filling / Packing)
const { openOms } = require('./harness.js');
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,700):''));} };
const FITS = `(()=>{ const r = []; document.querySelectorAll('[data-tv-car]').forEach(vp=>{ const vr = vp.getBoundingClientRect(); vp.querySelectorAll('.tv-tile:not(.tv-clone)').forEach(t=>{ const e = t.querySelector('.tv-eta'); r.push({ car:vp.dataset.tvCar, name:t.querySelector('.tv-th b').textContent, h:t.offsetHeight, vh:vp.clientHeight, fit1:t.classList.contains('tv-fit1'), two:t.classList.contains('tv-2col'), fs:t.style.fontSize, eta: !!e && e.offsetHeight > 0 && (e.offsetTop + e.offsetHeight) <= t.offsetHeight + 1 }); }); }); return r; })()`;
(async()=>{ const o = await openOms(process.argv[2], { viewport:{ width:1920, height:1080 } }); const ev = o.ev;
  await o.ev(`(()=>{ const n=Date.now(), today=localDateKey(n), nx=ppNextWorkingDay(today), lat=ppNextWorkingDay(ppNextWorkingDay(nx));
    __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
    const EX = [['Castor Oil','50 ml',96,'Castor Oil'],['Chameli Oil','50 ml',96,'Jasmine Oil'],['Clove Oil','3 ml',200,'Clove Oil'],['Olife Gold','200mL',48,'Olive Oil'],['Olife Gold','500mL',24,'Olive Oil'],['Rogan Badam','25 ml',120,'Almond Oil'],['Zeytin Green','200mL',48,'Olive Oil'],['Alsi Oil','50 mL',96,'Flaxseed Oil'],['Kalonji Oil','30 ml',120,'Kalonji Oil']];
    EX.forEach(([nm, sz, cs, rc])=>{ const key = nm + '__' + sz; __seed('catalogItems', key, { key, name:nm, size:sz, mrp:100, cat:nm, rawCat:rc, caseSize:cs }); });
    const its = ['Castor Oil__50 ml','Castor Oil__100ml','Chameli Oil__50 ml','Clove Oil__3 ml','Olife Gold__200mL','Olife Gold__500mL','Olife__1L','Rogan Badam__25 ml','Zeytin Green__200mL','Alsi Oil__50 mL','Kalonji Oil__30 ml','Almond Oil__50ml','Mustard Oil__1L','Olife__500ml'].map(k=>{ const i = k.split('__'); const e = EX.find(x=>x[0]+'__'+x[1]===k); return { key:k, name:i[0], size:i[1], caseSize: e ? e[2] : 12 }; });
    const mk = (k, cnt, q)=>its.slice(0, cnt).map((it, j)=>({ key:it.key, name:it.name, size:it.size, qty:(it.caseSize || 12) * (q + (j % 3)) + (j % 4 === 1 ? 5 : 0) }));
    __seed('orders','t1',{ id:'t1', orderNumber:'12182026-001', customerName:'Daryabadi Dawakhana', customerCity:'Mumbai', status:'packed', stockDeducted:true, createdAt:n-864e5, dispatchOn:today, items:mk('t1', 4, 1) });
    __seed('orders','t2',{ id:'t2', orderNumber:'12182026-002', customerName:'Noor Enterprises', customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-2*864e5, dispatchOn:today, items:mk('t2', 9, 1) });
    __seed('orders','n1',{ id:'n1', orderNumber:'12182026-W003', customerName:'Ethical Enterprises', customerCity:'Delhi - Okhla Abul Fazal Enclave', source:'website', status:'processing', stockDeducted:true, createdAt:n-5*3600e3, dispatchOn:nx, items:mk('n1', 12, 1) });
    __seed('orders','n2',{ id:'n2', orderNumber:'12182026-004', customerName:'Raza Oil Mart', customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-2*3600e3, dispatchOn:nx, items:mk('n2', 3, 1) });
    __seed('orders','l1',{ id:'l1', orderNumber:'12182026-001H6', customerName:'Daa Traders', customerCity:'Meerut', status:'processing', stockDeducted:true, createdAt:n-3*3600e3, dispatchOn:lat, items:mk('l1', 2, 10) });
    __seed('stock','current',{ readyStock:{ 'Castor Oil__50 ml':-96, 'Castor Oil__100ml':-149, 'Olife Gold__200mL':-48, 'Rogan Badam__25 ml':-120, 'Zeytin Green__200mL':-291, 'Alsi Oil__50 mL':-16, 'Olife__1L':-12 },
      filledStock:{ 'Zeytin Green__200mL':291, 'Alsi Oil__50 mL':16, 'Castor Oil__100ml':77 },
      rawMaterial:{ 'Castor Oil':200000, 'Olive Oil':1050000, 'Almond Oil':20000, 'Jasmine Oil':60000, 'Flaxseed Oil':100000 },
      lowStock:{ raw:{}, filled:{}, ready:{} }, watchStock:{ raw:{}, filled:{}, ready:{} } });
    for(let i=1;i<=4;i++){ const at = ppAt(localDateKey(n - i*864e5), 10); __seed('activityLog','af'+i,{ id:'af'+i, kind:'filling', key:'Castor Oil__100ml', qty:150, at, byUsername:'f1' }); __seed('activityLog','ap'+i,{ id:'ap'+i, kind:'packaging', key:'Castor Oil__100ml', qty:200, at, byUsername:'p1' }); }
    __seed('activityLog','m1',{ id:'m1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:120, at:n-600e3 });
    __seed('activityLog','m2',{ id:'m2', kind:'packaging', key:'Olife__500ml', itemLabel:'Olife 500ml', qty:96, at:n-1200e3 }); })()`);
  await o.login('tv1'); await o.page.waitForTimeout(2500);
  const T = await ev(FITS);
  const eth = T.find(x=>/Ethical/.test(x.name)), raza = T.find(x=>/Raza/.test(x.name)), daa = T.find(x=>/Daa/.test(x.name));
  ok('12-item order: every item left to do is on its cards, the packed ones as a number (ROUND 206)', await ev(`(()=>{ const R=orderStateRows(S.orders.find(x=>x.id==='n1'), computeFifoShortages()), t=[...document.querySelectorAll('[data-tv-car="ahead"] .tv-tile[data-oid="n1"]:not(.tv-clone)')]; const got=new Set([].concat(...t.map(c=>[...c.querySelectorAll('.tv-si')].map(x=>x.dataset.n)))), left=R.filter(r=>r.st!=='k'), k=R.length-left.length; return left.length > 0 && left.every(r=>got.has(String(r.n))) && t.some(c=>{ const p=c.querySelector('.tv-s3.k .tv-sb b'); return p && parseInt(p.textContent)===k; }); })()`));
  ok('long order: each of its cards fits its box in a readable size', eth && T.filter(x=>/Ethical/.test(x.name)).every(x=>x.h <= x.vh + 1), eth);
  ok('every card fits its box (nothing cut), every dispatch line shows', T.length >= 5 && T.every(x=>x.h <= x.vh + 1 && (x.eta || x.car === 'ahead')), T); // Tomorrow / Later: the list says the day
  ok('short items: in the To fill / To pack block, above the packed ones (ROUND 193)', await ev(`(()=>{ const t=[...document.querySelectorAll('[data-tv-car="ahead"] .tv-tile:not(.tv-clone)')].find(x=>/Ethical/.test(x.textContent)); const s=[...t.querySelectorAll('.tv-s3.f .tv-si, .tv-s3.p .tv-si')], b=[...t.querySelectorAll('.tv-s3')].map(x=>'fpk'.indexOf(x.classList[1])); return s.length > 0 && b.every((v,i)=>!i || b[i-1] < v); })()`));
  ok('a short order is not made smaller than it must be (Today cards keep their size)', T.filter(x=>x.car==='today').every(x=>!x.fs), T.filter(x=>x.car==='today'));
  const fsz = await ev(`(()=>{ const f = n=>{ const t=[...document.querySelectorAll('.tv-c-ahead .tv-tile:not(.tv-clone)')].find(x=>x.textContent.includes(n)); return parseFloat(getComputedStyle(t).fontSize); }; return { eth:f('Ethical'), daa:f('Daa') }; })()`);
  ok('Tomorrow and Later share the column so neither text is tiny (within 1.6x of each other)', fsz.eth > 0 && fsz.daa > 0 && Math.max(fsz.eth, fsz.daa) / Math.min(fsz.eth, fsz.daa) < 1.6, fsz);
  if(SHOT){ await o.page.screenshot({ path: SHOT + '/tv_long.png' }); }
  // plan: two boxes
  const SD = await ev(`(()=>{ const f=document.querySelector('.tv-side .tv-pfill'), p=document.querySelector('.tv-side .tv-ppack'); return { f: f && f.querySelector('h3').innerText, p: p && p.querySelector('h3').innerText, fs: !!(f && f.querySelector('[data-tv-scroll]')), ps: !!(p && p.querySelector('[data-tv-scroll]')), fq:[...(f ? f.querySelectorAll('.tv-q') : [])].map(x=>x.innerText), pq:[...(p ? p.querySelectorAll('.tv-q') : [])].map(x=>x.innerText), short:(document.querySelector('.tv-pshort') || {}).innerText || '' }; })()`);
  ok('production plan: a Filling box and a Packing box, each with its total', /FILLING/i.test(SD.f) && /pc/.test(SD.f) && /PACKING/i.test(SD.p) && /pc/.test(SD.p), SD);
  ok('each box scrolls on its own', SD.fs && SD.ps, SD);
  ok('filling rows in pieces, packing rows in cases + pieces', SD.fq.length > 0 && SD.fq.every(x=>/^\d[\d,]* pc$/.test(x.trim())) && SD.pq.some(x=>/case/.test(x)), SD);
  ok('shortages in the strip below', /short in ready stock/.test(SD.short), SD.short);
  // only Tomorrow has orders: it gets the whole column, and the 12-item card is bigger than before
  await ev(`(()=>{ __db.get('orders').delete('l1'); })()`);
  await ev(`(()=>{ const o = S.orders.find(x=>x.id==='l1'); if(o){ S.orders = S.orders.filter(x=>x.id!=='l1'); } lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(1500);
  const T2 = await ev(FITS); const eth2 = T2.find(x=>/Ethical/.test(x.name));
  ok('Later empty: Tomorrow gets the column; the long card still fits, and is no smaller', eth2 && eth2.h <= eth2.vh + 1 && eth2.vh > eth.vh && (!eth2.fs || parseFloat(eth2.fs) >= 23), { eth, eth2 });
  // perf guard: binding again with nothing changed gives the same layout
  const a1 = await ev(`(()=>{ tvBindCarousels(); return [...document.querySelectorAll('.tv-tile:not(.tv-clone)')].map(t=>t.style.fontSize + '|' + t.className).join(';'); })()`);
  const a2 = await ev(`(()=>{ tvBindCarousels(); return [...document.querySelectorAll('.tv-tile:not(.tv-clone)')].map(t=>t.style.fontSize + '|' + t.className).join(';'); })()`);
  ok('fitting is stable (same result each time)', a1 === a2);
  // languages + build
  const tr = await ev(`(()=>{ const o={}; ['hi','ur'].forEach(l=>{ S.language=l; o[l]=['Filling','Packing', WHATS_NEW.find(e=>e.build==='preview184').items[0].t, WHATS_NEW.find(e=>e.build==='preview184').items[1].t].filter(k=>t(k)===k); }); S.language='en'; return o; })()`);
  ok('Hindi + Urdu for every new text', !tr.hi.length && !tr.ur.length, tr);
  ok('What\'s new: preview184 listed, current build on top, build + meta match', await ev(`WHATS_NEW.some(e=>e.build==='preview184') && APP_BUILD.endsWith(WHATS_NEW[0].build) && document.querySelector('meta[name=app-build]').content===APP_BUILD`));
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`RESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
