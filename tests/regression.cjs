/* Pruebas sin datos reales, dependencias externas ni acceso a Google. */
const C=require('../js/core-v38.js');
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
 test('núcleo enlazado y cacheado',()=>html.includes('src="js/core-v38.js"')&&sw.includes('./js/core-v38.js'));
 test('sintaxis de scripts HTML',()=>{for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);return true;});
 test('sintaxis service worker y Apps Script',()=>{new Function(sw);new Function(read('apps-script/Code.gs'));return true;});
 const fn=html.slice(html.indexOf('function aplicarRespuestas('),html.indexOf('/* ---------- llamada a la API'));
 const batch=new Function('paquete','res',`let S={codigo:'test',cola:[...paquete],tab:'monitores',ficha:null},falloCola=false,render=0,invalid=0,updates=0;const store={setJ:()=>true},mismaOperacion=(a,b)=>a===b,archivarRechazo=()=>true,actualizarEstado=()=>{updates++;return true},estadoConexion=()=>{},toast=()=>{},invalidarInformes=()=>invalid++,pintar=()=>render++,$=()=>null;${fn};return {ok:aplicarRespuestas(paquete,res),render,invalid,updates,remaining:S.cola.length};`);
 const pack=Array.from({length:30},(_,i)=>({id:i}));
 const full=batch(pack,pack.map(()=>({ok:true}))),partial=batch(pack,[{ok:true}]);
 test('30 confirmaciones, un render',()=>full.render===1&&full.remaining===0&&full.updates===30);
 test('respuesta parcial conserva 29',()=>!partial.ok&&partial.remaining===29);
 return resultados;
}
module.exports=run;
if(require.main===module)run().then(r=>console.log(r.length+' pruebas correctas\n'+r.join('\n'))).catch(e=>{console.error(e);process.exitCode=1;});
