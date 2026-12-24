// ROUND 192 -- a busy day for the TV: small and big orders (1, 2, 6, 12, 24, 30 items), late, pending, hold, dispatched, GST bill.
module.exports = `(()=>{
  const n = Date.now(), H = 3600e3, D = 864e5, td = localDateKey(n), nx = ppNextWorkingDay(td), nx2 = ppNextWorkingDay(nx), past = localDateKey(n - 2 * D);
  const N = [['Olive Oil',[1000,500,200,100,50]],['Castor Oil',[200,100,50]],['Almond Oil',[200,100,50]],['Sesame Oil',[1000,500,200]],['Mustard Oil',[1000,500,200]],['Neem Oil',[200,100]],['Kalonji Oil',[200,100,50]],['Jasmine Oil',[200,100]],['Flaxseed Oil',[200,100]],['Coconut Oil',[500,200]],['Olio Classico Pure',[200,100]]];
  const CS = { 1000:12, 500:24, 200:48, 100:72, 50:100 }, K = [], sz = m=>m === 1000 ? '1L' : m + 'ml';
  N.forEach(([nm, l], a)=>l.forEach((ml, b)=>{ const key = nm + '__' + sz(ml); K.push({ key, name:nm, size:sz(ml), cs:CS[ml] }); __seed('catalogItems', key, { key, cat:nm, name:nm, size:sz(ml), ml, caseSize:CS[ml], pktSize:null, order:100 + a * 10 + b, mrp:100, retail:90, rawCat:nm }); }));
  const k = (nm, s)=>K.find(x=>x.name === nm && x.size === s), it = (x, c, e)=>({ key:x.key, name:x.name, size:x.size, qty:x.cs * c + (e || 0) });
  const ready = {}, filled = {}, raw = {}; K.forEach((x, i)=>{ ready[x.key] = 40; filled[x.key] = 0; }); N.forEach(x=>{ raw[x[0]] = 300000; }); raw['Castor Oil'] = 4000;
  // negative ready = accepted orders need it; part of it is filled already
  [['Olive Oil','1L',-84,12],['Castor Oil','100ml',-144,0],['Castor Oil','50ml',-100,0],['Sesame Oil','500ml',-72,0],['Kalonji Oil','100ml',-72,0],['Almond Oil','50ml',-100,0],['Flaxseed Oil','200ml',-48,0],['Neem Oil','200ml',-144,144],['Olive Oil','500ml',-96,96],['Sesame Oil','1L',-12,12],['Olive Oil','200ml',-96,96],['Almond Oil','100ml',-72,72],['Mustard Oil','500ml',-72,72],['Jasmine Oil','200ml',-48,48],['Olio Classico Pure','200ml',-48,0]].forEach(([a, b, r, f])=>{ ready[k(a, b).key] = r; filled[k(a, b).key] = f; });
  __seed('stock','current',{ readyStock:ready, filledStock:filled, rawMaterial:raw, lowStock:{ raw:{}, filled:{}, ready:{} }, watchStock:{ raw:{}, filled:{}, ready:{} } });
  __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
  const O = (id, nm, city, tr, st, day, items, x)=>__seed('orders', id, Object.assign({ id, orderNumber:'9' + id, customerId:'x' + id, customerName:nm, customerCity:city, transportName:tr || '', status:st, stockDeducted:st !== 'pending', createdAt:n - 3 * D, dispatchOn:day, items }, x || {}));
  const pick = (from, c)=>K.slice(from, from + c).map((x, i)=>it(x, 1 + i % 4, i % 5 === 3 ? 6 : 0));
  O('a1','Gupta Stores','Agra','Shree Transport','processing', past, pick(5, 12), { createdAt:n - 6 * D });
  O('b1','Khan General Store','Mathura','','packed', td, [it(k('Olive Oil','500ml'), 1), it(k('Mustard Oil','1L'), 2)], { billDone:{ gst:{ no:'G-1287', at:n } } });
  O('b2','Maryam Traders','Agra','Shree Transport','ready', td, [it(k('Olive Oil','500ml'), 1), it(k('Almond Oil','200ml'), 1)]);
  O('b3','Gupta Kirana','Firozabad','','processing', td, [it(k('Olive Oil','500ml'), 2), it(k('Sesame Oil','1L'), 1)]);
  O('b4','Patel Brothers','Hathras','Shree Transport','processing', td, [it(k('Olive Oil','1L'), 3), it(k('Olive Oil','200ml'), 1), it(k('Almond Oil','100ml'), 1), it(k('Castor Oil','200ml'), 2), it(k('Mustard Oil','1L'), 2, 6), it(k('Neem Oil','100ml'), 1)]);
  O('b5','Noor Enterprises','Etah','','processing', td, [it(k('Olive Oil','1L'), 1), it(k('Olive Oil','500ml'), 1)]);
  O('b6','Verma & Sons','Lucknow','Agarwal Roadways','processing', td, [it(k('Sesame Oil','500ml'), 2), it(k('Almond Oil','200ml'), 1)]);
  O('b7','Ali Traders','Agra','','processing', td, [it(k('Kalonji Oil','100ml'), 1), it(k('Olive Oil','200ml'), 1)]);
  O('b8','Sharma Oil Depot','Aligarh','Shree Transport','processing', td, pick(0, 24));
  O('b9','Rehman Traders and Company Pvt Ltd','Kanpur','','pending', td, [it(k('Olio Classico Pure','200ml'), 1)], { createdAt:n - H });
  for(let i = 0; i < 3; i++) O('g' + i, ['Bismillah Store','Sagar Agency','Krishna Store'][i],'Agra','','processed', td, [it(K[i], 2)], { dispatchedAt:n - (i + 1) * H, processedAt:n - (i + 1) * H });
  O('n1','Raza Oil Mart','Agra','','processing', nx, pick(8, 5)); O('n2','New Bharat Agency','Bhopal','Agarwal Roadways','processing', nx, [it(k('Mustard Oil','1L'), 2), it(k('Olive Oil','1L'), 1)]); O('n3','Bansal Traders','Jaipur','','processing', nx, [it(k('Sesame Oil','200ml'), 1)]);
  O('l1','Lucky Traders','Indore','Agarwal Roadways','processing', nx2, pick(0, 30)); O('l2','Hold Wala Store','Agra','','hold', null, [it(k('Olive Oil','100ml'), 1)]);
  __seed('activityLog','m1',{ id:'m1', kind:'filling', key:k('Olive Oil','1L').key, itemLabel:'Olive Oil 1L', qty:240, method:'m:new', at:n - 900e3 }); __seed('activityLog','m2',{ id:'m2', kind:'packaging', key:k('Olive Oil','500ml').key, itemLabel:'Olive Oil 500ml', qty:336, at:n - 1200e3 });
})()`;
