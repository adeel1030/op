const { openOms } = require('./harness.js');
(async()=>{ const o = await openOms(process.argv[2]); const bad=[];
 for(const u of ['a1','m1','f1','p1','s1']){ await o.login(u); const tabs = await o.ev(`roleDef(S.currentUser.role).tabs`);
   for(const v of tabs){ await o.ev(`(()=>{ S.view='${v}'; render(); })()`); await o.page.waitForTimeout(120); const h = await o.ev(`document.getElementById('root').innerText.length`); if(h < 20) bad.push(u+':'+v); } }
 console.log('views ok, empty:', bad, 'errors:', o.errs.slice(0,5)); await o.b.close(); })();
