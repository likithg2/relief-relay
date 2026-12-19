const {test}=require('node:test');
const assert=require('node:assert/strict');
const {policy}=require('./access');
const {randomBytes}=require('node:crypto');
const {server}=require('./server');
const {once}=require('node:events');
test('shared mode binds each operation to the authenticated operator',async t=>{
  const token=randomBytes(32).toString('hex');
  const origin='https://dispatch.example.org';
  const config=policy(origin,JSON.stringify({desk:{role:'dispatcher',token}}));
  const app=server(':memory:',config).listen(0,'127.0.0.1');
  await once(app,'listening');
  t.after(()=>app.close());
  const data={actor:'Fake',qty:1,site:'A',priority:2,item:'Blankets',revision:0,token:crypto.randomUUID()};
  function send(key,action,source=origin) {
    return new Promise((resolve,reject)=>{
      const req=require('node:http').request({hostname:'127.0.0.1',port:app.address().port,path:'/board',
        method:'POST',auth:'desk:'+key,headers:{host:config.host,origin:source,
        'x-forwarded-proto':'https','content-type':'application/json'}},res=>{
        let output='';
        res.on('data',chunk=>{output+=chunk;});
        res.on('end',()=>resolve({code:res.statusCode,body:JSON.parse(output)}));
      });
      req.on('error',reject);
      req.end(JSON.stringify({...data,type:action}));
    });
  }
  assert.equal((await send('incorrect','need')).code,401);
  assert.equal((await send(token,'stock')).code,403);
  assert.equal((await send(token,'need','https://other.example.org')).code,403);
  const saved=await send(token,'need');
  assert.equal(saved.code,200);
  assert.equal(saved.body.history[0].actor,'desk');
});
