// Open OMS in Playwright with the fake Firebase, seed a small factory, log in as someone.
const { chromium } = require('playwright'); const STUB = require('./fakedb.js');
const SEED = `(()=>{
  const n = Date.now(); const dk = localDateKey(n);
  window.__alerts=[]; window.__toasts=[]; window.__confirms=[];
  window.showToast = m=>{ __toasts.push(String(m)); };
  const users = [ {id:'a1',username:'a1',name:'Adeel Khan',role:'admin'}, {id:'m1',username:'m1',name:'Rafiq Ahmed',role:'manager'},
    {id:'p1',username:'p1',name:'Bilal Hussain',role:'packaging'}, {id:'f1',username:'f1',name:'Imran Shaikh',role:'filling'}, {id:'s1',username:'s1',name:'Sohail Khan',role:'sales'} ];
  users.forEach(u=>__seed('users', u.id, u));
  const cat = [
    {key:'Olife__1L',name:'Olife',size:'1L',mrp:450,cat:'Olife',rawCat:'Olive Oil',caseSize:12},
    {key:'Olife__500ml',name:'Olife',size:'500ml',mrp:240,cat:'Olife',rawCat:'Olive Oil',caseSize:24},
    {key:'Castor Oil__100ml',name:'Castor Oil',size:'100ml',mrp:95,cat:'Hair Oils',rawCat:'Castor Oil',caseSize:72},
    {key:'Castor Oil__200ml',name:'Castor Oil',size:'200ml',mrp:170,cat:'Hair Oils',rawCat:'Castor Oil',caseSize:48},
    {key:'Almond Oil__50ml',name:'Almond Oil',size:'50ml',mrp:110,cat:'Hair Oils',rawCat:'Almond Oil',caseSize:168},
    {key:'Mustard Oil__1L',name:'Mustard Oil',size:'1L',mrp:210,cat:'Edible',rawCat:'Mustard Oil',caseSize:12},
  ];
  cat.forEach(c=>__seed('catalogItems', c.key, c));
  [{id:'c1',name:'Sharma Traders',city:'Agra',phone:'9876543210',transport:'VRL'},{id:'c2',name:'Gupta Stores',city:'Kanpur',phone:'9123456780',transport:'Om Logistics'},{id:'c3',name:'Verma & Sons',city:'Lucknow',phone:'9988776655',transport:'VRL'},{id:'c4',name:'Khan Medical',city:'Meerut',phone:'9811122233'}].forEach(c=>__seed('customers', c.id, c));
  ['a1','m1','p1','f1','s1'].forEach(u=>__seed('attendance', u+'__'+dk, { id:u+'__'+dk, username:u, name:u, type:'present', timestamp:n-3600e3, markedAt:n-3600e3 }));
})()`;
async function openOms(file, opts){
  opts = opts || {};
  const b = opts.browser || await chromium.launch({ args:['--allow-file-access-from-files'].concat(opts.args || []), executablePath:opts.exe }); // the flag: a file:// page may read its own logo on a canvas (TV glass), as the real site can
  const ctx = await b.newContext({ viewport: opts.viewport || { width:390, height:844 }, deviceScaleFactor: opts.dpr || 1, isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
  // OMS_NOW=2026-12-21T12:00:00 (with TZ=Asia/Kolkata) starts the page clock at that time and lets it run on (the tests
  // depend on the shift / entry window / night screen; this runs them in the day whatever the real clock says)
  if(process.env.OMS_NOW){ await ctx.clock.install({ time: new Date(process.env.OMS_NOW) }); await ctx.clock.resume(); }
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e=>errs.push(e.message));
  // OMS_COV=DIR: V8 function coverage of the page, written to DIR/<test>-<pid>-<n>.json when the browser closes (which OMS functions ran).
  // A reload loses the old page's counts: call covFlush() just before one (it writes what ran so far and starts again).
  let covFlush = async()=>{};
  if(process.env.OMS_COV){ await page.coverage.startJSCoverage({ resetOnNavigation:false });
    const fs = require('fs'), path = require('path');
    covFlush = async(again = true)=>{ try{ const cov = await page.coverage.stopJSCoverage();
      const fns = {}; cov.filter(c=>/\.html(\?|$)/.test(c.url)).forEach(c=>c.functions.forEach(f=>{ if(!f.functionName) return; fns[f.functionName] = (fns[f.functionName] || 0) + (f.ranges[0] ? f.ranges[0].count : 0); }));
      fs.mkdirSync(process.env.OMS_COV, { recursive:true }); fs.writeFileSync(path.join(process.env.OMS_COV, path.basename(process.argv[1], '.js') + '-' + process.pid + '-' + Date.now() + '.json'), JSON.stringify(fns));
      if(again) await page.coverage.startJSCoverage({ resetOnNavigation:false }); }catch(e){ console.error('coverage', e.message); } };
    const oc = b.close.bind(b); b.close = async()=>{ await covFlush(false); return oc(); }; }
  await page.route('**/*', r=>{ const u = r.request().url(); if(u.startsWith('file:') || (opts.base && (u.startsWith(opts.base) || u.startsWith('blob:')))) return r.continue(); if(/fonts\.(googleapis|gstatic)/.test(u)) return r.fulfill({ status:200, contentType:'text/css', body:'' }); return r.request().resourceType()==='script' ? r.fulfill({ contentType:'application/javascript', body:STUB }) : r.fulfill({ status:204, body:'' }); });
  await page.addInitScript(STUB); await page.addInitScript(`window.__fmNoWatch=true;`);
  await page.goto(opts.base ? opts.base + require('path').basename(file) : 'file://' + require('path').resolve(file)); // opts.base: a local http address (workers, camera: r209test)
  await page.waitForTimeout(2000);
  await page.evaluate(SEED);
  await page.evaluate(`localStorage.setItem('oms:seenBuild', APP_BUILD)`);
  const ev = x=>page.evaluate(x);
  const login = async un=>{ await ev(`(()=>{ const u = [...__db.get('users').values()].find(x=>x.username==='${un}'); S.currentUser = Object.assign({}, u); attachFirestoreListeners(); })()`); await page.waitForTimeout(900); await ev(`(()=>{ S.view='home'; render(); })()`); await page.waitForTimeout(300); };
  return { b, ctx, page, errs, ev, login, covFlush };
}
module.exports = { openOms, SEED };
