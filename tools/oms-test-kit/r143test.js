// Round 143: admin message on the TV -- big in the middle 3 min, then small at the top; show again
const { openOms } = require('./harness.js'); const fs = require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
const SHOT = process.argv[3];
let pass=0, fail=0; const ok=(n,c,i)=>{ if(c){pass++; console.log('  ok   '+n);} else {fail++; console.log('  FAIL '+n+(i!==undefined?' -- '+JSON.stringify(i).slice(0,500):''));} };
(async()=>{
  const o = await openOms(process.argv[2], { dpr:1 }); const ev=o.ev;
  await ev(eval(SCEN)); await o.login('a1'); await o.page.waitForTimeout(400);
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); })()`); await o.page.waitForTimeout(300);
  ok('admin: "Message on the TV" card', await ev(`!!document.getElementById('ppTvMsg') && !!document.getElementById('tmText')`));
  if(SHOT){ await o.page.evaluate(()=>document.getElementById('ppTvMsg').scrollIntoView()); }
  await ev(`(()=>{ document.getElementById('tmText').value='Aaj 5 baje se pehle Gupta Stores ka maal nikalna hai'; document.getElementById('tmSend').click(); })()`); await o.page.waitForTimeout(500);
  const D = await ev(`__db.get('attendanceSettings').get('current')`);
  ok('saved in attendanceSettings (no new reads): text, from Adeel Khan', D.tvMsg && /Gupta Stores/.test(D.tvMsg.text) && D.tvMsg.from === 'Adeel Khan' && D.tvMsgs.length === 1, D.tvMsg);
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tvmsg_admin.png' });
  // TV
  await ev(`(()=>{ window.__chimes=0; const r=window.tvMsgChime; window.tvMsgChime=function(){ __chimes++; return r.apply(this, arguments); }; localStorage.removeItem('oms:tvMsgStart'); openTvPreview(); })()`); await o.page.waitForTimeout(900);
  ok('TV: big message in the middle, From Adeel Khan', await ev(`(()=>{ const el=document.getElementById('tvMsgBig'); return !!el && /Gupta Stores/.test(el.innerText) && /Adeel Khan/.test(el.innerText); })()`));
  // ROUND 162: on the TV the message is a still card (text once, no ticker), so check the card + full text instead of a moving track
  ok('it shows (card with the full text) and chimed once', await ev(`(()=>{ const c = document.querySelector('#tvMsgBig .tvm-card'), f = document.querySelector('#tvMsgBig .tvm-full'); return !!c && c.offsetHeight > 0 && !!f && f.offsetHeight > 0 && f.textContent.trim().length > 0 && __chimes===1; })()`));
  await o.page.setViewportSize({ width:1920, height:1080 }).catch(()=>{});
  if(SHOT){ await o.page.waitForTimeout(600); await o.page.screenshot({ path: SHOT + '/tvmsg_big.png' }); }
  // 3 minutes later (pretend: move the start back)
  await ev(`(()=>{ const r=JSON.parse(localStorage.getItem('oms:tvMsgStart')); r.start = Date.now() - 181000; localStorage.setItem('oms:tvMsgStart', JSON.stringify(r)); tvMsgSync(); })()`); await o.page.waitForTimeout(400);
  ok('after 3 minutes it shrinks away upward', await ev(`!!document.querySelector('#tvMsgBig.shrink')`));
  await o.page.waitForTimeout(1800);
  ok('then it sits small at the top (moving)', await ev(`!document.getElementById('tvMsgBig') && !!document.querySelector('.tv-msgpill') && /Gupta Stores/.test(document.querySelector('.tv-msgpill').innerText)`));
  if(SHOT) await o.page.screenshot({ path: SHOT + '/tvmsg_small.png' });
  ok('reload of the TV does not restart a finished message', await ev(`(()=>{ tvMsgSync(); return !document.getElementById('tvMsgBig'); })()`));
  // show again
  await ev(`exitTvPreview()`); await o.page.waitForTimeout(200);
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); document.querySelector('[data-tm-again]').click(); })()`); await o.page.waitForTimeout(500);
  await ev(`openTvPreview()`); await o.page.waitForTimeout(900);
  ok('Show again: big for 3 minutes again (new chime)', await ev(`!!document.getElementById('tvMsgBig') && !document.querySelector('#tvMsgBig.shrink') && __chimes===2`));
  await ev(`exitTvPreview()`); await o.page.waitForTimeout(200);
  ok('leaving TV mode removes it', await ev(`!document.getElementById('tvMsgBig')`));
  // minutes are the admin's choice
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); document.getElementById('tmText').value='Lunch ke baad meeting'; document.getElementById('tmMins').value='10'; document.getElementById('tmSend').click(); })()`); await o.page.waitForTimeout(500);
  ok('message saved with 10 minutes; the window closed', await ev(`__db.get('attendanceSettings').get('current').tvMsg.mins === 10 && !document.getElementById('modalOverlay')`));
  await ev(`(()=>{ localStorage.removeItem('oms:tvMsgStart'); openTvPreview(); })()`); await o.page.waitForTimeout(800);
  await ev(`(()=>{ const r=JSON.parse(localStorage.getItem('oms:tvMsgStart')); r.start = Date.now() - 181000; localStorage.setItem('oms:tvMsgStart', JSON.stringify(r)); tvMsgSync(); })()`); await o.page.waitForTimeout(300);
  ok('10-minute message is still big after 3 minutes', await ev(`!!document.getElementById('tvMsgBig') && !document.querySelector('#tvMsgBig.shrink')`));
  await ev(`(()=>{ const r=JSON.parse(localStorage.getItem('oms:tvMsgStart')); r.start = Date.now() - 601000; localStorage.setItem('oms:tvMsgStart', JSON.stringify(r)); tvMsgSync(); })()`); await o.page.waitForTimeout(300);
  ok('...and moves to the top after 10', await ev(`!!document.querySelector('#tvMsgBig.shrink')`));
  await ev(`exitTvPreview()`); await o.page.waitForTimeout(200);
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); document.getElementById('tmOff').click(); })()`); await o.page.waitForTimeout(400);
  ok('Remove from TV', await ev(`!tvMsgCurrent()`));
  // ROUND 147: full text under the moving line; time limit for the small one; Remove from top
  await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); document.getElementById('tmText').value='Kal chhutti hai, sab log dhyan dein'; document.getElementById('tmMins').value='1'; document.getElementById('tmSmall').value='30'; document.getElementById('tmSend').click(); })()`); await o.page.waitForTimeout(500);
  ok('saved: big 1 min, then small 30 min', await ev(`(()=>{ const m=__db.get('attendanceSettings').get('current').tvMsg; return m.mins===1 && m.smallMins===30; })()`));
  await ev(`(()=>{ localStorage.removeItem('oms:tvMsgStart'); openTvPreview(); })()`); await o.page.waitForTimeout(800);
  ok('big message also shows the whole text, still, under the moving line', await ev(`(()=>{ const f=document.querySelector('#tvMsgBig .tvm-full'); return !!f && f.textContent==='Kal chhutti hai, sab log dhyan dein' && f.getAnimations().length===0; })()`));
  await ev(`(()=>{ const r=JSON.parse(localStorage.getItem('oms:tvMsgStart')); r.start = Date.now() - 61000 - 10*60000; localStorage.setItem('oms:tvMsgStart', JSON.stringify(r)); tvMsgSync(); })()`); await o.page.waitForTimeout(1800);
  ok('11 min later: small at the top', await ev(`(lastRenderedHtml=null, render(), !!document.querySelector('.tv-msgpill'))`));
  await ev(`(()=>{ const r=JSON.parse(localStorage.getItem('oms:tvMsgStart')); r.start = Date.now() - 61000 - 31*60000; localStorage.setItem('oms:tvMsgStart', JSON.stringify(r)); })()`);
  ok('after its 30 minutes at the top it goes away by itself', await ev(`(lastRenderedHtml=null, render(), !document.querySelector('.tv-msgpill') && !document.getElementById('tvMsgBig'))`));
  await ev(`exitTvPreview()`); await o.page.waitForTimeout(200);
  await ev(`(()=>{ saveMachineSettings({ tvMsg: Object.assign({}, tvMsgCurrent(), { showAt: Date.now() - 5*60000, smallMins:-1 }) }); })()`); await o.page.waitForTimeout(400);
  ok('admin sees "Remove from top" while it is small', await ev(`(()=>{ S.view='plan'; render(); openPlanTool('msg'); return /Remove from top/.test(document.getElementById('tmOff').textContent) && /goes away at/.test(document.querySelector('.tm-now').textContent); })()`));
  await ev(`document.getElementById('tmOff').click()`); await o.page.waitForTimeout(400);
  ok('Remove from top: gone', await ev(`!tvMsgCurrent()`));
  ok('manager: no message card', await (async()=>{ await o.login('m1'); await ev(`(()=>{ S.view='plan'; render(); })()`); await o.page.waitForTimeout(300); return ev(`!document.getElementById('ppTvMsg')`); })());
  ok('no page errors', o.errs.length===0, o.errs.slice(0,3));
  console.log(`\nRESULT ${pass} passed, ${fail} failed`); await o.b.close(); process.exit(fail?1:0); })();
