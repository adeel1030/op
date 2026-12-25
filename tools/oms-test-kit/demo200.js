// ROUND 200 -- the owner's TV of 25/12/2026: long product names, the Gee Emm order (2 to fill, 5 to pack) under Later, one packed order today.
// BIG = a longer version (14 items), so the text has to get small.
module.exports = big=>`(()=>{ const n = Date.now(), D = 864e5, td = localDateKey(n), nx = ppNextWorkingDay(td), nx2 = ppNextWorkingDay(nx), nx3 = ppNextWorkingDay(nx2);
  const C = [['Zeytin Outerbox','50mL',168,'Olive Oil'],['Roghan Badam','50 ml',168,'Almond Oil'],['Roghan Badam','25 ml',240,'Almond Oil'],['Zeytin EV','1L',12,'Olive Oil'],['Zeytin Green','1L',12,'Olive Oil'],['Olio Classico Pure','100mL',72,'Olive Oil'],['Olio Classico Pure','200mL',48,'Olive Oil'],['Olife Gold','200mL',48,'Olive Oil'],
    ['Olio Classico Extra Virgin','500mL',24,'Olive Oil'],['Kalonji Oil','100mL',72,'Kalonji Oil'],['Chameli Hair Oil','200 ml',48,'Jasmine Oil'],['Til Oil','200 ml',48,'Sesame Oil'],['Castor Oil','100 ml',72,'Castor Oil'],['Zeytin Outerbox','100mL',96,'Olive Oil']].map((x, i)=>({ key:x[0] + '__' + x[1], name:x[0], size:x[1], caseSize:x[2], rawCat:x[3], cat:x[0], mrp:100, order:i }));
  __db.set('catalogItems', new Map()); __db.set('orders', new Map()); C.forEach(c=>__seed('catalogItems', c.key, c));
  const ready = {}, filled = {}, raw = {}; C.forEach(c=>{ ready[c.key] = 500; filled[c.key] = 0; raw[c.rawCat] = 900000; }); raw['Almond Oil'] = 7800;
  const need = (i, q, f)=>{ ready[C[i].key] = -q; filled[C[i].key] = f; };
  need(0, 264 + 700, 700); need(1, 166, 0); need(2, 3, 0); need(3, 120, 120); need(4, 120, 120); need(5, 720, 720); need(6, 480, 480);
  if(${!!big}){ need(8, 240, 0); need(9, 400, 100); need(10, 96, 96); need(11, 144, 0); need(12, 80, 80); need(13, 964, 500); }
  __seed('stock','current',{ readyStock:ready, filledStock:filled, rawMaterial:raw, lowStock:{ raw:{}, filled:{}, ready:{} }, watchStock:{ raw:{}, filled:{}, ready:{} } });
  __seed('users','tv1',{ id:'tv1', username:'tv1', name:'TV SCREEN', role:'factory_tv' });
  const it = (i, q)=>({ key:C[i].key, name:C[i].name, size:C[i].size, qty:q });
  const O = (id, no, nm, city, tr, st, day, items, x)=>__seed('orders', id, Object.assign({ id, orderNumber:no, customerId:'x' + id, customerName:nm, customerCity:city, transportName:tr, status:st, stockDeducted:true, createdAt:n - 7 * D, dispatchOn:day, items }, x || {}));
  O('o1','12232026-007GM','Borocelle INDIA','Maujpur, Delhi','','packed', td, [it(7, 48)]);
  O('o2','12182026-003DD','Gee Emm Trading Corporation','Srinagar','Bilal Transport','processing', nx3, [it(0, 964), it(1, 166), it(3, 120), it(4, 120), it(5, 720), it(6, 480)].concat(${!!big} ? [it(8, 240), it(9, 400), it(10, 96), it(11, 144), it(12, 80), it(13, 964), it(7, 48), it(2, 3)] : []));
  O('o3','12192026-004DD','Sun Viniger','Kanpur','Agarwal Roadways','processing', nx3, [it(2, 3)], { createdAt:n - 6 * D });
  [['Maryam Traders and Company','Aligarh',4],['Sagar Agency','Agra',3],['Bismillah General Store','Mathura',7]].forEach((x, i)=>O('p' + i, '1220202600' + i, x[0], x[1], '', 'processing', nx3, [it(x[2], 24)], { createdAt:n - 5 * D }));
  __seed('activityLog','m1',{ id:'m1', kind:'filling', key:C[7].key, itemLabel:'Olife Gold 200mL', qty:350, method:'m:new', at:n - 900e3 });
})()`;
