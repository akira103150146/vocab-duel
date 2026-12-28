// 離線可玩：自己的檔案「先抓網路、抓不到用快取」，所以更新後馬上看得到新版；字型抓過一次就用快取
const CACHE="vd-v16";
const CORE=["./","duel.html","verbs.html","lesson.html","teach.html","teach.css","teach.js","lesson-core.js","guide.html","sheet.html","lessons/config.json","lessons/index.json","manifest.json","icon.svg","sets/index.json"];
const keyOf=u=>{const x=new URL(u,self.location);return x.origin===self.location.origin?x.origin+x.pathname.replace(/index\.html$/,""):x.href};
async function save(c,url){const r=await fetch(url,{cache:"no-store"});if(r.ok)await c.put(keyOf(url),r.clone());return r}
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);await Promise.all(CORE.map(u=>save(c,u)));
  const list=await (await c.match(keyOf("sets/index.json"))).json();
  await Promise.all(list.map(x=>save(c,"sets/"+x.file).catch(()=>{})));
  const les=await (await c.match(keyOf("lessons/index.json"))).json();
  await Promise.all(les.map(x=>save(c,"lessons/"+x.id+".json").catch(()=>{})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith("vd-")&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const req=e.request;if(req.method!=="GET")return;
  const u=new URL(req.url),own=u.origin===self.location.origin,font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!own&&!font)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),key=keyOf(req.url),hit=await c.match(key);
    if(font&&hit)return hit;
    // 自己的檔案每次都跟伺服器確認（沒改只回 304），瀏覽器快取才不會讓白板一直用舊版程式
    const net=fetch(req,own?{cache:"no-cache"}:{}).then(r=>{if(r.ok||r.type==="opaque")c.put(key,r.clone());return r});
    if(!hit)return net;
    // 網路很慢時 4 秒後先用快取
    return Promise.race([net.then(r=>r.ok?r:hit),new Promise(ok=>setTimeout(()=>ok(hit),4000))]).catch(()=>hit);
  })());
});
