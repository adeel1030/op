const { openOms } = require('./harness.js'); const fs=require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
(async()=>{ const F = process.argv[2]; const o = await openOms(F, { viewport:{ width:1280, height:800 } }); await o.ev(eval(SCEN));
 await o.ev(`(()=>{ const n=Date.now(), nx=ppNextWorkingDay(localDateKey(n)); __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
   for(let i=0;i<6;i++) __seed('orders','z'+i,{ id:'z'+i, orderNumber:'Z'+i, customerName:'Party Z'+i, customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-3*864e5, dispatchOn:localDateKey(n), items:[{key:'Olife__500ml',name:'Olife',size:'500ml',qty:24},{key:'Olife__1L',name:'Olife',size:'1L',qty:12}] });
   for(let i=0;i<3;i++) __seed('orders','nx'+i,{ id:'nx'+i, orderNumber:'N'+i, customerName:'Next Party '+i, customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-3*864e5, dispatchOn:nx, items:[{key:'Olife__500ml',name:'Olife',size:'500ml',qty:24}] });
   __seed('activityLog','m1',{ id:'m1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:12, at:n-600e3 }); })()`);
 await o.login('tv1'); await o.page.waitForTimeout(1500);
 const cdp = await o.page.context().newCDPSession(o.page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
 const fps = async (label)=>{ const r = await o.ev(`new Promise(res=>{ let n=0, worst=0, last=performance.now(); const t0=last; const f=t=>{ n++; worst=Math.max(worst, t-last); last=t; if(t-t0<4000) requestAnimationFrame(f); else res({ fps: Math.round(n/((t-t0)/1000)), worstMs: Math.round(worst) }); }; requestAnimationFrame(f); })`); console.log(label, JSON.stringify(r)); };
 await fps('tv idle');
 await o.ev(`(()=>{ const now=Date.now(); S.attendanceSettings = Object.assign({}, S.attendanceSettings, { tvMsg:{ id:'m1', sid:'s'+now, text:'Hello Maryam Daa Traders ka maal Nikalna h Kal.', from:'Adeel', at:now, showAt:now, mins:3, smallMins:-1 } }); localStorage.removeItem('oms:tvMsgStart'); tvMsgSync(); })()`); await o.page.waitForTimeout(1200);
 await fps('tv + big message');
 // how often does the whole TV get rebuilt? (the clock is in the HTML)
 const rb = await o.ev(`(()=>{ let n=0; const root=document.getElementById('root'); const mo=new MutationObserver(m=>{ if(m.some(x=>x.target===root)) n++; }); mo.observe(root,{childList:true}); window.__rb=()=>n; return true; })()`);
 await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
 await o.ev(`(()=>{ const d=Date.now; let off=0; window.__adv=ms=>{ off+=ms; }; Date.now=()=>d()+off; })()`);
 for(let i=0;i<3;i++){ await o.ev(`(()=>{ __adv(61000); lastRenderedHtml=lastRenderedHtml; scheduleRender(); })()`); await o.page.waitForTimeout(700); }
 console.log('full rebuilds in 3 simulated minutes (no data change):', await o.ev(`__rb()`));
 await o.b.close(); })();
