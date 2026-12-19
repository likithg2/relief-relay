'use strict';
const {timingSafeEqual}=require('node:crypto');
const roles=new Map([
  ['observer',[]],['depot',['stock','dispatch']],
  ['dispatcher',['need','reserve','cancel']],['receiver',['receive']]
]);
function policy(origin,credentials) {
  const url=new URL(origin);
  if(url.protocol!=='https:' || origin!==url.origin) throw new Error('Set a canonical HTTPS origin');
  const users=Object.entries(JSON.parse(credentials));
  const used=new Set();
  if(!users.length) throw new Error('No operators configured');
  for(const [name,{role,token}] of users) {
    if(!/^[A-Za-z0-9_-]{1,40}$/.test(name)||!roles.has(role)||typeof token!=='string'||
       !/^[a-f0-9]{64}$/.test(token)||used.has(token)) throw new Error('Invalid operator configuration');
    used.add(token);
  }
  function identify(header) {
    if(!header?.startsWith('Basic ')) return null;
    const [id,key]=Buffer.from(header.slice(6),'base64').toString().split(':');
    if(!key||!/^[a-f0-9]{64}$/.test(key)) return null;
    const user=users.find(([name])=>name===id);
    if(!user||!timingSafeEqual(Buffer.from(user[1].token),Buffer.from(key))) return null;
    return {id,role:user[1].role,allowed:roles.get(user[1].role)};
  }
  return {host:url.host,origin,identify};
}
module.exports={policy};
