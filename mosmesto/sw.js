/* Обновление только по кнопке: новая версия скачивается в фоне и ждёт, пока пользователь нажмёт «Обновить».
   При каждом выпуске меняйте номер в V (иначе браузер не увидит, что sw.js изменился). */
var V="mosmesto-v37",SHELL=["app.html","smart-search-v27.js","support-engine-v31.js","map-markers.js","map-markers.css","hero-desktop.webp","hero-mobile.webp","manifest.webmanifest","manifest-graphite.webmanifest","manifest-violet.webmanifest","manifest-teal.webmanifest","manifest-red.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png","favicon-64.png","icon-round-256.png"];
["blue","graphite","violet","teal","red"].forEach(function(i){SHELL.push(""+i+"-192.png",""+i+"-512.png")});
self.addEventListener("install",function(e){e.waitUntil(caches.open(V).then(function(c){return Promise.all(SHELL.map(function(u){return c.add(new Request(u,{cache:"reload"})).catch(function(){})}))}))});
self.addEventListener("message",function(e){if(e.data&&e.data.type==="SKIP_WAITING")self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==V&&x.indexOf("mosmesto-")===0}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){var r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin||/\/(MosMesto\.apk|android-version\.json)$/.test(u.pathname))return;
 // Проверяем свежие файлы меню при загрузке страницы и используем кэш без сети.
 if(/\/site-choice(?:-v\d+)?\.(?:css|js)$/.test(u.pathname)){
  e.respondWith(fetch(r,{cache:"no-cache"}).then(function(response){
   if(response.ok){var copy=response.clone();e.waitUntil(caches.open(V).then(function(cache){return cache.put(r,copy)}).catch(function(){}))}
   return response
  }).catch(function(){return caches.match(r,{cacheName:V}).then(function(saved){return saved||Response.error()})}));
  return
 }
 if(r.destination==="image"||/\.(?:webp|png|jpe?g|gif|svg|avif)$/i.test(u.pathname)){
  var imageOK=function(x){return x&&x.ok&&/^image\//i.test(x.headers.get("content-type")||"")};
  e.respondWith(caches.open(V).then(function(c){return c.match(r).then(function(m){if(imageOK(m))return m;return fetch(r).then(function(x){if(!imageOK(x))throw Error("Invalid image response");var clone=x.clone();c.put(r,clone).catch(function(){});return x;}).catch(function(){return c.match(r,{ignoreSearch:true}).then(function(old){return imageOK(old)?old:Response.error();});});});}));return;
 }
 var isHtml=r.mode==="navigate"||/\.html$/.test(u.pathname),isApp=/app\.html$/.test(u.pathname);
 if(isApp&&u.searchParams.get("demo")==="1"){e.respondWith(fetch(r).catch(function(){return caches.match("app.html")}));return}
 if(isHtml&&!isApp){ /* сайт: всегда свежий, из кэша только без сети */
  e.respondWith(fetch(r).catch(function(){return caches.match(r,{ignoreSearch:true}).then(function(m){return m||caches.match("app.html")})}));return}
 /* приложение и его файлы: из кэша установленной версии */
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(function(m){return m||fetch(r).then(function(x){if(x&&x.ok){var c=x.clone();caches.open(V).then(function(h){h.put(r,c)})}return x}).catch(function(){return isApp?caches.match("app.html"):Response.error()})}))});
self.addEventListener("notificationclick",function(e){e.notification.close();e.waitUntil(clients.openWindow("app.html#books"))});
