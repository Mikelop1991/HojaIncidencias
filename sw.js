// v38 · HTML actualizado, recursos reutilizados y recuperación offline.
// Las peticiones de datos a Apps Script nunca pasan por esta caché.
const CACHE = 'incidencias-v38';
const ARCHIVOS = ['./index.html', './config.js', './manifest.webmanifest', './js/core-v38.js', './icon-192.png', './icon-512.png',
  './icon-maskable-512.png', './apple-touch-icon.png', './fotos/equipo.jpg', './fotos/equipo-movil.jpg',
  './logos/fo-blanco.png', './logos/fo-color.png', './logos/escudo-color.png', './logos/escudo-blanco.png', './lib/html2canvas.min.js', './lib/jspdf.umd.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c=>{
    // Los recursos decorativos o librerías no deben impedir instalar una versión.
    await c.addAll(ARCHIVOS.slice(0,4));
    await Promise.allSettled(ARCHIVOS.slice(4).map(a=>c.add(a)));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('incidencias-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  const pagina=e.request.mode==='navigate';
  const clave=pagina?'./index.html':e.request;
  // Los recursos versionados respetan la caché HTTP; los datos de configuración se revalidan.
  const revalidar=pagina||/\/(config\.js|index\.json|manifest\.webmanifest)$/.test(u.pathname);
  const trabajo=caches.open(CACHE).then(async c=>{
    const previo=await c.match(clave,{ignoreSearch:pagina}) || (/\/config\.js$/.test(u.pathname) ? await c.match('./config.js') : undefined);
    const red=fetch(e.request,{cache:revalidar?'no-cache':'default'}).then(async r=>{
      if(!r.ok){if(previo&&r.status>=500)return previo;return r;}
      try{await c.put(clave,r.clone());}catch(_){}
      return r;
    }).catch(()=>previo||Response.error());
    if(pagina)return red; // conservar la prioridad de la versión publicada
    if(previo){e.waitUntil(red);return previo;}
    return red;
  });
  e.respondWith(trabajo);
});
