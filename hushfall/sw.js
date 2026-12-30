// Local, immutable release. The offline test checks the inventory against disk.
const release="131-ff457cabdd89", prefix="hushfall-quay-", cacheName=prefix+release;
const assets={
  "index.html": "iviztudJ5icPAvrFT42ruNmlNBCyP7u+6+xRonnKw/s=",
  "manifest.webmanifest": "tvpxwD14yVE0lqg1ig6MI034pOIk2X+wrMZaPPh+Pmg=",
  "hushfall-180.png": "VTHCdhDpw/NalZwpi4YV3xmzek43CrLEcP4GiSy7dow=",
  "hushfall-192.png": "0u59dd3C+7cujcdkPqKKFgRsO6ITDlnLwOI5nfhbllY=",
  "style.css": "8IqAwaMYLDJGd6Acw1P5sOEKwgLX5EJSaLHlApyj1KU=",
  "story.css": "PFhsT5DEvIvgwyad0Fd8VC+K6CFmqqh+zkpDHACgWaM=",
  "creator.css": "rc1Fn98FJMwIE5IdUUbVv92Yabri6G+G9/vYIeCL140=",
  "predator.css": "+fymvwTNzyaY7JWcyPLqGpzSmoY/UnL1c6VHRbU5pLs=",
  "town.css": "2qCr3jcLY4loZI8NT7a/IBrIxLcQJj27hxHiqw7aFsE=",
  "coach.css": "u6MiVt3Jg6EgtiZ5N5RbcSWG3ipK6me9nsxRceFjuQo=",
  "interface.js": "BrRbpMLXgUcsxzxo1uBe+pEAtexc6fwoS4VSQMHJO0Q=",
  "three.min.js": "FwxnifQyF8lrMXD0tC+v4TXef3zUhJekIY+XV+4dSfo=",
  "settings.js": "FF4m1HJbRWo7XMzyD2kIyY7rCShNx1ZCc6TDp+k1qEM=",
  "look.js": "tt96S8VbGrMg0YEZRKriVTs6yNRy4s6AKZFliueVWAw=",
  "city.js": "d/8/OWA3WhONSy0eLgxkaBSZxotUyvwGDtOxZKcYMHo=",
  "east-quay.js": "fCQznbQ5mrl/X1qCV2oPxGuck8DE7lnI88sPL+8XpIU=",
  "world.js": "DFbz64/3iEvKAcsYlwyFBZsrBj1NaMo9oPTlMuBT33U=",
  "audio.js": "Gz5a2r0mT4fNTHYMDMbBS5bciyVhVsEFd33ncI0OqIY=",
  "light.js": "9BjYWM7PuCoW4eNokA3l+YAedQ6Dj5cD6RXTVdlgqAc=",
  "senses.js": "ZW7xdT01JdX2H+DGZbxz0yGWs7S29We9uEivVgx5y5w=",
  "people.js": "C2Vfx7kg+kyKHdSdKWjEEMAm6Qt0Uv/9UQ4+FmmvQvE=",
  "player.js": "83lZWgrlWTeiBxMdgWmzrw2igLDz33vKNd/UzdQh+vY=",
  "suspicion.js": "MckXGzLOzKEWocmimX7JP5BqPtlBlHK95Be2CGJtWjE=",
  "hunger.js": "OV73yvD+0cXdeLUAmP2pKaRqwwE7T0SUE12Z/s7Q4Zc=",
  "upgrades.js": "OBKDbRsnSByJ4dBUkI7euLrRdCuvAjDCST2/CQPPUtY=",
  "carry.js": "xfHUqsQwp5OlDmdmIgUPRff85g9GKLXaludNXKWJ0YA=",
  "heave.js": "QFxB8iK+J/xqarL0Uy1UCUqq37aXvX/6Yfd7KhNkufs=",
  "interiors.js": "P5zxD8QWow4PStckSLNUet64zF455AWW9ZN/PGsLFVY=",
  "story.js": "VsK1sFLji3G4QNNw6D0brdxnXH+HSJxyR++QKDFviWo=",
  "money.js": "M3/WnZi7jtwO04+xgJ4h6VIP2mwrY1K6zMUq2zREVBY=",
  "jobs.js": "s2shRYOtK0gPpmt6I5q00wGZQmhk3LyZoF3ybSjbmVg=",
  "work.js": "0vQYUmWD0PgytdYZXeRfksND7SUeQpPFdS2louyT4+o=",
  "coach.js": "fMKon++wzUme9pKjHIt6PCVopj4y4FiE646eGhnZL2g=",
  "chores.js": "hoLpsz3j6ZOqWtiSeTJtpt9bDkmHPFbOg9AOsUEdiRg=",
  "shops.js": "A442WxFvAaE6R5CUCAAPHtTIxdapbubjzbYmxc0hxws=",
  "talk.js": "YH5zCPxgBAJtHTzeH2ilsZV6kNYLIttSj4Hm/fTsju8=",
  "customers.js": "pbQL/1Oa3G9gIqKSp9q+v8sb2q44XWAC/Kl/TdjQNSE=",
  "haunt.js": "hX5scqUWGMyu9Q6EHjIYOg0ngz4BK3w5IqSKS9SG7dg=",
  "walks.js": "Qem52y2fNVHi29+ii/Q0+RuHHivU/dbaXXQ0GliXGAA=",
  "trail.js": "EMWauvCwUPEXDc+HL12UxpgidSns945kj7Eij70m878=",
  "blood.js": "iwVmTZwq8G92Yq284NA0WR6CVE9F/x20VQqGgnxw8C8=",
  "town.js": "lXlT01m0M6Deh/nROQptyFFQpjEnY+jhbwBos6XkzgE=",
  "hides.js": "qn/CNjglskelvrtfh4g3MA1/EtCpaFeH7GNxIvNXwOY=",
  "life.js": "6VJj7epo01FXG6cyQTW/rO40zxg0Pw0IJ5CsNcpXhnM=",
  "crowd.js": "WBnV6nIV2zlztVX84Rn5j/CdYUJP9iucSo4ozzsgDbM=",
  "days.js": "AmNL19bDGI/au6v1O/X/g6LrArruPQmyzEDKtazbwWA=",
  "common.js": "CYx77iktSSqG1U+Lky0M/vDervysAA9Yi3YPQyZSoI4=",
  "first-hunger.js": "jS+FvB/5m4NVuAkRi1TAUHgQgkYV2F3S12FQMcoOpd0=",
  "quay-weather.js": "YSErkdgKB8QbJ1MLILAG1+kr7AgguFMvzD0HUvzA2r4=",
  "predator.js": "JIs4xC+JFbC2TgK96XIx//+YLyUQ49XoeDFzJw9fUKc=",
  "sights.js": "I0dbIOj9GK5wHoGk2xwY4UvHX04Bny/a2k4rk8bvTsg=",
  "borrow-voice.js": "pgbCAptMd6o9IuplDJDMA5AmtppBbVwOMHYDQzUq/Ag=",
  "street-powers.js": "RT8CPx1SOl4yDLL/duKH5Ybb2yM1vgogD5ykbCps70A=",
  "evolution.js": "rPW3dUhl6BJDe9+OiW0bmdTbciCP1K+WzdtvSdUA+Z8=",
  "regulars.js": "nt/ufwBH6euR5IAIxQCTpdoS1QlH9ZFhsLjx6qzENiU=",
  "shift-talk.js": "XbwRR3paXh3Bu1TsP5LtNIOAJMktVP3QznVx+KLr72A=",
  "humanity.js": "+JnZCp3EbU1KrX3W03M3Ivzi54AyONO7EDmaUBWGgtU=",
  "watch.js": "jQfaHKD12m+IzpVbjRktmwKegnzQVrPAx66e9XxU2lI=",
  "first-use.js": "04E5K/Quwz5Pz+HFG5fRNKbCy3/HnHn0rkyjL0WlFB4=",
  "periods.js": "OUMLnhsjFhgLVvtS29bFCAWfXuaHiB1oNStCq2Mx6OU=",
  "witness.js": "G8soEpGj6g3E3UfNcmeEaAeD+PgKTRm21S/2RN2tAtQ=",
  "echoes.js": "TBJO2FtDirqOvFcJY7mJhxZe4oa0RxRY9/cBuvtpLEk=",
  "long-night.js": "olW1RrFBW4riP5fGErumG3s1mAYmo8/e+oZIfsYIhVc=",
  "nave.js": "ce61H6jHerl/RgLKli0ORcQv0yR6KdARaQz/hXbHICw=",
  "cathedral.js": "Idv+z0bKgGTMn9f7hPUkXXBC/6IgZeX9m3LDMrR8ND0=",
  "empire.js": "sa83O4zVTDjvRN9msSqBwARx1OwtQNrHzG/QE4pWLKQ=",
  "after-hours.js": "LmnskUoAT1vB3/HQ1do1DIFA62i/09xFm5FktMqNF8w=",
  "third-whistle.js": "gjl84iBPfeoPfd3w2DI7229mIbZPcskoyLL14SE38p4=",
  "map.js": "DP3nYL58mAbPCwErG8ofW049yyIvde4XBUkKsAZPXuo=",
  "journeys.js": "xO9kO9WTmqyJZOCQ1gPtU6dXGvee/PQwBo6sgzt5wuU=",
  "refuge.js": "VOyUMJoXTpk4tqQrds5HhlzlW6tr4Ee8Qj5NgVNjmms=",
  "takedowns.js": "qt+VtTJ8+Nxqjq1RLhFZs25Aaht7kcXvBcFYX8Umqjs=",
  "apartment.js": "lYm9KGCYitDh+7FkfBHgPvMLg9Px2ZkMqUZgD9dOCcY=",
  "change.js": "zdDmZfyZu99kRZzMekJY5+oQ0OUdu7iYg1L3BYuCUQA=",
  "game.js": "CjqgxTyDM1fQunfqJEW+MipN2DjoNtkIrhzLu6gYvcY=",
  "creator.js": "lZ7YGUmacS3XW8AzGk8QEe6O9md0oBKpA08Ke844DUc=",
  "offline.js": "E0ZcqFyEbrzeckQ+xfKsOwmAXGW86EEceWRY75A0A1c=",
  "hushfall-512.png": "zVgnJsGDlp+r/gNILYeYjXHDauFY86/KIVLieqUQn/8=",
  "IMFeENrm28P.ttf": "/pcFu95Rr4AnGSRtRgjQjTe96VarmdmlkNqZalIhokw=",
  "BarlowCondensed-SemiBold.ttf": "e2GdFLwjJ1CanvMrCJD3CWJvfsyf9hGRwqQxTFSZ0tk="
};
const base=self.registration.scope;
const url=name=>new URL(name,base).href;
const files=Object.keys(assets);
async function broadcast(type,count=0){
  const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  for(const c of clients)if(c.url.startsWith(base))
    c.postMessage({app:"hushfall",type,count,total:files.length});
}
async function valid(response,name){
  if(!response?.ok||response.redirected||response.status!==200)return false;
  const digest=await crypto.subtle.digest("SHA-256",await response.arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(digest)))===assets[name];
}
async function save(cache,name){
  const request=url(name);
  const response=await fetch(request,{cache:"no-store",redirect:"error",mode:"same-origin"});
  if(!await valid(response.clone(),name))throw Error("Release mismatch: "+name);
  await cache.put(request,response);
}
let checking;
function verify(install=false){
  if(checking)return checking;
  checking=(async()=>{
    const cache=await caches.open(cacheName);
    let count=0;
    if(install)await broadcast("progress");
    for(let i=0;i<files.length;i+=5){
      await Promise.all(files.slice(i,i+5).map(async name=>{
        if(!await valid(await cache.match(url(name)),name)){
          await save(cache,name);
          if(!await valid(await cache.match(url(name)),name))throw Error("Cache write failed");
        }
      }));
      count=Math.min(files.length,i+5);
      if(install)await broadcast("progress",count);
    }
    if(!install)await broadcast("ready",count);
  })().catch(async error=>{await broadcast("error");throw error}).finally(()=>{checking=null});
  return checking;
}
self.addEventListener("install",e=>e.waitUntil(verify(true)));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  await verify();
  await self.clients.claim();
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await broadcast("ready",files.length);
})()));
self.addEventListener("message",e=>{
  if(!e.source?.url.startsWith(base))return;
  if(e.data==="activate")e.waitUntil(self.skipWaiting());
  if(e.data==="verify")e.waitUntil(verify());
});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET"||!r.url.startsWith(base))return;
  const name=r.url.slice(base.length).split(/[?#]/)[0]||"index.html";
  if(!Object.prototype.hasOwnProperty.call(assets,name))return;
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName),key=url(name);
    const hit=await cache.match(key);
    if(hit)return hit;
    try{await save(cache,name);return await cache.match(key)}
    catch{await broadcast("error");return Response.error()}
  })());
});
