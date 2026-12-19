const prefix='relief-relay-';
const key=prefix+version;
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>
  Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  if(!url.href.startsWith(self.registration.scope)) return;
  const file=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html';
  if(assets.includes(file)) e.respondWith(caches.open(key).then(async c=>
    (await c.match(file)) || fetch(e.request)));
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
