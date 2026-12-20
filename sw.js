// v49 · instalación segura, caché de recursos versionados y actualización offline.
const CACHE='incidencias-v49';
const ESENCIALES=['./index.html','./uso-v48.css','./js/uso-v48.js','./interfaz-v47.css','./productividad-v46.css','./js/productividad-v46.js','./escuela-v43.css','./js/escuela-v43.js','./js/revision-v42.js','./config.js','./manifest.webmanifest','./js/core-v38.js','./js/infra-v40.js'];
const OPCIONALES=['./icon-192.png','./apple-touch-icon.png','./logos/fo-blanco.png','./logos/fo-color.png','./logos/escudo-color.png','./logos/escudo-blanco.png'];
// Conservar recursos ya descargados sin volver a pedirlos al instalar.
const DIFERIDOS=['./icon-512.png','./icon-maskable-512.png','./fotos/equipo.jpg','./fotos/equipo-movil.jpg','./lib/html2canvas.min.js','./lib/jspdf.umd.min.js'];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(async c=>{
  // Forzar revalidación de la página y dependencias antes de activar la versión.
  await c.addAll(ESENCIALES.map(url=>new Request(url,{cache:'reload'})));
  await Promise.allSettled([...OPCIONALES.map(url=>c.add(url)),...DIFERIDOS.map(async url=>{
   const previo=await caches.match(url);
   if(previo)await c.put(url,previo);
  })]);
  await self.skipWaiting();
 }));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('incidencias-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 const pagina=e.request.mode==='navigate',clave=pagina?'./index.html':e.request;
 const inmutable=/-v\d+\.(?:js|css)$/.test(u.pathname)&&!u.search;
 const revalidar=pagina||/\/(config\.js|index\.json|manifest\.webmanifest)$/.test(u.pathname);
 const trabajo=caches.open(CACHE).then(async c=>{
  const previo=await c.match(clave,{ignoreSearch:pagina})||(/\/config\.js$/.test(u.pathname)?await c.match('./config.js'):undefined);
  if(inmutable&&previo)return {respuesta:previo,fondo:Promise.resolve()};
  // Entregar el recurso sin esperar la escritura en disco. waitUntil mantiene
  // viva esa operación y la actualización si la portada procede de caché.
  let escritura;
  const red=fetch(e.request,{cache:revalidar?'no-cache':'default'}).then(r=>{
   if(!r.ok)return previo&&r.status>=500?previo:r;
   escritura=c.put(clave,r.clone()).catch(()=>{});
   return r;
  }).catch(()=>previo||Response.error());
  const fondo=red.then(()=>escritura);
  if(!previo)return {respuesta:await red,fondo};
  if(!pagina)return {respuesta:previo,fondo};
  // Una conexión lenta no debe bloquear el acceso a la copia ya instalada.
  let timer;
  const local=new Promise(ok=>{timer=setTimeout(()=>ok(previo),1500);});
  const respuesta=await Promise.race([red,local]);
  clearTimeout(timer);
  return {respuesta,fondo};
 }).catch(async()=>({respuesta:await fetch(e.request).catch(()=>Response.error()),fondo:Promise.resolve()}));
 e.respondWith(trabajo.then(x=>x.respuesta));
 // waitUntil debe registrarse de forma síncrona durante el evento.
 e.waitUntil(trabajo.then(x=>x.fondo).catch(()=>{}));
});
