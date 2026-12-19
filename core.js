'use strict';
const items = ['Water cases','Meal packs','Blankets','Hygiene kits'];
function requireValid(test, message='Invalid entry') {
  if (!test) throw new RangeError(message);
}

function replay(rows) {
  const s = {items,inventory:Object.fromEntries(items.map(i=>[i,0])),needs:[],loads:[],history:[],revision:0};
  for (const row of rows) {
    const e = JSON.parse(row.payload);
    const description = apply(s,e,row.seq);
    s.history.unshift({id:row.seq,stamp:row.stamp,description,actor:e.actor});
    s.revision = row.seq;
  }
  s.needs.sort((a,b)=>b.priority-a.priority || a.id-b.id);
  return s;
}

function apply(s,e,id) {
  const {actor,type,item,qty,site,priority,target} = e;
  const label = v => typeof v==='string' && v.trim().length>0 && v.length<=64;
  const amount = Number.isSafeInteger(qty) && qty>0 && qty<=100000;
  requireValid(label(actor),'Enter an operator alias');
  if (type==='stock') {
    requireValid(items.includes(item) && amount);
    s.inventory[item]+=qty;
    return 'Received '+qty+' '+item+' at depot';
  }
  if (type==='need') {
    requireValid(items.includes(item) && amount && label(site) && [1,2,3].includes(priority));
    s.needs.push({id,site,item,priority,qty,open:qty,delivered:0});
    return site+' requested '+qty+' '+item;
  }
  if (type==='reserve') {
    const need = s.needs.find(n=>n.id===target);
    requireValid(need && amount && qty<=need.open && qty<=s.inventory[need.item],'Insufficient stock or open demand');
    need.open-=qty;
    s.inventory[need.item]-=qty;
    s.loads.unshift({id,need:target,qty,state:'Reserved',site:need.site,item:need.item});
    return 'Reserved '+qty+' '+need.item+' for request #'+target;
  }
  const load = s.loads.find(l=>l.id===target);
  requireValid(load,'Unknown load');
  const n = s.needs.find(x=>x.id===load.need);
  if (type==='cancel' && load.state==='Reserved') {
    load.state='Cancelled';
    n.open+=load.qty;
    s.inventory[n.item]+=load.qty;
    return 'Released load #'+target;
  }
  if (type==='dispatch' && load.state==='Reserved') {
    load.state='In transit';
    return 'Dispatched load #'+target;
  }
  if (type==='receive' && load.state==='In transit') {
    requireValid((amount || qty===0) && qty<=load.qty,'Check receipt quantity');
    load.state='Closed';
    load.received=qty;
    n.delivered+=qty;
    n.open+=load.qty-qty;
    return 'Load #'+target+' received '+qty+' of '+load.qty+' at '+n.site;
  }
  throw new RangeError('Invalid load transition');
}

function appendEvent(rows,e) {
  requireValid(e && typeof e.token==='string' && /^[a-f0-9-]{36}$/.test(e.token));
  const raw=JSON.stringify(e);
  const old=rows.find(row=>row.token===e.token);
  if(old) {
    requireValid(old.payload===raw,'Conflicting retry');
    return replay(rows);
  }
  requireValid(rows.length===e.revision,'Board changed. Refresh and review before retrying.');
  const entry={token:e.token,seq:rows.length+1,payload:raw,stamp:new Date().toISOString()};
  const result=replay([...rows,entry]);
  rows.push(entry);
  return result;
}
if(typeof module!=='undefined') module.exports={apply,replay,requireValid,appendEvent};
