'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {ledger} = require('./ledger');
function server(file,access) {
  const db=ledger(file);
  const files=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]);
  const app=http.createServer(async (req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    const host='127.0.0.1:'+app.address().port;
    function json(code,value) {
      res.writeHead(code,{'Content-Type':'application/json'});
      res.end(JSON.stringify(value));
    }
    if(req.headers.host!==(access?.host||host)) return json(403,'Unexpected host');
    let user;
    if(access) {
      if(req.headers['x-forwarded-proto']!=='https') return json(403,'HTTPS required');
      user=access.identify(req.headers.authorization);
      if(!user) {
        res.setHeader('WWW-Authenticate','Basic realm="Relief Relay"');
        return json(401,'Operator sign-in required');
      }
    }
    try {
      if(req.method==='GET' && files.has(req.url)) {
        const [name,type]=files.get(req.url);
        const contents=fs.readFileSync(path.join(__dirname,name));
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});
        return res.end(contents);
      }
      if(req.url!=='/board') return json(404,'Unknown resource');
      if(req.method==='GET') return json(200,{...db.snapshot(),user});
      if(req.method!=='POST' || req.headers.origin!==(access?.origin||'http://127.0.0.1:'+app.address().port) ||
          req.headers['content-type']!=='application/json') return json(403,'Rejected origin or format');
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req) {
        body+=chunk;
        if(body.length>4096) return json(413,'Too large');
      }
      const entry=JSON.parse(body);
      if(user) {
        if(!user.allowed.includes(entry?.type)) return json(403,'Action outside your role');
        entry.actor=user.id;
      }
      return json(200,{...db.commit(entry),user});
    } catch(err) {
      if(err instanceof RangeError) return json(409,err.message);
      if(err instanceof SyntaxError) return json(400,'Invalid JSON');
      return json(500,'Unable to load the ledger');
    }
  });
  app.on('close',db.close);
  return app;
}
if(require.main===module) server('relay.db').listen(4187,'127.0.0.1',()=>{
  console.log('Relief Relay · http://127.0.0.1:4187');
});
module.exports={server};
