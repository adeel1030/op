// Round 160: OMS must open on older Android TV browsers (no white screen).
// 1) the app's script has no ES2020 syntax (?? / ?.), so it runs where Firebase 10 compat runs (ES2018);
// 2) it starts without Object.fromEntries / Array flat / flatMap (polyfilled);
// 3) if the app cannot start, a message replaces the white screen; on a normal start that message never shows.
const { openOms } = require('./harness.js'); const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const STUB = require('./fakedb.js');
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
const FILE = path.resolve(process.argv[2]); const HTML = fs.readFileSync(FILE, 'utf8');
async function bare(initJs, html){ // the page as a fresh device opens it (no login), optional changes
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport:{ width:1280, height:720 } })).newPage(); const errs = []; page.on('pageerror', e=>errs.push(e.message));
  await page.route('**/*', r=>{ const u = r.request().url(); if(u.startsWith('file:')){ if(html && /index|preview|\.html$/.test(u)) return r.fulfill({ status:200, contentType:'text/html', body:html }); return r.continue(); } if(/firebasejs|fonts\.|onesignal|cdnjs/.test(u)) return r.fulfill({ status:200, contentType:'text/javascript', body:'' }); return r.abort(); });
  await page.addInitScript(STUB); if(initJs) await page.addInitScript(initJs);
  await page.goto('file://' + FILE); return { b, page, errs };
}
(async()=>{
  let main = ''; { const re = /<script>([\s\S]*?)<\/script>/g; let m; while((m = re.exec(HTML))) if(m[1].length > main.length) main = m[1]; }
  ok('app script has no ?? and no ?. (runs on older browsers, like Firebase 10 compat)', main.length > 1e6 && !/\?\?/.test(main) && !/\?\.(?=[A-Za-z_$\[(])/.test(main), { qq:(main.match(/\?\?/g)||[]).length });
  ok('boot guard + polyfills sit before the app script', HTML.indexOf('oms-boot-old') > 0 && HTML.indexOf('oms-boot-old') < HTML.indexOf('PRODUCT CATALOG ====') && /Object\.fromEntries = function/.test(HTML));
  // 2) no fromEntries / flat / flatMap
  { const o = await bare(`delete Object.fromEntries; delete Array.prototype.flat; delete Array.prototype.flatMap;`);
    await o.page.waitForTimeout(3000);
    const r = await o.page.evaluate(`({ root: document.getElementById('root').childElementCount, boot: !!document.querySelector('.oms-boot-old'), fe: typeof Object.fromEntries, fm: [[1],[2]].flatMap(x=>x).length })`);
    ok('starts without Object.fromEntries / flat / flatMap (polyfilled)', r.root > 0 && !r.boot && r.fe === 'function' && r.fm === 2 && !o.errs.length, { r, errs:o.errs }); await o.b.close(); }
  // 3a) normal start: the message never shows
  { const o = await bare(); await o.page.waitForTimeout(7500);
    const r = await o.page.evaluate(`({ root: document.getElementById('root').childElementCount, boot: !!document.querySelector('.oms-boot-old') })`);
    ok('normal start: app draws, no "could not start" message after 7 s', r.root > 0 && !r.boot, r); await o.b.close(); }
  // 3b) the app script cannot run (as on a too-old browser): message instead of a white screen
  { const broken = HTML.replace('const COMPANY_LOGO = "icon-512.png";', 'const COMPANY_LOGO = ;');
    const o = await bare(`Object.defineProperty(navigator, 'userAgent', { get:()=>'Mozilla/5.0 (Linux; Android 9; BRAVIA 4K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/72.0.3626.105 Safari/537.36' });`, broken);
    await o.page.waitForTimeout(7500);
    const r = await o.page.evaluate(`(()=>{ const x = document.querySelector('.oms-boot-old'); return { boot: !!x, txt: x ? x.innerText : '', btn: !!(x && x.querySelector('button')) }; })()`);
    ok('app cannot run: message shows (no white screen) with browser version, WebView / Chrome fix and Reload', r.boot && /Chrome 72/.test(r.txt) && /Android System WebView/.test(r.txt) && /TV Bro/.test(r.txt) && r.btn && /M A Products INDIA/.test(r.txt), r);
    ok('message shows the first error (for a photo to support)', /Unexpected token|SyntaxError|@\d+/.test(r.txt), r.txt.slice(-300)); await o.b.close(); }
  // build + what's new
  { const o = await openOms(FILE, { viewport:{ width:1280, height:800 } });
    const r = await o.ev(`(()=>{ const w = WHATS_NEW[0], e = WHATS_NEW.find(x=>x.build==='preview185'), k = e ? e.items[0].t : ''; return { b: APP_BUILD, meta: document.querySelector('meta[name=app-build]').content, w: w.build, hi185: !!(I18N.hi && I18N.hi[k]), ur185: !!(I18N.ur && I18N.ur[k]) }; })()`).catch(e=>({ err:e.message }));
    ok('preview185 in What\'s new with Hindi + Urdu, current build on top, meta matches', r.meta === r.b && r.b.endsWith(r.w) && r.hi185 && r.ur185, r);
    ok('no page errors', !o.errs.length, o.errs); await o.b.close(); }
  console.log(`RESULT ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
