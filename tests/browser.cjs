/* Navegador real, datos sintéticos, red de Google bloqueada. */
const {chromium,webkit}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const types={'.css':'text/css','.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)),file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
});
async function comprobar(browser,base,mobile){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:900},isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const errors=[];
 let page;
 async function abrirPagina(){
   page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
 }
 await abrirPagina();
 let descartar=true,avisos=0;
 context.on('dialog',d=>{avisos++;return descartar?d.accept():d.dismiss()});
 await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await context.addInitScript(()=>{
  const make=(key,nombre,km)=>({key,nombre,ap1:'Ficticio',ap2:'',fijos:km?[0]:[],km:km?[12.5,0,0,0,0]:undefined,dias:[],estado:'pendiente',actualizado:'',por:'',datos:{conteo:[null,null,null,null,null],partidos:null,ausencias:null,sust:null,km:null,peajes:null,obs:''}});
  const month={mes:'Diciembre',anio:2026,mesNum:12,festivos:{},cerrado:false,grupos:{'Zona prueba':[make('M1','Ana',true),make('M2','Luis',false)]}};
  const user={persona:'Administración ficticia',grupos:['Zona prueba'],admin:true,responsables:['Responsable ficticio'],contactos:[{persona:'Prueba Ejemplo',grupos:['Zona prueba'],codigo:'PRIVADO'}],meses:['Diciembre'],mesActual:'Diciembre',cerrados:[],fechaCierre:{},fechaManual:{},cierreDia:3,version:'2026-12-21.1'};
  const ase={mes:'Diciembre',ordenMes:'Diciembre',filas:[['20','Persona ficticia A',0,12.5,-4.25,2,100,1.5],['10','Persona ficticia B',0,0,0,0,0,0]],extras:[],totales:[0,12.5,-4.25,2,100,1.5],avisos:[],complementos:[],estados:{'20':{total:1,ok:1},'10':{total:1,ok:0}},anterior:{mes:'Noviembre',v:{'20':[0,12.5,-4.25,2,0,1.5]}}};
  const clone=v=>JSON.parse(JSON.stringify(v));window.__sent=[];window.__copied='';
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copied=t}}});
  window.API_MOCK=async b=>{
   window.__sent.push(clone(b));
   switch(b.action){
    case 'inicio':return window.__cerrado?{...clone(user),admin:false,cerrados:['Diciembre'],datos:{...clone(month),cerrado:true}}:{...clone(user),datos:clone(month)};
    case 'mes':return clone(month);
    case 'planMes':return {mes:'Enero',origen:'Diciembre',anio:2027,existentes:['Diciembre']};
    case 'misDatos':return {responsable:b.responsable,cerrado:false,km:0,partidos:0,sust:0,peajes:0,obs:''};
    case 'resumen':return {meses:['Diciembre'],filas:{Diciembre:[['Zona prueba','Ana Ficticio',1,1.5,0,0,12.5,0]]},resp:[],generado:new Date().toISOString()};
    case 'asesoria':await new Promise(ok=>setTimeout(ok,600));return clone(ase);
    case 'historial':return {cambios:[]};
    case 'lote':return b.items.map(it=>{if(it.action==='guardarMonitor'){const p=it.params,m=month.grupos[p.grupo].find(x=>x.key===p.key);if(m){m.estado='guardado';m.dias=p.dias;Object.assign(m.datos,p);}}return {ok:true,data:{actualizado:new Date().toISOString()}};});
    default:throw Error('Acción no prevista en prueba: '+b.action);
   }
  };
 });
 await page.goto(base);
 if(mobile){
   await page.goto(base+'?c=TEST&vista=1');
   assert.equal(new URL(page.url()).search,'?vista=1');
 }else{
   await page.locator('#entrar').click();
   assert.match(await page.locator('#loginErr').textContent(),/código/);
   await page.locator('#codigo').fill('TEST');await page.locator('#entrar').click();
 }
 await page.locator('.mon[data-k="M1"]').waitFor({state:'visible'});
 assert.equal(await page.locator('.tareas46').count(),1);
 assert.equal(await page.locator('#prioridad46').isDisabled(),true);
 assert.equal(await page.locator("#prioridad46").isVisible(),false);
 assert.equal(await page.locator(".avance strong").textContent(),"0%");
 const banner=page.locator('#instNo');if(await banner.isVisible())await banner.click();
 assert.equal(await page.locator('.rapido').count(),1);
 await page.click('.rapido');
 await page.click('#deshacer48');
 assert.equal(await page.locator('.rapido').count(),1);
 assert.equal(await page.evaluate(()=>window.__sent.some(b=>b.action==='lote')),false);
 await page.click('.mon[data-k="M1"]');
 await page.click('[data-paso48="1"]');
 assert.match(await page.innerText('#fNombre'),/Luis/);
 await page.click('[data-paso48="-1"]');
 await page.fill('#obs','Borrador de ficha');
 await page.click('.dia[data-d="7"]');
 await page.reload();
 await page.click('.volver48');
 assert.equal(await page.inputValue('#obs'),'Borrador de ficha');
 assert.equal(await page.getAttribute('.dia[data-d="7"]','aria-pressed'),'true');
 // El cierre de la ficha utiliza history.back(), que es asíncrono.
 await page.evaluate(()=>window.addEventListener('popstate',()=>{window.__listaActiva=true},{once:true}));
 await page.click('#cerrarFicha');
 await page.waitForFunction(()=>window.__listaActiva&&!location.hash);
 await page.click('#tabMis');
 await page.fill('#mKm','15,5');
 // Segunda recarga en la misma pestaña, sin perder el dato con el teclado abierto.
 await page.reload();
 await page.click('#tabMis');
 assert.equal(await page.inputValue('#mKm'),'15,5');
 // Comprobar persistencia en una pestaña nueva del mismo dispositivo.
 await page.close();
 await abrirPagina();
 await page.goto(base);
 await page.click('#tabMis');
 assert.equal(await page.inputValue('#mKm'),'15,5');
 await page.click('[data-tab="monitores"]');
 assert.equal(await page.locator('.gestion-mes').getAttribute('open'),null);
 await page.locator('.gestion-mes summary').click();await page.locator('#btnBloq').waitFor();
 await page.locator('.gestion-mes summary').click();
 await page.locator('[data-rf="hechos"]').click();await page.locator('#restablecer').click();
 const cuadro=await page.locator('#buscar').elementHandle();
 await page.fill('#buscar','Sin coincidencia');
 assert.equal(await page.locator('#siguiente43').isVisible(),false);
 await page.locator('#buscar').fill('Ficticio Ána');
 assert.equal(await cuadro.evaluate(el=>el===document.activeElement),true);
 assert.equal(await page.locator('#siguiente43').isVisible(),true);
 await page.waitForFunction(()=>document.querySelectorAll('.mon[data-k]').length===1);
 assert.equal(await page.locator('.mon[data-k]').getAttribute('data-k'),'M1');
 await page.locator('#buscar').fill('');await page.locator('.mon[data-k="M2"]').waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 // Atrás debe poder cancelarse sin salir de la ficha ni perder lo escrito.
 await page.click('.mon[data-k="M1"]');
 await page.fill('#obs','Seguir editando');
 descartar=false;
 const previos=avisos;
 const dialogo=page.waitForEvent('dialog');
 await page.evaluate(()=>history.back());
 await dialogo;
 await page.waitForFunction(()=>location.hash==='#revision-ficha'&&document.querySelector('#ficha.abierta'));
 assert.equal(avisos,previos+1);
 assert.equal(await page.inputValue('#obs'),'Seguir editando');
 descartar=true;
 await page.evaluate(()=>history.back());
 await page.waitForFunction(()=>!location.hash&&!document.querySelector('#ficha.abierta'));
 await page.fill('#buscar','Ana');
 await page.locator('#siguiente43').click();
 await page.locator('#ficha.abierta').waitFor();
 await page.locator('#obs').fill('Observación ficticia');
 await page.locator('.dia[data-d="7"]').click();
 assert.equal(await page.locator("[data-cal-unidad]").innerText(),"viaje marcado");
 await page.locator('#habituales43').click();
 assert.equal(await page.locator('[data-f-km]').textContent(),'50');
 await page.locator('#deshacer43').click();
 assert.equal(await page.locator('[data-f-km]').textContent(),'12,5');
 assert.equal(await page.locator('#obs').inputValue(),'Observación ficticia');
 await page.locator('input[data-f="ausencias"]').fill('1,5');
 await page.locator('#guardarSiguiente').click();
 assert.equal(await page.locator('#ficha.abierta').count(),0);
 await page.fill('#buscar','');
 await page.waitForFunction(()=>window.__sent.some(b=>b.action==='lote'));
 const saved=await page.evaluate(()=>window.__sent.find(b=>b.action==='lote').items[0].params);
 assert.equal(saved.ausencias,1.5);assert.deepEqual(saved.dias,[7]);assert.equal(saved.obs,'Observación ficticia');
 await page.locator('.mon[data-k="M1"] .estado.guardado').waitFor();
 assert.equal(await page.locator('.avance progress').getAttribute('value'),'1');
 await page.locator('[data-rf="incidencias"]').click();
 assert.equal(await page.locator('.mon[data-k]').count(),1);
 await page.locator('[data-rf="todos"]').click();
 await page.locator('.mon[data-k="M2"]').click();
 await page.locator('.f-sin-viajes').waitFor();
 assert.equal(await page.locator('details.sinviajes').getAttribute('open'),null);
 await page.locator('#cerrarFicha').click();
 await page.locator('#tabMis').click();await page.locator('#mKm').waitFor();
 assert.equal(await page.locator(".mis-panel h2").innerText(),"Responsable ficticio");
 await page.locator('#mKm').fill('25,5');
 descartar=false;const antes=avisos;await page.locator('#tabRes').click();
 assert.equal(avisos,antes+1);assert.equal(await page.locator('#mKm').inputValue(),'25,5');
 descartar=true;await page.locator('#mGuardar').click();
 await page.waitForFunction(()=>window.__sent.some(b=>b.action==='lote'&&b.items.some(i=>i.action==='guardarMisDatos')));
 await page.locator('#tabRes').click();await page.locator('.inf-cab').waitFor();
 await page.locator('.evolucion43 select').selectOption('km');
 assert.equal(await page.locator('.serie b').innerText(),'12,5');
 await page.locator('.serie button').click();
 assert.equal(await page.locator('.serie button').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.evolucion43 select').inputValue(),'km');
 assert.match(await page.locator('.contacto a').getAttribute('href'),/Zona%20prueba/);
 assert.doesNotMatch(await page.locator('.contacto a').getAttribute('href'),/PRIVADO/);
 await page.locator('[data-zona43]').click();
 assert.equal(await page.locator('[data-rf="pendientes"]').getAttribute('aria-pressed'),'true');
 await page.locator('#siguiente43').waitFor();
 await page.locator('#tabRes').click();
 await page.locator('.inf-cab').waitFor();
 await page.locator('#monitor46').selectOption({index:1});
 assert.match(await page.locator('#detalle46').textContent(),/Diciembre/);
 await page.locator('[data-p="Diciembre"]').click();
 assert.equal(await page.locator('.cierre46').count(),1);
 await page.locator('#tabAse').click();await page.locator('.sk-view').waitFor({state:'visible'});assert.match(await page.locator('.sk-view').textContent(),/Preparación de asesoría/);await page.locator('#aseCopiar').waitFor();
 assert.match(await page.locator('#main').textContent(),/Revisar variaciones · 1/);
 await page.locator('[data-ir=".ase-preview-title"]').click();
 await page.locator('#aseBuscar').fill('Persona ficticia A');await page.waitForTimeout(250);
 await page.locator('#aseCopiar').click();
 await page.waitForFunction(()=>window.__copied.length>0);
 assert.equal(await page.evaluate(()=>window.__copied),'\t12,5\t-4,25\t2\t100\t1,5\n\t\t\t\t\t');
 await page.locator('#btnMenu').click();await page.locator('#diagRendimiento summary').click();
 await page.waitForFunction(()=>document.querySelector('#diagTabla').textContent.includes('API'));
 assert.match(await page.locator('#diagTabla').textContent(),/API/);
 await page.locator('[data-tema="oscuro"]').click();
 assert.equal(await page.locator('html').getAttribute('data-tema'),'oscuro');
 await page.locator('[data-tema="claro"]').click();
 assert.equal(await page.locator('html').getAttribute('data-tema'),'claro');
 assert.match(await page.locator('#menu .meta').textContent(),/v50/);
 descartar=false;
 await page.locator('#crearMes').click();
 await page.waitForFunction(()=>window.__sent.some(b=>b.action==='planMes')&&!document.querySelector('#crearMes').disabled);
 assert.equal(await page.evaluate(()=>window.__sent.some(b=>b.action==='crearMes')),false);
 descartar=true;
 await page.close();
 await abrirPagina();
 await page.goto(base);
 await page.click('.rapido');
 await page.waitForFunction(()=>window.__sent.some(b=>b.action==='lote'),null,{timeout:12000});
 await page.locator('.mon[data-k="M2"] .estado.guardado').waitFor();
 // Nueva sesión de responsable, con mes cerrado y sin acceso a administración.
 await page.evaluate(()=>localStorage.clear());
 await page.addInitScript(()=>{window.__cerrado=true;});
 await page.goto(base+'?c=RESP');
 await page.locator('.mon[data-k="M2"]').waitFor();
 assert.equal(await page.locator('.gestion-mes,.rapido,#tabRes:visible,#tabAse:visible').count(),0);
 await page.locator('#btnMenu').click();
 assert.equal(await page.locator('#crearMes').isVisible(),false);
 await page.locator('#cerrarMenu').click();
 await page.locator('.mon[data-k="M2"]').click();
 await page.locator('#ficha.abierta').waitFor();
 assert.equal(await page.locator('#guardar').isVisible(),false);
 assert.equal(await page.locator('#obs').isDisabled(),true);
 assert.deepEqual(errors,[]);
 await context.close();
 console.log((mobile?'Móvil':'Escritorio')+': acceso, ficha, calendario, decimales, guardado, mis datos, resumen, asesoría y diagnóstico correctos');
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const base='http://127.0.0.1:'+server.address().port+'/';
 try{for(const [engine,mobile] of [[chromium,false],[webkit,true]]){const browser=await engine.launch({headless:true});try{await comprobar(browser,base,mobile)}finally{await browser.close()}}}
 finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
