// long party names, mixed item counts
module.exports = `(()=>{ const n = Date.now(), D = 864e5, td = localDateKey(n), nx = ppNextWorkingDay(td), nx2 = ppNextWorkingDay(nx), nx3 = ppNextWorkingDay(nx2), K = [...__db.get('catalogItems').values()];
 const it = (i, q)=>({ key:K[i % K.length].key, name:K[i % K.length].name, size:K[i % K.length].size, qty:q });
 const O = (id, nm, city, tr, st, day, items, x)=>__seed('orders', id, Object.assign({ id, orderNumber:'1229-' + id, customerId:'x' + id, customerName:nm, customerCity:city, transportName:tr, status:st, stockDeducted:true, createdAt:n - 5 * D, dispatchOn:day, items }, x || {}));
 O('q1','Shree Balaji Ayurvedic and Unani Medical Agency','Muzaffarnagar','New Bharat Golden Transport Co','processing', ppPrev(td), [it(0,964),it(1,166),it(3,120)]);
 O('q2','Al Hamd Unani Dawakhana and General Store','Rampur','Bilal Transport','processing', td, [it(4,120),it(5,720),it(6,480),it(8,240)]);
 O('q3','M/S Kanhaiya Lal Ram Swaroop and Sons','Kanpur','Agarwal Roadways','packed', td, [it(7,48)]);
 O('q4','Hakim Ajmal Khan Tibbiya Medicos Aligarh','Aligarh','','processing', nx, [it(9,400)]);
 O('q5','Shri Krishna Pansari Bhandar Wholesale','Agra','City Cargo','packed', nx, [it(10,96),it(11,144)]);
 O('q6','National Perfumery Works and Chemicals','Kannauj','','processing', nx3, [it(12,80)]);
 O('q7','Mohammad Yusuf Mohammad Yaqoob and Brothers','Srinagar','Kashmir Cargo','processing', nx3, [it(13,964),it(2,3)]);
 O('q8','New Noor Attar House','Lucknow','','pending', '', [it(2,3)]);
})()`.replace('ppPrev(td)', 'localDateKey(n - D)');
