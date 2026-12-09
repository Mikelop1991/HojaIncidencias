/* Hoja de Incidencias · núcleo v38. Sin DOM, almacenamiento ni red. */
(function(root,factory){const core=factory();if(typeof module==='object'&&module.exports)module.exports=core;else root.IncidenciasCore=core;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const tieneViajes = m => !!(m.km && m.km.some(x => x > 0)) || (m.fijos||[]).length > 0;

function mismaOperacion(a,b){return a.action===b.action&&a.params.mes===b.params.mes&&(a.action==='guardarMonitor'?a.params.grupo===b.params.grupo&&a.params.key===b.params.key:a.params.responsable===b.params.responsable)}

function estadoRevision(lista){
 const r={total:0,guardado:0,enviando:0,error:0,enhoja:0,pendiente:0};
 for(const m of lista){r.total++;const k=m.estado;if(['guardado','enviando','error','enhoja','pendiente'].includes(k))r[k]++;else r.pendiente++}
 return r;
}

function diasHabiles(anio, mes) {           // [{d, wd(0=L..4=V)}]
  const n = new Date(anio, mes, 0).getDate(), out = [];
  for (let d = 1; d <= n; d++) { const w = new Date(anio, mes-1, d).getDay(); if (w>=1 && w<=5) out.push({d, wd:w-1}); }
  return out;
}

/** Días que aparecen marcados al abrir la ficha. */
function seleccionInicial(m, dm) {
  if (Array.isArray(m.dias)) return new Set(m.dias);
  const hab = diasHabiles(dm.anio, dm.mesNum), fest = dm.festivos, sel = new Set();
  const legacy = m.datos.conteo.some(v => typeof v === 'number');
  if (legacy) {                                  // reconstruir desde los números que ya hay en la hoja
    m.datos.conteo.forEach((v, i) => {
      if (v === 'x' || v === 'X') { hab.filter(h => h.wd===i && !fest[h.d]).forEach(h => sel.add(h.d)); return; }
      if (typeof v !== 'number' || v <= 0) return;
      const cand = hab.filter(h => h.wd===i && !fest[h.d]).concat(hab.filter(h => h.wd===i && fest[h.d]));
      cand.slice(0, v).forEach(h => sel.add(h.d));
    });
  } else {
    // sin nada guardado: calendario vacío; el responsable marca los viajes
  }
  return sel;
}

function fmt(v){ return v===null||v===undefined||v==='' ? '' : String(v).replace('.',','); }
function aNum(v){ if(v===null||v===undefined||String(v).trim()==='')return null;const t=String(v).trim().replace(',','.');return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)&&Number.isFinite(Number(t))?Number(t):null; }
function validarImportes(km,peajes){return [km,peajes].every(v=>v==null||String(v).trim()===''||(aNum(v)!==null&&aNum(v)>=0))}

function agregar(R, meses) {
  const z = {}, mon = {}, t = {viajes:0,aus:0,sust:0,part:0,km:0,peajes:0,monit:0,conInc:0};
  meses.forEach(m => (R.filas[m]||[]).forEach(([g,n,v,a,su,pa,km,pe]) => {
    const Z = z[g] || (z[g] = {g,viajes:0,aus:0,sust:0,part:0,km:0,peajes:0,mon:new Set()});
    Z.viajes+=v; Z.aus+=a; Z.sust+=su; Z.part+=pa; Z.km+=km; Z.peajes+=pe; Z.mon.add(n);
    const k = g+'|'+n, M = mon[k] || (mon[k] = {g,n,aus:0,sust:0,inc:false});
    M.aus+=a; M.sust+=su; if (a||su) M.inc = true;
    t.viajes+=v; t.aus+=a; t.sust+=su; t.part+=pa; t.km+=km; t.peajes+=pe;
  }));
  const mons = Object.values(mon); t.monit = mons.length; t.conInc = mons.filter(x=>x.inc).length;
  return { t, zonas:Object.values(z), mons };
}

const nfA = (n, dec = 2) => Math.abs(n) < 0.005 ? '' : n.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: dec });

const celdaCopia = n => Math.abs(n) < 0.005 ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
function crearMetricas(reloj=()=>Date.now(),limite=120){
 const muestras=[];
 function registrar(tipo,ms,ok=true){if(!Number.isFinite(ms)||ms<0)return;muestras.push({tipo,ms,ok});if(muestras.length>limite)muestras.shift();}
 function medir(tipo,fn){const inicio=reloj();let p;try{p=fn();}catch(e){registrar(tipo,reloj()-inicio,false);throw e;}return Promise.resolve(p).then(v=>{registrar(tipo,reloj()-inicio);return v;},e=>{registrar(tipo,reloj()-inicio,false);throw e;});}
 function resumen(){const grupos=new Map();for(const m of muestras){if(!grupos.has(m.tipo))grupos.set(m.tipo,[]);grupos.get(m.tipo).push(m);}return [...grupos].map(([tipo,l])=>{const tiempos=l.map(x=>x.ms).sort((a,b)=>a-b);return {tipo,n:l.length,mediana:Math.round(tiempos[Math.ceil(l.length/2)-1]),p95:Math.round(tiempos[Math.ceil(l.length*.95)-1]),errores:l.filter(x=>!x.ok).length};});}
 return {registrar,medir,resumen,limpiar:()=>{muestras.length=0;}};
}
function crearLecturas(transport,identidad,onReuse=()=>{}){
 const enCurso=new Map(),lecturas=new Set(['mes','resumen','asesoria','misDatos']);
 return function(action,params={}){
   if(!lecturas.has(action))return transport(action,params);
   const clave=JSON.stringify([identidad(),action,Object.keys(params).sort().map(k=>[k,params[k]])]);
   if(enCurso.has(clave)){onReuse();return enCurso.get(clave);}
   const p=Promise.resolve(transport(action,params)).finally(()=>{if(enCurso.get(clave)===p)enCurso.delete(clave);});
   enCurso.set(clave,p);return p;
 };
}
return Object.freeze({tieneViajes,mismaOperacion,estadoRevision,diasHabiles,seleccionInicial,fmt,aNum,validarImportes,agregar,nfA,celdaCopia,crearMetricas,crearLecturas});
});
