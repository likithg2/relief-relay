'use strict';
const localStore=new Promise((resolve,reject)=>{
  const r=indexedDB.open('relief-relay-1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('ledger');
  r.onsuccess=()=>resolve(r.result);
  r.onerror=()=>reject(new Error('Storage unavailable. Enable site data.'));
});
async function transaction(fn,write=false) {
  const db=await localStore;
  return new Promise((resolve,reject)=>{
    let answer;
    const tx=db.transaction('ledger',write?'readwrite':'readonly');
    const store=tx.objectStore('ledger');
    const request=store.get('events');
    request.onsuccess=()=>{
      try {
        const rows=request.result||[];
        answer=fn(rows);
        if(write) store.put(rows,'events');
      } catch(error) { tx.abort(); reject(error); }
    };
    tx.oncomplete=()=>resolve(answer);
    tx.onabort=()=>reject(new Error('Unable to commit the ledger. Check storage.'));
  });
}
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('relay-board'):null;
if(channel) channel.onmessage=()=>show('Updated in another tab. Refresh before recording.');
async function localBoard(options) {
  if(!options.body) return transaction(replay);
  const result=await transaction(rows=>appendEvent(rows,JSON.parse(options.body)),true);
  channel?.postMessage('refresh');
  return result;
}
function validateTransfer(rows) {
  if(!Array.isArray(rows)||rows.length>10000) throw new Error('Invalid ledger size');
  const tokens=new Set();
  rows.forEach((row,i)=>{
    const e=JSON.parse(row.payload);
    if(e.revision!==i||row.seq!==i+1||row.token!==e.token||tokens.has(e.token)||
      typeof e.token!=='string'||!/^[a-f0-9-]{36}$/.test(e.token)||!Number.isFinite(Date.parse(row.stamp)))
      throw new Error('Invalid event sequence');
    tokens.add(e.token);
  });
  replay(rows);
}
function enableTransfers() {
  document.getElementById('mode').textContent='OFFLINE DEPOT · DATA ON THIS BROWSER ONLY';
  const section=document.getElementById('transfer');
  section.hidden=false;
  document.getElementById('archive').onclick=async()=>{
    try {
      const rows=await transaction(rows=>rows);
      const a=document.createElement('a');
      a.download='relay-ledger-'+rows.length+'.json';
      a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    } catch(error) { show(error.message); }
  };
  document.getElementById('import').onchange=async e=>{
    try {
      const file=e.target.files[0];
      if(!file) return;
      if(file.size>5000000) throw new Error('Maximum backup size is 5 MB');
      const incoming=JSON.parse(await file.text());
      validateTransfer(incoming);
      if(!confirm('Apply trusted ledger through revision '+incoming.length+'?')) return;
      await transaction(rows=>{
        if(rows.length>=incoming.length||rows.some((r,i)=>r.payload!==incoming[i].payload))
          throw new Error('No new entries or history diverges. Your local ledger was preserved.');
        rows.push(...incoming.slice(rows.length));
      },true);
      channel?.postMessage('refresh');
      await request();
    } catch(error) { show(error.message); }
    finally { e.target.value=''; }
  };
}
enableTransfers();
