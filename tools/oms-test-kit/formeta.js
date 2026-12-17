const { chromium } = require('playwright');
const FILE = process.argv[2]; const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
const key = off=>{ const d=new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+off); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
async function open(order, qs){
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{ width:390, height:844 }, deviceScaleFactor: SHOT?2:1 }); const errs=[]; p.on('pageerror', e=>errs.push(e.message));
  await p.route('**/*', r=>{ const u=r.request().url(); const j=o=>r.fulfill({ status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(o) });
    if(u.startsWith('file:')) return r.continue();
    if(/formTrack/.test(u)) return /byPhone/.test(u) ? j({ data:{ orders:[ Object.assign({ orderNumber:'1', createdAt:Date.now(), customerName:'Sharma' }, order) ] } }) : j({ data:{ order: Object.assign({ id:'x', orderNumber:'1216-1', createdAt:Date.now()-864e5, customerName:'Sharma Traders', customerCity:'Agra', items:[{ key:'A__1', name:'Castor Oil', size:'100ml', qty:72 }] }, order), readyStock:{} } });
    if(/formCatalog/.test(u)) return j({ data:{ catalogItems:[{ key:'A__1', name:'Castor Oil', size:'100ml', mrp:95, cat:'Oils', caseSize:72 }] } });
    if(/ipapi/.test(u)) return j({}); if(/fonts/.test(u)) return r.fulfill({ status:200, contentType:'text/css', body:'' });
    return r.fulfill({ status:204, body:'' }); });
  await p.goto('file://' + FILE + (qs || '?id=x&d=2026-12-16')); await p.waitForTimeout(1200);
  return { b, p, errs, txt: await p.evaluate(()=>document.body.innerText) };
}
(async()=>{
  let o = await open({ status:'processing', etaDay:key(1), dispatchOn:key(0) });
  ok('tracking: Expected dispatch Tomorrow, planned day under it', /Expected dispatch: Tomorrow\s*Planned dispatch: Today/.test(o.txt), o.txt.slice(0,600));
  if(SHOT) await o.p.screenshot({ path: SHOT + '/form_eta.png' });
  ok('no page errors', o.errs.length===0, o.errs); await o.b.close();
  o = await open({ status:'pending', etaDay:key(2) });
  ok('new order: "(after confirmation)"', /Expected dispatch: .*\(after confirmation\)/.test(o.txt)); await o.b.close();
  o = await open({ status:'hold', etaDay:key(2) });
  ok('on hold: no estimate', !/Expected dispatch/.test(o.txt)); await o.b.close();
  o = await open({ status:'processing', dispatchOn:key(1) });
  ok('no estimate yet: the planned day still shows', /Planned dispatch: Tomorrow/.test(o.txt)); await o.b.close();
  o = await open({ status:'ready', etaDay:key(1) }, '');
  await o.p.evaluate(()=>{ openTrackMode(); trackPhone='9876543210'; searchOrdersByPhone(); }); await o.p.waitForTimeout(600);
  ok('number search list shows the estimate too', /Expected dispatch: Tomorrow/.test(await o.p.evaluate(()=>document.body.innerText))); await o.b.close();
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); process.exit(fail?1:0);
})();
