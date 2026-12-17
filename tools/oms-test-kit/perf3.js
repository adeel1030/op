const { openOms } = require('./harness.js'); const fs=require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
(async()=>{ const F=process.argv[2], who=process.argv[3]||'a1';
 const o = await openOms(F, { viewport:{ width:800, height:1280 } }); await o.ev(eval(SCEN));
 await o.login(who); await o.page.waitForTimeout(1500);
 const cdp = await o.page.context().newCDPSession(o.page);
 const fps = async (label, ms=3000)=>{ const r = await o.ev(`new Promise(res=>{ let n=0, worst=0, jank=0, last=performance.now(); const t0=last; const f=t=>{ n++; const d=t-last; worst=Math.max(worst,d); if(d>50) jank++; last=t; if(t-t0<${ms}) requestAnimationFrame(f); else res({ fps: Math.round(n/((t-t0)/1000)), worstMs: Math.round(worst), jank }); }; requestAnimationFrame(f); })`); console.log(who, label, JSON.stringify(r)); };
 const rbStart = ()=>o.ev(`(()=>{ let n=0; const root=document.getElementById('root'); const mo=new MutationObserver(m=>{ if(m.some(x=>x.target===root)) n++; }); mo.observe(root,{childList:true}); window.__rb=()=>n; window.__rbr=()=>{n=0}; return 1; })()`);
 await rbStart();
 const lite = await o.ev(`document.documentElement.className`); console.log('html class:', lite);
 await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
 await fps('home idle');
 await o.ev(`(()=>{ const sc=document.scrollingElement; let y=0; window.__scr=setInterval(()=>{ y+=40; sc.scrollTop=y; },16); })()`); await fps('home scrolling'); await o.ev(`clearInterval(__scr); document.scrollingElement.scrollTop=0`);
 const tabs = await o.ev(`[...document.querySelectorAll('.navbar [data-tab], .navbar button')].map(b=>b.dataset.tab||b.textContent.trim()).slice(0,8)`);
 for(const t of tabs){ await o.ev(`__rbr()`); const ok = await o.ev(`(()=>{ const b=[...document.querySelectorAll('.navbar [data-tab], .navbar button')].find(b=>(b.dataset.tab||b.textContent.trim())===${JSON.stringify(t)}); if(!b) return 0; b.click(); return 1; })()`); if(!ok) continue; await fps('tab '+t, 2000); }
 // a chat/notification toast while idle
 await o.ev(`showToast && showToast('Naya order aaya: Party Z1')`); await fps('toast');
 // modal open
 await o.ev(`(()=>{ const b=document.querySelector('[data-open-modal], .fab, #fabBtn'); if(b) b.click(); })()`); await fps('after fab/modal'); await o.ev(`try{closeModal()}catch(e){}`);
 // full root rebuilds with only time passing
 await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await o.ev(`__rbr()`);
 await o.ev(`(()=>{ const d=Date.now; let off=0; window.__adv=ms=>{ off+=ms; }; Date.now=()=>d()+off; })()`);
 for(let i=0;i<3;i++){ await o.ev(`(()=>{ __adv(61000); scheduleRender(); })()`); await o.page.waitForTimeout(700); }
 console.log(who, 'root rebuilds in 3 simulated min:', await o.ev(`__rb()`));
 await o.b.close(); })();
