// ROUND 218 screenshots: TV face box (looking straight / saving a face / saved) and the admin's Face attendance window.
// TZ=Asia/Kolkata OMS_NOW=2026-12-21T11:00:00 node shot218.js FILE OUTPREFIX
const { openOms } = require('./harness.js'); const demo = require('./demo200.js'); const fs = require('fs'); const F = process.argv[2], OUT = process.argv[3] || 'shot218';
const src = fs.readFileSync(__dirname + '/r209test.js', 'utf8'); const CAM = eval(src.match(/const CAM = (`[\s\S]*?`);\n/)[1]), CLEAR = eval(src.match(/const CLEAR = (`[\s\S]*?`);/)[1]);
const r218 = fs.readFileSync(__dirname + '/r218test.js', 'utf8'); const SRV = eval(r218.match(/const SRV = (`[\s\S]*?`);\n/)[1]);
const until = async(o, js, ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < ms){ if(await o.ev(js).catch(()=>false)) return true; await o.page.waitForTimeout(150); } return false; };
(async()=>{
  let o = await openOms(F, { viewport:{ width:1366, height:768 } }); await o.ev(CAM); await o.ev(SRV); await o.ev(demo(true)); await o.ev(CLEAR);
  await o.ev(`saveMachineSettings({ faceOn:true, camLive:false, selfMarkStart:'10:00', selfMarkEnd:'12:30', faceUsers:{ f1:{ at:1 }, p1:{ at:1 } } })`); await o.login('tv1');
  await o.ev(`__see = null`); await until(o, `_fa.on && !!document.getElementById('faceBox')`, 8000); await o.page.waitForTimeout(1500);
  await o.page.screenshot({ path:OUT + '-tv-look.png' });
  await o.ev(`__see = { i:0 }`); await until(o, `!!_fa.st && _fa.st.front.length > 1`, 8000); await o.page.waitForTimeout(300);
  await o.page.screenshot({ path:OUT + '-tv-turn.png' });
  const hasJob = await o.ev(`typeof faceEnrolJob === 'function'`);
  if(hasJob){
    await o.ev(`__tvAns = { ok:true, name:'Filler Two' }; (()=>{ const now = Date.now(); S.attendanceSettings = Object.assign({}, S.attendanceSettings, { faceEnrol:{ at:now, until:now + 180000, by:'a1', id:'u_f2', un:'f2', test:null, name:'Filler Two', done:null, last:null } }); })(); __see = null`);
    await until(o, `_fa.job > 0`, 5000); await o.page.waitForTimeout(1500); await o.page.screenshot({ path:OUT + '-tv-job.png' });
    await o.ev(`__see = { i:3 }`); await until(o, `__tvE.length > 0`, 9000); await o.page.waitForTimeout(700); await o.page.screenshot({ path:OUT + '-tv-saved.png' });
  }
  await o.b.close();
  o = await openOms(F, { viewport:{ width:390, height:844 }, dpr:2 }); await o.ev(CAM); await o.ev(SRV); await o.login('a1'); await o.ev(`saveMachineSettings({ faceOn:true })`);
  await o.ev(`openFaceModal()`); await until(o, `!!document.querySelector('[data-fm-add]')`, 6000); await o.page.waitForTimeout(800);
  const box = async n=>{ const h = await o.ev(`(()=>{ const m = document.querySelector('.modal'); return m ? m.scrollHeight : 844; })()`); await o.page.setViewportSize({ width:390, height:Math.min(3600, h + 120) }); await o.page.waitForTimeout(500); await o.page.screenshot({ path:OUT + '-admin' + n + '.png', fullPage:true }); };
  await box('');
  if(hasJob){
    await o.ev(`document.querySelector('[data-fm-attv="f1"]').click()`); await o.page.waitForTimeout(400); await o.page.setViewportSize({ width:390, height:844 }); await o.page.screenshot({ path:OUT + '-admin-ask.png' });
    await o.ev(`document.getElementById('appConfirmOkBtn').click()`); await o.page.waitForTimeout(800);
    await o.ev(`__log = [{ at:Date.now() - 900000, w:'stuck', s:'turn', n:'Filler One', tf:0, nf:2, sec:31 }, { at:Date.now() - 600000, w:'unknown', n:'Packer One', k:.53 }, { at:Date.now() - 60000, w:'stuck', s:'far', n:'', near:'', sec:26 }, { at:Date.now(), w:'stuck', s:'front', n:'Sales One', sec:28 }]`);
    await o.ev(`document.getElementById('fmLogGo').click()`); await until(o, `!!document.querySelector('.fm-lg')`, 4000); await box('-job');
  }
  console.log('errors', JSON.stringify(o.errs)); await o.b.close();
})();
