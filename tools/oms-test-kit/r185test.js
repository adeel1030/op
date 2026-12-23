// Round 185: the TV order card shows "GST Invoice: <no>" (green, under the order) once billDone.gst is made; never the Challan.
// node r185test.js FILE
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,600):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { viewport:{ width:1366, height:768 } }); const ev = o.ev, pg = o.page;
  await ev(eval(SCEN));
  await ev(`(()=>{ const n = Date.now(); __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
    __seed('orders','g1',{ id:'g1', orderNumber:'2001', customerName:'Daa Traders', customerCity:'Agra', status:'packed', stockDeducted:true, createdAt:n-864e5, dispatchOn:localDateKey(n), items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:12 }], billDone:{ challan:{ no:'C-45', at:n, rev:1 }, gst:{ no:'G-1287', at:n, rev:1 } } });
    __seed('orders','g2',{ id:'g2', orderNumber:'2002', customerName:'Raza Oil Mart', customerCity:'Agra', status:'ready', stockDeducted:true, createdAt:n-864e5, dispatchOn:localDateKey(n), items:[{ key:'Olife__1L', name:'Olife', size:'1L', qty:12 }], billDone:{ challan:{ no:'C-46', at:n, rev:1 } } }); })()`);
  await o.login('tv1'); await pg.waitForTimeout(2500);
  ok('build is preview210 or later (APP_BUILD and meta)', await ev(`Number((/preview(\\d+)$/.exec(APP_BUILD) || [])[1]) >= 210 && document.querySelector('meta[name=app-build]').content === APP_BUILD`));
  ok("What's new has a preview210 entry with hi + ur text", await ev(`(()=>{ const e = WHATS_NEW.find(x=>x.build === 'preview210'); if(!e) return false; return e.items.every(i=>{ S.language='hi'; const h = t(i.t); S.language='ur'; const u = t(i.t); S.language='en'; return h !== i.t && u !== i.t; }); })()`));
  ok('TV is on', await ev(`tvModeActive() && !!document.querySelector('.tv-tile')`));
  const tile = name => ev(`(()=>{ const t = [...document.querySelectorAll('.tv-tile')].find(x=>x.querySelector('.tv-th b') && x.querySelector('.tv-th b').innerText === '${name}'); return t ? { gst: t.querySelector('.tv-gst') ? t.querySelector('.tv-gst').innerText : null, last: t.lastElementChild.className } : null; })()`);
  const g1 = await tile('Daa Traders');
  ok('GST made: green line "GST Invoice: G-1287" at the bottom of the card', g1 && /GST Invoice: G-1287/.test(g1.gst) && g1.last === 'tv-gst', g1);
  const g2 = await tile('Raza Oil Mart');
  ok('Challan only: no line (the Challan is never shown)', g2 && g2.gst === null, g2);
  ok('helper: nothing without billDone.gst.no', await ev(`tvGstHtml({}) === '' && tvGstHtml({ billDone:{ gst:{} } }) === '' && tvGstHtml(null) === ''`));
  // the GST bill arrives while the TV is on: the card updates, no new listener
  const L0 = await ev(`__dbStats.listens`);
  await ev(`(()=>{ const d = JSON.parse(JSON.stringify(__db.get('orders').get('g2'))); d.billDone.gst = { no:'G-1290', at:Date.now(), rev:1 }; __seed('orders','g2', d); })()`); await pg.waitForTimeout(2500);
  const g2b = await tile('Raza Oil Mart');
  ok('GST bill made later: the card shows it (no new listener)', g2b && /G-1290/.test(g2b.gst) && (await ev(`__dbStats.listens`)) === L0, { g2b, L0, L1: await ev(`__dbStats.listens`) });
  ok('line is green (dark theme)', await ev(`(()=>{ const e = document.querySelector('.tv-gst'); const c = getComputedStyle(e); return /rgba?\\(127, 240, 174/.test(c.color) && c.borderStyle === 'solid'; })()`));
  ok('Hindi / Urdu', await ev(`(()=>{ S.language='hi'; const h = t('GST Invoice'); S.language='ur'; const u = t('GST Invoice'); S.language='en'; return h !== 'GST Invoice' && u !== 'GST Invoice'; })()`));
  ok('no page errors', o.errs.length === 0, o.errs);
  console.log(`RESULT ${pass}/${pass+fail}`); await o.b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
