const { openOms } = require('./harness.js'); const fs=require('fs');
const SCEN = fs.readFileSync(__dirname + '/r129test.js', 'utf8').match(/const SCEN = (`[\s\S]*?`);/)[1];
(async()=>{ const F=process.argv[2], out=process.argv[3], W=+(process.argv[4]||1280), H=+(process.argv[5]||800);
 const o = await openOms(F, { viewport:{ width:W, height:H }, deviceScaleFactor:1 }); await o.ev(eval(SCEN));
 await o.ev(`(()=>{ const n=Date.now(), nx=ppNextWorkingDay(localDateKey(n)); __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
   const P=['Maryam Traders','Sharma Oil Depot','Khan General Store','Gupta Kirana','Noor Enterprises','Patel Brothers'], C=['Agra','Aligarh','Mathura','Firozabad','Etah','Hathras'];
   for(let i=0;i<6;i++) __seed('orders','z'+i,{ id:'z'+i, orderNumber:'10'+(40+i), customerName:P[i], customerCity:C[i], transportName:i%2?'Shree Transport':'', status:['processing','ready','packed','processing','pending','processing'][i], stockDeducted:i!==4, createdAt:n-(i<2?3:0)*864e5-i*3600e3, dispatchOn:i===1?localDateKey(n-864e5):localDateKey(n), items:[{key:'Olife__500ml',name:'Olife',size:'500ml',qty:24},{key:'Olife__1L',name:'Olife',size:'1L',qty:12+i*6}] });
   for(let i=0;i<3;i++) __seed('orders','nx'+i,{ id:'nx'+i, orderNumber:'10'+(50+i), customerName:['Raza Oil Mart','Verma Stores','Ali Traders'][i], customerCity:'Agra', status:'processing', stockDeducted:true, createdAt:n-2*864e5, dispatchOn:nx, items:[{key:'Olife__500ml',name:'Olife',size:'500ml',qty:24}] });
   __seed('activityLog','m1',{ id:'m1', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:120, at:n-600e3 });
   __seed('activityLog','m3',{ id:'m3', kind:'filling', key:'Olife__1L', itemLabel:'Olife 1L', qty:240, method:'m:new', at:n-900e3 });
   __seed('activityLog','m4',{ id:'m4', kind:'filling', key:'Olife__200ml', itemLabel:'Olife 200ml', qty:180, method:'m:auto', at:n-1500e3 });
   __seed('activityLog','m2',{ id:'m2', kind:'packaging', key:'Olife__500ml', itemLabel:'Olife 500ml', qty:96, at:n-1200e3 }); })()`);
 const MODE=(process.argv[7]||'');
 if(MODE.includes('night')) await o.ev(`localStorage.setItem('oms:planSet', JSON.stringify({ planShiftStart:6, planShiftEnd:8, planBreakMin:0 }))`);
 if(MODE.includes('gst')) await o.ev(`(()=>{ const n=Date.now(); const vs=[...__db.get('orders').values()].find(x=>x.customerName==='Verma & Sons'); [['z1','G-1287'],[vs && vs.id,'G-1290']].filter(x=>x[0]).forEach(([id,no])=>{ const d=JSON.parse(JSON.stringify(__db.get('orders').get(id))); d.billDone={ challan:{ no:'C-45', at:n, rev:1 }, gst:{ no, at:n, rev:1 } }; __seed('orders', id, d); }); })()`); // ROUND 185
 await o.login('tv1'); await o.page.waitForTimeout(2500);
 if(process.argv[6]==='light') { await o.ev(`(()=>{ localStorage.setItem(TV_THEME_KEY,'light'); lastRenderedHtml=null; render(); })()`); await o.page.waitForTimeout(1500); }
 if(MODE.includes('down')){ await o.ev(`saveMachineSettings({ machineDown:{ pneu:{ at:Date.now(), note:'Belt toota' } } })`); await o.page.waitForTimeout(1500); }
 if(MODE.includes('night')){ await o.ev(`(()=>{ const n=Date.now(); __seed('orders','zz9',{ id:'zz9', orderNumber:'1099', customerName:'Rehman Traders', customerCity:'Agra', status:'processed', stockDeducted:true, createdAt:n-864e5, dispatchedAt:n-3600e3, processedAt:n-3600e3, items:[{key:'Olife__1L',name:'Olife',size:'1L',qty:12}] }); })()`); await o.page.waitForTimeout(1500); }
 if(MODE.includes('card')){ await o.ev(`(()=>{ const n=Date.now(); __seed('orders','zz1',{ id:'zz1', orderNumber:'1060', customerName:'Siddiqui Oil Centre', customerCity:'Aligarh', status:'pending', createdAt:n, items:[{key:'Olife__1L',name:'Olife',size:'1L',qty:24},{key:'Olife__500ml',name:'Olife',size:'500ml',qty:24}] }); })()`); await o.page.waitForTimeout(3600); }
 if(MODE.includes('msg')){ await o.ev(`(()=>{ const now=Date.now(); saveMachineSettings({ tvMsg:{ id:'m1', sid:'s'+now, text:'Hello Maryam Traders ka maal Nikalna h Kal.', from:'Adeel', at:now, showAt:now, mins:3, smallMins:-1 } }); })()`); await o.page.waitForTimeout(2500); }
 await o.page.screenshot({ path: out }); await o.b.close(); })();
