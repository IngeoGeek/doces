const cacheName='doces-shell-202',files=['./','./index.html','./bank.js','./layouts.js','./notes.js','./reader.js','./app.js?v=2','./pdf.js?v=2','./style.css?v=2','./manifest.webmanifest','./icon192.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('doces-shell-')&&name!==cacheName)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
 if(r.url.endsWith('.ogg')){
 const saved=await (await caches.open('doces-audio')).match(r.url);
 if(!saved)return fetch(r);
 const m=/bytes=(\d*)-(\d*)/.exec(r.headers.get('range')||'');if(!m)return saved;
 let data=await saved.arrayBuffer(),n=data.byteLength,start=m[1]?+m[1]:Math.max(0,n-Number(m[2])),end=m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1;
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
 return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/ogg','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':end-start+1}});
 }
 let c=await caches.open(cacheName);
 if(r.mode==='navigate'){try{let response=await fetch(r);if(response.ok)return response}catch{}return c.match('./index.html')}
 return await c.match(r)||fetch(r);
 })())
});

