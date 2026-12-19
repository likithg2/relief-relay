const {test} = require('node:test');
const assert = require('node:assert/strict');
const {server} = require('./server');
const {once}=require('node:events');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
test('origin checks, replay, competing HTTP clients and persistent recovery',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'relay-'));
  const file=path.join(root,'test.db');
  async function start() {
    const app=server(file).listen(0,'127.0.0.1');
    await once(app,'listening');
    const origin='http://127.0.0.1:'+app.address().port;
    const post=(data,source=origin)=>fetch(origin+'/board',{method:'POST',
      headers:{origin:source,'content-type':'application/json'},body:JSON.stringify(data)});
    return {app,origin,post};
  }
  const {app,origin,post}=await start();
  const e={token:crypto.randomUUID(),actor:'A',revision:0,type:'stock',item:'Blankets',qty:7};
  try {
    assert.equal((await post(e,'http://example.org')).status,403);
    const replies=await Promise.all([post(e),post({...e,token:crypto.randomUUID()})]);
    assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
    assert.equal((await fetch(origin+'/relay.db')).status,404);
    const next={...e,token:crypto.randomUUID(),revision:1};
    await post(next);
    assert.equal((await (await post(next)).json()).revision,2);
  } finally {app.close();await once(app,'close');}
  const restart=await start();
  t.after(async()=>{
    restart.app.close();
    await once(restart.app,'close');
    fs.unlinkSync(file);
    fs.rmdirSync(root);
  });
  assert.equal((await (await fetch(restart.origin+'/board')).json()).inventory.Blankets,14);
});
