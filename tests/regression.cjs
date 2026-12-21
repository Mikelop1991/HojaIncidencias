/* Pruebas sin datos reales, dependencias externas ni acceso a Google. */
const C=require('../js/core-v38.js');
const I=require('../js/infra-v40.js');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
async function run(){
 const resultados=[];
 function test(nombre,fn){if(!fn())throw Error(nombre);resultados.push(nombre);}
 test('decimales coma y punto',()=>C.aNum('1,5')===1.5&&C.aNum('2.25')===2.25&&C.aNum('1e3')===null&&C.aNum('')===null);
 test('importes no negativos',()=>C.validarImportes('0','2,5')&&!C.validarImportes('-1',0));
 test('sin desplazamiento habitual',()=>!C.tieneViajes({km:[0,0],fijos:[]}));
 test('con desplazamiento habitual',()=>C.tieneViajes({km:[0,12],fijos:[]})&&C.tieneViajes({fijos:[2]}));
 test('calendario diciembre 2026',()=>C.diasHabiles(2026,12).length===23&&C.diasHabiles(2026,12)[0].wd===1);
 test('calendario febrero bisiesto',()=>C.diasHabiles(2028,2).length===21);
 test('sin selección automática nueva',()=>C.seleccionInicial({datos:{conteo:[null,null,null,null,null]}},{anio:2026,mesNum:12,festivos:{}}).size===0);
 test('selección previamente guardada',()=>[...C.seleccionInicial({dias:[2,4]}, {})].join()==='2,4');
 test('reconstrucción sin festivos si es posible',()=>[...C.seleccionInicial({datos:{conteo:[1,0,0,0,0]}},{anio:2026,mesNum:12,festivos:{7:'festivo'}})].join()==='14');
 test('estados desconocidos pendientes',()=>C.estadoRevision([{estado:'guardado'},{estado:'error'},{estado:'?'}]).pendiente===1);
 test('agregación conserva decimales',()=>C.agregar({filas:{D:[['A','M',2,1.5,2.5,1,20,3]]}},['D']).t.aus===1.5);
 test('exportación decimal española',()=>C.celdaCopia(1.25)==='1,25'&&C.celdaCopia(0)==='');
 test('identidad de operación por mes y monitor',()=>{const p={action:'guardarMonitor',params:{mes:'D',grupo:'A',key:'M'}};return C.mismaOperacion(p,{...p,params:{...p.params}})&&!C.mismaOperacion(p,{...p,params:{...p.params,mes:'E'}});});
 let calls=0,rev=0;
 const api=C.crearLecturas(()=>{calls++;return Promise.resolve(1)},()=>rev);
 const a=api('mes',{mes:'D',fresco:true}),b=api('mes',{fresco:true,mes:'D'});
 test('deduplicación incluso con orden distinto de parámetros',()=>a===b);
 rev++;const c=api('mes',{mes:'D',fresco:true});test('no reutilizar revisión anterior',()=>c!==a);
 await Promise.all([a,b,c,api('lote'),api('lote')]);
 test('escrituras independientes',()=>calls===4);
 let intentos=0;const apiError=C.crearLecturas(()=>{intentos++;return intentos===1?Promise.reject(Error('offline')):Promise.resolve(2)},()=>0);
 await apiError('mes').catch(()=>{});test('reintento tras error de lectura',()=>intentos===1);const recuperado=await apiError('mes');test('lectura recuperada',()=>recuperado===2&&intentos===2);
 let reloj=0;const met=C.crearMetricas(()=>reloj,2);await met.medir('mes',()=>{reloj+=10;return 1});met.registrar('mes',20);met.registrar('mes',30,false);
 test('métricas acotadas y percentil',()=>met.resumen()[0].n===2&&met.resumen()[0].p95===30&&met.resumen()[0].errores===1);
 const html=read('index.html'),sw=read('sw.js');
 const P=require('../js/productividad-v46.js');
 const close=P.cierre({_fresco:100,grupos:{A:[{estado:'guardado'},{estado:'enhoja'}],B:[{estado:'error'},{estado:'enviando'}]}},[{persona:'Ana',grupos:['A','B']},{persona:'Luis',grupos:['A']}],110);
 test('cierre por zonas sin duplicar total general',()=>close.total===4&&close.hechos===1&&close.faltan===3&&close.responsables[0].faltan===3&&close.enhoja===1&&close.error===1);
 test('cierre distingue datos recientes y ausentes',()=>close.fresco&&!P.cierre({_fresco:1,grupos:{}},[],70000).fresco&&P.cierre(null)===null);
 const comp=P.comparativa({filas:[['1','Ana',0,10,-3,0,20,0],['2','Luis',0,0,0,0,0,2]],extras:[],anterior:{mes:'Noviembre',v:{'1':[0,8,-2,0,10,0],'3':[0,5,0,0,0,0]}}});
 test('comparativa conserva unidades, signos y ausentes',()=>comp.delta.join(',')==='0,2,-1,0,10,2'&&comp.nuevos.length===1&&comp.ausentes.length===1&&P.comparativa({})===null);
 const ind=P.individual({filas:{D:[['A','Ana',1,1.5,2,0,10,1],['B','Ana',1,0,0,0,0,0]],E:[['A','Ana',2,0,1,1,20,2]]}},['D','E']);
 test('histórico individual conserva decimales y separa zonas',()=>ind.length===2&&ind[0].tot.join(',')==='3,1.5,3,1,30,3');
 test('recursos de interfaz enlazados y disponibles offline',()=>['js/productividad-v46.js','productividad-v46.css','interfaz-v47.css','uso-v48.css','js/uso-v48.js'].every(p=>html.includes(p)&&sw.includes('./'+p)&&read(p).length>0));

 test('núcleo enlazado y cacheado',()=>html.includes('src="js/core-v38.js"')&&sw.includes('./js/core-v38.js'));
 test('sintaxis de scripts HTML',()=>{for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);return true;});
 test('sintaxis service worker y Apps Script',()=>{new Function(sw);new Function(read('apps-script/Code.gs'));return true;});
 const verify=new Function(html.slice(html.indexOf('async function verificarRespuestas('),html.indexOf('function aplicarRespuestas('))+';return verificarRespuestas;')();
 const op={action:'guardarMonitor',params:{mes:'Diciembre',grupo:'G',key:'M',dias:[],ausencias:1.5,sust:null,km:0,peajes:0,obs:'nota'}};
 const ack={ok:true,data:{actualizado:'2026-12-16'}};
 const row={key:'M',estado:'guardado',dias:[],datos:{ausencias:1.5,obs:'nota'}};
 let reads=0;
 const readMonth=async()=>{reads++;return {grupos:{G:[row]}};};
 const checked=await verify([op,op],[ack,ack],readMonth);
 test('confirmación antigua requiere una única lectura fresca por grupo',()=>reads===1&&checked.every(x=>x.ok&&x.data.confirmado));
 const notSaved=await verify([op],[ack],async()=>({grupos:{G:[{...row,estado:'enhoja'}]}}));
 test('un OK del servidor no basta si reaparece En hoja',()=>!notSaved[0].ok&&notSaved[0].error.includes('NO VERIFICADA'));
 const badValue=await verify([op],[ack],async()=>({grupos:{G:[{...row,datos:{...row.datos,ausencias:3}}]}}));
 test('confirmación no oculta diferencias de importes',()=>!badValue[0].ok);
 const badRead=await verify([op],[ack],async()=>{throw Error('offline')});
 test('lectura incierta no dispara una segunda escritura',()=>!badRead[0].ok&&badRead[0].error.includes('NO VERIFICADA'));
 const serverAck=await verify([op],[{ok:true,data:{confirmado:true}}],()=>{throw Error('lectura innecesaria')});
 test('servidor v45 acredita persistencia sin lectura redundante',()=>serverAck[0].ok);
 const fn=html.slice(html.indexOf('function aplicarRespuestas('),html.indexOf('/* ---------- llamada a la API'));
 const batch=new Function('paquete','res','options={}',`let S={codigo:'test',cola:options.supersede?[...paquete.slice(1),{id:0,newer:true}]:[...paquete],tab:'monitores',ficha:null},falloCola=false,render=0,invalid=0,updates=0,writes=0;const store={setJ:()=>{writes++;return !options.fail}},mismaOperacion=(a,b)=>a.id===b.id,archivarRechazo=()=>!options.archiveFail,actualizarEstado=()=>{updates++;return true},estadoConexion=()=>{},toast=()=>{},invalidarInformes=()=>invalid++,pintar=()=>render++,$=()=>null;${fn};return {ok:aplicarRespuestas(paquete,res),render,invalid,updates,writes,remaining:S.cola.length,failed:falloCola};`);
 const pack=Array.from({length:30},(_,i)=>({id:i}));
 const full=batch(pack,pack.map(()=>({ok:true}))),partial=batch(pack,[{ok:true}]);
 test('30 confirmaciones, un render',()=>full.render===1&&full.remaining===0&&full.updates===30);
 test('respuesta parcial conserva 29',()=>!partial.ok&&partial.remaining===29);
 test('30 confirmaciones, una escritura local',()=>full.writes===1);
 const failed=batch(pack,pack.map(()=>({ok:true})),{fail:true});
 test('fallo de almacenamiento conserva toda la cola',()=>!failed.ok&&failed.failed&&failed.remaining===30&&failed.updates===0);
 const superseded=batch(pack,pack.map(()=>({ok:true})),{supersede:true});
 test('confirmación antigua no elimina edición posterior',()=>superseded.remaining===1&&superseded.updates===29);
 const busy=batch(pack,[{ok:false,error:'OCUPADO: reintentar'}]);
 test('servidor ocupado mantiene cambios',()=>!busy.ok&&busy.remaining===30&&busy.writes===0);
 const reject=batch(pack,[{ok:false,error:'registro rechazado'}],{archiveFail:true});
 test('rechazo no archivado no se descarta',()=>!reject.ok&&reject.failed&&reject.remaining===30);
 const fusion=html.slice(html.indexOf('function fusionar(d,'),html.indexOf('/* ---------- indicador de conexión'));
 const restore=new Function(`const S={datos:{D:{mes:'D',_fresco:100,grupos:{G:[{key:'M',estado:'pendiente'}]}}},mis:{'D|R':{km:0}},cola:[{action:'guardarMonitor',params:{mes:'D',grupo:'G',key:'M'},local:{key:'M',datos:{ausencias:1.5}}},{action:'guardarMisDatos',params:{mes:'D',responsable:'R',km:12.5}}]};${fusion};restaurarPendientes();return S;`)();
 test('reaplicar cola tras reiniciar sin falsear antigüedad',()=>restore.datos.D._fresco===100&&restore.datos.D.grupos.G[0].estado==='enviando'&&restore.datos.D.grupos.G[0].datos.ausencias===1.5);
 test('reaplicar kilómetros propios pendientes',()=>restore.mis['D|R'].km===12.5);
 const cal=html.slice(html.indexOf('function actualizarCalendarioFicha('),html.indexOf('function paso('));
 const renderCal=new Function('fmt','hab','sel',`const nodes={},cuerpo={querySelector:k=>nodes[k]||(nodes[k]={})},F={m:{fijos:[0],km:[12.5,0,0,0,0]},sel:new Set(sel)},fest={},DIAS_CORTOS=['L','M','X','J','V'],performance={now:()=>0},metricas={registrar:()=>{}};${cal};actualizarCalendarioFicha(cuerpo,F,hab,fest);return nodes;`);
 const nodes=renderCal(C.fmt,[{d:7,wd:0},{d:14,wd:0},{d:15,wd:1}],[7]);
 test('calendario parcial actualiza km y pendientes',()=>nodes['[data-f-km]'].textContent==='12,5'&&nodes['[data-cal-pendientes]'].textContent==='1 habitual sin marcar'&&nodes['[data-cal-marcados]'].textContent===1);
 test('calendario no reconstruye observaciones',()=>!nodes['#obs']&&!nodes['#hist']);
 // Una navegación con mala cobertura debe devolver la copia instalada
 // antes de que termine la red, manteniendo viva la actualización.
 async function simulateSW(mode,immutable=false){
   const listeners={},old={ok:true,tag:'cache'},fresh={ok:true,tag:'red',clone(){return this}};
   const self={registration:{scope:'https://test/app/'},addEventListener:(k,fn)=>listeners[k]=fn};
   const location={origin:'https://test'};
   let calls=0,closed=false,waited=false,updated=false,release;
   const pending=new Promise(resolve=>{release=resolve});
   const caches={open:async()=>({match:async()=>old,put:async()=>{updated=true;}})};
   const fetch=async()=>{
     calls++;
     if(mode==='offline')throw Error('offline');
     if(mode==='503')return {ok:false,status:503};
     if(mode==='slow')await pending;
     return fresh;
   };
   const run=new Function('self','location','caches','fetch','setTimeout',sw);
   run(self,location,caches,fetch,fn=>setTimeout(fn,1));
   let result,background;
   const url=self.registration.scope+(immutable?'js/core-v38.js':'');
   listeners.fetch({request:{url,method:'GET',mode:immutable?'same-origin':'navigate'},
      respondWith:p=>result=p,waitUntil:p=>{if(closed)throw Error('waitUntil tardío');waited=true;background=p;}});
   closed=true;
   const timeout=setTimeout(release,200);
   const response=await result;
   clearTimeout(timeout);release();await background;
   return {tag:response.tag,calls,waited,updated};
 }
 const online=await simulateSW('online'),offline=await simulateSW('offline'),unavailable=await simulateSW('503'),asset=await simulateSW('online',true),slow=await simulateSW('slow');
 test('navegación online prioriza red',()=>online.tag==='red'&&online.waited&&online.updated);
 test('navegación sin red conserva caché',()=>offline.tag==='cache');
 test('HTTP 503 recupera versión local',()=>unavailable.tag==='cache');
 test('núcleo versionado no repite descarga',()=>asset.tag==='cache'&&asset.calls===0);
 test('conexión lenta muestra caché y completa la actualización',()=>slow.tag==='cache'&&slow.updated&&slow.waited);

 test('infraestructura enlazada y cacheada',()=>html.includes('src="js/infra-v40.js"')&&sw.includes('./js/infra-v40.js'));
 const memoria=new Map(),storage=I.crearAlmacen(()=>({getItem:k=>memoria.get(k)||null,setItem:(k,v)=>memoria.set(k,v),removeItem:k=>memoria.delete(k)}));
 test('almacenamiento conserva claves y JSON',()=>storage.setJ('cola',[{id:1}])&&storage.getJ('cola')[0].id===1);
 const noStorage=I.crearAlmacen(()=>{throw Error('bloqueado');});
 test('almacenamiento inaccesible no provoca excepción',()=>noStorage.getJ('cola')===null&&!noStorage.setJ('cola',[]));
 const fixture={filas:[['20','Ficticio A',0,12.5,-4.25,2,100,1.5],['10','Ficticio "B"',0,0,0,0,0,0]],extras:[['30','Extra ficticio',0,1,0,0,0,0]]};
 const d8=I.exportarAsesoria(fixture,'d8',C.celdaCopia);
 test('D8 conserva orden, seis columnas, decimales y filas vacías',()=>d8==='\t12,5\t-4,25\t2\t100\t1,5\n\t\t\t\t\t');
 test('D8 no incorpora extras',()=>d8.split('\n').length===2);
 test('exportación completa incluye extras al final',()=>I.exportarAsesoria(fixture,'completo',C.celdaCopia).split('\n')[2].startsWith('30\tExtra ficticio\t'));
 const csv=I.exportarAsesoria(fixture,'csv',C.celdaCopia);
 test('CSV conserva BOM, orden, comillas y decimales',()=>csv.charCodeAt(0)===65279&&csv.includes('10;"Ficticio ""B""";;;;;;')&&csv.includes('20;"Ficticio A";;12,5;-4,25;2;100;1,5'));
 const gs=read('apps-script/Code.gs'),encode=new Function(gs.slice(gs.indexOf('function compactarMes_'),gs.indexOf('function datosMesTodos_'))+';return compactarMes_;')();
 const m={key:'M',nombre:'Monitor',ap1:'Ficticio',ap2:'',fijos:[0],datos:{conteo:[1,0,0,0,0],partidos:1,ausencias:1.5,sust:0,km:12.5,peajes:0,obs:'nota'},dias:[7],actualizado:'2026-12-09',por:'Responsable',estado:'guardado',km:[12,0,0,0,0]};
 const original={mes:'Diciembre',anio:2026,mesNum:12,festivos:{7:'Fiesta'},cerrado:false,grupo:null,grupos:{G:[m,{...m,key:'M2',km:undefined}]}};
 delete original.grupos.G[1].km;
 const packed=JSON.parse(JSON.stringify(encode(original)));
 test('protocolo compacto conserva íntegramente los datos',()=>JSON.stringify(I.decodificarMes(packed))===JSON.stringify(original));
 const individual={...original,grupo:'G',monitores:original.grupos.G};
 test('protocolo compacto reconstruye listado legacy',()=>JSON.stringify(I.decodificarMes(encode(individual)))===JSON.stringify(individual));
 const future={...original,grupos:{G:[{...m,campoNuevo:1}]}};
 test('campos futuros fuerzan formato completo',()=>encode(future)===future);
 test('servidor antiguo sigue siendo compatible',()=>I.decodificarMes(original)===original);
 let sent;const mocked=I.crearTransporte({env:{API_MOCK:b=>{sent=b;return packed}},obtenerCodigo:()=> 'TEST',url:''});
 const transport=await mocked('mes',{mes:'Diciembre'});
 test('transporte negocia formato y decodifica',()=>sent.compacto===1&&sent.codigo==='TEST'&&transport.grupos.G[0].datos.ausencias===1.5);
 const http=I.crearTransporte({env:{fetch:async()=>({ok:true,json:async()=>{throw Error('truncado')}}),clearTimeout:()=>{}},obtenerCodigo:()=> 'TEST',url:'https://test.invalid'});
 let network=false;try{await http('lote')}catch(e){network=e.red===true}
 test('respuesta truncada se considera reintentable',()=>network);
 const busyTransport=I.crearTransporte({env:{fetch:async()=>({ok:true,json:async()=>({ok:false,error:'OCUPADO: intentar'})}),clearTimeout:()=>{}},obtenerCodigo:()=> 'TEST',url:'https://test.invalid'});
 let busyError=false;try{await busyTransport('mes')}catch(e){busyError=e.ocupado&&!e.red}
 test('error ocupado preserva clasificación',()=>busyError);

 // Ejecutar el cálculo real de Code.gs sobre hojas sintéticas, sin Google.
 const backend=new Function(gs+`
 const sheets={
 'Diciembre':[['Zona prueba','Ana','Prueba','',2,0,1,0,0,1.5,0.5,1.25,5.5,3.25,'Formación y sustitución']],
 'Responsables':[['Diciembre','Coord Prueba',42.5,1,-0.5,'',2.25]],
 '_Maestro':[['Zona prueba','Ana','Prueba','',20,12.5,0,10,0,0]],
 '_Codigos':[['Ana Prueba','PRUEBA, ANA','100','OK']],
 '_Coordinadores':[['Coord Prueba','PRUEBA, COORD','200',30]],
 '_OrdenAsesoria':[['200','PRUEBA, COORD'],['300','FICTICIO, CERO'],['100','PRUEBA, ANA']],
 '_ComplementosAsesoria':[['Diciembre','100','PRUEBA, ANA','Complemento (€)',7.5,'Prueba','','','c1'],['Diciembre','100','PRUEBA, ANA','Plus distancia (km)',17,'Prueba','','','c2']],
 '_RevisadosAsesoria':[]
 };
 let lecturasMes=0;
 ss_=()=>({getSheetByName:n=>Object.prototype.hasOwnProperty.call(sheets,n)?n:null});
 hoja_=n=>n;
 filas_=n=>{if(n==='Diciembre')lecturasMes++;return sheets[n]||[]};
 filasCache_=n=>sheets[n]||[];
 ajustes_=()=>({TEMPORADA_INICIO:2026,ORDEN_ASESORIA_MES:'Diciembre'});
 columnasMes_=()=>({grupo:0,nombre:1,ap1:2,ap2:3,dias:[4,5,6,7,8],partidos:9,ausencias:10,sust:11,km:12,peajes:13,obs:14});
 datosMesTodos_=(mes,aj,snapshot)=>{if(!snapshot||snapshot.filas.length!==1)throw Error('snapshot');return {grupos:{G:[{nombre:'Ana',ap1:'Prueba',ap2:'',estado:'guardado'}]}}};
 const resultado=calcularAsesoria_('Diciembre',true);return {resultado,lecturasMes};
 `)();
 test('backend real conserva cálculo de monitor, complementos y plus distancia',()=>JSON.stringify(backend.resultado.filas[2].slice(2))===JSON.stringify([0,30,-10,32.5,45.5,3.25]));
 test('backend real conserva sustitución negativa de coordinador',()=>JSON.stringify(backend.resultado.filas[0].slice(2))===JSON.stringify([0,30,-15,0,42.5,2.25]));
 test('backend real conserva orden, fila cero y totales',()=>backend.resultado.filas.map(f=>f[0]).join()==='200,300,100'&&backend.resultado.filas[1].slice(2).every(x=>x===0)&&JSON.stringify(backend.resultado.totales)===JSON.stringify([0,60,-25,32.5,88,5.5]));
 test('backend real utiliza una lectura mensual',()=>backend.lecturasMes===1);
 test('exportación D8 del backend conserva fila vacía',()=>I.exportarAsesoria(backend.resultado,'d8',C.celdaCopia).split('\n')[1]==='\t\t\t\t\t');
 test('creación mensual: permisos, histórico, rollback, calendario y duplicados',()=>require('./meses.cjs')(gs));
 const persistencia=require('./confirmaciones.cjs')(gs);
 for(const [nombre,ok] of Object.entries(persistencia))test('confirmaciones persistentes · '+nombre,()=>ok);
 const R=require('../js/revision-v42.js');
 const muestra=[{nombre:'Íñigo',ap1:'Díaz',estado:'pendiente',datos:{}},
   {estado:'enviando',datos:{ausencias:'1.5'}},{estado:'enhoja',datos:{obs:'Revisar'}},
   {estado:'error',datos:{km:0}},{estado:'guardado',datos:{partidos:1}}];
 const grupo=R.preparar(muestra,'','todos').grupos;
 test('solo confirmaciones reales completan el mes',()=>grupo.hechos.length===1 && grupo.pendientes.length===4);
 test('observaciones e importes cuentan, cero no',()=>grupo.incidencias.length===3);
 test('búsqueda por palabras sin tildes y en cualquier orden',()=>R.preparar(muestra,' diaz  inigo ','pendientes').lista[0]===muestra[0]);
 test('la búsqueda no altera los totales',()=>R.preparar(muestra,'nadie','todos').grupos.todos.length===5);
 test('grupo sin monitores',()=>R.preparar([],'','hechos').lista.length===0);
 test('recursos de revisión disponibles sin conexión',()=>['js/revision-v42.js','escuela-v43.css','js/escuela-v43.js'].every(p=>html.includes(p)&&sw.includes('./'+p)&&read(p).length>0));
 const UI=new Function(read('js/escuela-v43.js')+';return EscuelaUI;')();
 const labor=UI.habituales({fijos:[0],km:[0,0,20,0,0]},[{wd:0,d:7},{wd:2,d:9},{wd:0,d:14},{wd:1,d:15}],{7:'Festivo'});
 test('días habituales por horario y km, sin festivos',()=>labor.join()==='9,14');
 return resultados;
}
module.exports=run;
if(require.main===module)run().then(r=>console.log(r.length+' pruebas correctas\n'+r.join('\n'))).catch(e=>{console.error(e);process.exitCode=1;});
