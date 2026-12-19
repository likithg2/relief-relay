const test = require('node:test');
const assert = require('node:assert/strict');
const {ledger} = require('./ledger');
function setup(t) {
  const db=ledger();
  t.after(db.close);
  function event(type,qty,target) {
    return {actor:'Ops',token:crypto.randomUUID(),revision:db.snapshot().revision,
      item:'Blankets',site:'Camp A',priority:2,type,qty,target};
  }
  const send=(...args)=>db.commit(event(...args));
  send('stock',10);
  send('need',12);
  return {db,event,send};
}
test('competing reservations cannot oversell',t=>{
  const {db,event,send}=setup(t);
  const second=event('reserve',8,2);
  send('reserve',8,2);
  assert.throws(()=>db.commit(second),/changed/);
  assert.throws(()=>send('reserve',8,2),/Insufficient/);
  assert.equal(db.snapshot().inventory.Blankets,2);
});
test('partial receipt reopens demand without minting depot stock',t=>{
  const {send}=setup(t);
  send('reserve',10,2);
  assert.throws(()=>send('receive',10,3));
  send('dispatch',0,3);
  assert.throws(()=>send('cancel',0,3));
  assert.throws(()=>send('receive',11,3));
  const s=send('receive',7,3);
  assert.equal(s.needs[0].open,5);
  assert.equal(s.inventory.Blankets,0);
  assert.throws(()=>send('receive',7,3));
});
test('retry is idempotent and cancellation releases stock',t=>{
  const {db,event,send}=setup(t);
  const first=event('reserve',4,2);
  db.commit(first);
  assert.equal(db.commit(first).revision,3);
  assert.throws(()=>db.commit({...first,qty:5}));
  assert.equal(send('cancel',0,3).inventory.Blankets,10);
});
test('urgency then FIFO',t=>{
  const {db,event}=setup(t);
  for(const priority of [1,3,2]) db.commit({...event('need',3),priority});
  assert.deepEqual(db.snapshot().needs.map(n=>n.id),[4,2,5,3]);
});
