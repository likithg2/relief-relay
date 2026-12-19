'use strict';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'relay-browser-'));
for(const file of ['server.js','ledger.js','core.js','index.html','style.css','app.js'])
  fs.copyFileSync(path.join(__dirname,file),path.join(root,file));
if(process.argv.includes('--offline')) {
  const scripts=['core.js','local-board.js','app.js'].map(name=>fs.readFileSync(path.join(__dirname,name),'utf8'));
  fs.writeFileSync(path.join(root,'app.js'),scripts.join('\n'));
}
fs.appendFileSync(path.join(root,'app.js'),`
async function settle() {
  while(busy) await new Promise(resolve=>setTimeout(resolve,25));
}
async function runScenario() {
  await settle();
  f.type.value='stock';
  f.type.onchange();
  f.qty.value='10';
  form.requestSubmit();
  await settle();
  f.type.value='need';
  f.type.onchange();
  f.site.value='Camp 07';
  f.qty.value='10';
  form.requestSubmit();
  await settle();
  document.querySelector('#queue button').click();
  await settle();
  document.querySelector('#loads button').click();
  await settle();
  document.querySelector('#loads input').value='7';
  window.confirm=()=>true;
  document.querySelector('#loads button').click();
  await settle();
  if(typeof localBoard==='function') {
    const backup=await transaction(rows=>rows);
    validateTransfer(backup);
    if(backup.length!==5) throw new Error('Ledger did not persist');
  }
  if(el('queue').textContent.includes('7 of 10 delivered · 3 unallocated') &&
      state.inventory['Water cases']===0 && state.revision===5)
    await fetch('/passed');
}
runScenario().catch(e=>fetch('/failure?'+encodeURIComponent(e.message+' '+el('message').textContent)));
`);
const app=require(path.join(root,'server.js')).server();
const browser=process.env.BROWSER_BIN || (process.platform==='win32'
  ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : 'google-chrome');
app.listen(0,'127.0.0.1',()=>{
  const child=spawn(browser,['--headless','--disable-gpu','--no-first-run',
    '--user-data-dir='+path.join(root,'profile'),'http://127.0.0.1:'+app.address().port],{stdio:'ignore'});
  const timeout=setTimeout(()=>finish(1),30000);
  function finish(code) {
    clearTimeout(timeout);
    console.log(code?'Browser scenario failed':'Partial handoff verified');
    child.kill();
    app.close();
    process.exitCode=code;
  }
  app.on('request',req=>{ console.log(req.url); if(req.url==='/passed') finish(0); });
});
