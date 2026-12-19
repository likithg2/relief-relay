const {test}=require('node:test');
const assert=require('node:assert/strict');
const {appendEvent,replay}=require('./core');
test('offline event queue rejects stale or repeated writes',()=>{
  const rows=[];
  const e={token:crypto.randomUUID(),revision:0,type:'stock',actor:'Desk',item:'Meal packs',qty:7};
  appendEvent(rows,e);
  assert.equal(appendEvent(rows,e).revision,1);
  assert.throws(()=>appendEvent(rows,{...e,token:crypto.randomUUID()}),/changed/);
  assert.throws(()=>appendEvent(rows,{...e,qty:8}),/retry/);
  assert.equal(replay(rows).inventory['Meal packs'],7);
});
