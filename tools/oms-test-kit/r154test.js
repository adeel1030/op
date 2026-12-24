// Round 154: admin sets a TV login's theme + language from Users; the TV follows (no new reads)
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,400):''));} };
const TVU = `__seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' }); localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0 }));`;
(async()=>{
  // ---- admin side ----
  let o = await openOms(process.argv[2], { viewport:{ width:390, height:844 } }); let ev = o.ev;
  await ev(eval(SCEN)); await ev(`(()=>{ ${TVU} })()`);
  await o.login('a1'); await o.page.waitForTimeout(900);
  await ev(`(()=>{ S.view='users'; S.teamShowAll=true; render(); })()`); await o.page.waitForTimeout(500);
  ok('Users: TV login has a "TV settings" button', await ev(`!!document.querySelector('[data-tv-prefs="tv1"]')`));
  ok('normal staff rows have no TV button', await ev(`document.querySelectorAll('[data-tv-prefs]').length === 1`));
  await ev(`document.querySelector('[data-tv-prefs="tv1"]').click()`); await o.page.waitForTimeout(300);
  ok('dialog: theme Dark/Light + 3 languages', await ev(`document.querySelectorAll('[data-tvp="theme"] button').length===2 && document.querySelectorAll('[data-tvp="lang"] button').length===3`));
  ok('dialog also has text size, sound, cards, night screen, wait times', await ev(`['size','snd','notes','night','dy','dx'].every(k=>document.querySelectorAll('[data-tvp="'+k+'"] button').length>=2)`));
  ok('dialog buttons fit the phone (no sideways overflow)', await ev(`(()=>{ const m=document.querySelector('.modal'); return m.scrollWidth <= m.clientWidth + 1; })()`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tvprefs.png' });
  const r0 = await ev(`__dbStats.reads`);
  await ev(`(()=>{ document.querySelector('[data-tvp="theme"] [data-v="light"]').click(); document.querySelector('[data-tvp="lang"] [data-v="hi"]').click(); ['size:xl','snd:0','notes:0','night:0','dy:8','dx:10'].forEach(x=>{ const [k,v]=x.split(':'); document.querySelector('[data-tvp="'+k+'"] [data-v="'+v+'"]').click(); }); document.getElementById('tvpSave').click(); })()`); await o.page.waitForTimeout(600);
  const saved = await ev(`JSON.stringify(([...__db.get('attendanceSettings').values()][0]||{}).tvPrefs||null)`);
  ok('saved in attendanceSettings/current.tvPrefs', /"tv1":\{"theme":"light","lang":"hi","size":"xl","snd":false,"notes":false,"night":false,"dy":8,"dx":10,("dev":\d+,)?("anim":"\w+",)?("look":"\w+",)?("logo":(?:true|false),)?"at":\d+/ /* ROUND 161: dev = screens on one TV login; ROUND 162: anim, ROUND 192: look */.test(saved), saved);
  ok('dialog closed after save', await ev(`!document.querySelector('.modal-overlay, .overlay.show') || !document.getElementById('tvpSave')`));
  ok('admin\'s own language unchanged', await ev(`S.language === 'en'`));
  ok('no extra reads for the save', (await ev(`__dbStats.reads`)) - r0 <= 1, (await ev(`__dbStats.reads`)) - r0);
  ok('no page errors (admin)', o.errs.length===0, o.errs.slice(0,3));
  await o.b.close();
  // ---- TV side ----
  o = await openOms(process.argv[2], { viewport:{ width:1280, height:800 } }); ev = o.ev;
  await ev(eval(SCEN)); await ev(`(()=>{ ${TVU} __seed('attendanceSettings','current', Object.assign({}, ([...(__db.get('attendanceSettings')||new Map()).values()][0]||{}), { tvPrefs:${saved} })); })()`);
  await o.login('tv1'); await o.page.waitForTimeout(1500);
  ok('TV opens in the admin\'s theme (light)', await ev(`!!document.querySelector('#root > .tv.tv-light')`));
  ok('TV opens in the admin\'s language (Hindi)', await ev(`S.language==='hi' && /[\\u0900-\\u097F]/.test(document.querySelector('.tv-kpis').innerText)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tv_hi_light.png' });
  ok('text size: Bigger', await ev(`!!document.querySelector('#root > .tv.tv-sz-xl')`));
  ok('wait times: Today 8 s, Tomorrow/Later 10 s', await ev(`tvDwell('y')===8000 && tvDwell('x')===10000`));
  ok('sound off', await ev(`tvSoundOn()===false`));
  ok('change cards off: a new order gives no card', await ev(`(()=>{ tvNotify([{ k:'new', h:'New order', t:'X', d:'' }]); return !document.querySelector('.tvn'); })()`));
  ok('night screen off: stays on the full TV outside the shift', await ev(`(()=>{ localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:0.5, planBreakMin:0 })); const r = tvIsNight(); localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:0, planShiftEnd:24, planBreakMin:0 })); return r===false; })()`));
  await ev(`document.getElementById('tvTheme').click()`); await o.page.waitForTimeout(500);
  ok('TV\'s own Light/Dark button still works', await ev(`!!document.querySelector('#root > .tv.tv-dark')`));
  await ev(`(()=>{ lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(400);
  ok('...and is not undone by the same old admin choice', await ev(`!!document.querySelector('#root > .tv.tv-dark')`));
  await ev(`saveMachineSettings({ tvPrefs:{ tv1:{ theme:'light', lang:'ur', at:Date.now() } } })`); await o.page.waitForTimeout(1800);
  ok('a new admin change reaches the TV live (light + Urdu)', await ev(`!!document.querySelector('#root > .tv.tv-light') && S.language==='ur' && /[\\u0600-\\u06FF]/.test(document.querySelector('.tv-kpis').innerText)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tv_ur_light.png' });
  ok('no page errors (TV)', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
