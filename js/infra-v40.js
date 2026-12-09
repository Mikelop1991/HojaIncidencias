/* Infraestructura v40: almacenamiento, transporte, protocolo y exportaciones sin interfaz. */
(function(root,factory){const mod=factory();if(typeof module==='object'&&module.exports)module.exports=mod;else root.IncidenciasInfra=mod;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function crearAlmacen(getStorage){
 return {get(k){try{return getStorage().getItem(k)}catch(e){return null}},set(k,v){try{getStorage().setItem(k,v);return true}catch(e){return false}},del(k){try{getStorage().removeItem(k)}catch(e){}},getJ(k){try{return JSON.parse(this.get(k))}catch(e){return null}},setJ(k,v){try{return this.set(k,JSON.stringify(v))}catch(e){return false}}};
}
function fallo(m,red){m=String(m||'');const e=new Error(m.replace(/^OCUPADO: /,''));e.red=!!red;e.ocupado=/^OCUPADO/.test(m);return e;}
function decodificarMes(d){
 if(!d||d.formato!=='mes-v1')return d;
 const grupos=Object.create(null);
 for(const [g,rows] of Object.entries(d.grupos)){
  if(!Array.isArray(rows))throw fallo('Formato de mes inválido.',true);
  grupos[g]=rows.map(r=>{
   if(!Array.isArray(r)||r.length!==17||!Array.isArray(r[4])||!Array.isArray(r[5]))throw fallo('Registro mensual incompleto.',true);
   const m={key:r[0],nombre:r[1],ap1:r[2],ap2:r[3],fijos:r[4],datos:{conteo:r[5],partidos:r[6],ausencias:r[7],sust:r[8],km:r[9],peajes:r[10],obs:r[11]},dias:r[12],actualizado:r[13],por:r[14],estado:r[15]};
   if(r[16]!==null)m.km=r[16];return m;
  });
 }
 const out={...d,grupos};delete out.formato;if(out.grupo)out.monitores=grupos[out.grupo]||[];return out;
}
function decodificar(action,d){if(action==='mes')return decodificarMes(d);if(action==='inicio'&&d&&d.datos)return {...d,datos:decodificarMes(d.datos)};return d;}
function crearTransporte({env,obtenerCodigo,url,timeout=75000,compacto=true}){
 function validar(j){if(!j||typeof j.ok!=='boolean')throw fallo('Respuesta no válida del servidor.',true);if(!j.ok)throw fallo(j.error);return j.data;}
 return function(action,params={}){
  const body=Object.assign({},params,{action,codigo:obtenerCodigo()});
  if(compacto&&(action==='mes'||action==='inicio'))body.compacto=1;
  let p;
  if(env.google&&env.google.script&&env.google.script.run){
   p=new Promise((ok,ko)=>env.google.script.run.withSuccessHandler(r=>{let j;try{j=JSON.parse(r)}catch(e){ko(fallo('Respuesta incompleta del servidor.',true));return;}try{ok(validar(j))}catch(e){ko(e)}}).withFailureHandler(e=>ko(fallo(e&&e.message||'Error de conexión',true))).apiRun(action,JSON.stringify(body)));
  }else if(env.API_MOCK){p=Promise.resolve(env.API_MOCK(body));}
  else if(!url){p=Promise.reject(fallo('La app aún no está conectada a la hoja (falta la URL en config.js).'));}
  else{
   const ctl=env.AbortController?new env.AbortController():null,t=ctl&&env.setTimeout(()=>ctl.abort(),timeout);
   p=env.fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),signal:ctl&&ctl.signal})
    .then(async r=>{if(!r.ok)throw fallo('Error de conexión HTTP '+r.status,true);try{return await r.json()}catch(e){throw fallo('Respuesta incompleta del servidor. Se reintentará.',true)}})
    .catch(e=>{if(e.red)throw e;throw fallo('Sin conexión o el Excel tarda en responder. Se reintentará solo.',true)})
    .then(validar).finally(()=>env.clearTimeout(t));
  }
  return p.then(d=>decodificar(action,d));
 };
}
function exportarAsesoria(d,modo,celdaCopia){
 if(modo==='d8')return d.filas.map(r=>r.slice(2).map(celdaCopia).join('\t')).join('\n');
 if(modo==='completo')return d.filas.concat(d.extras).map(r=>[r[0],r[1]].concat(r.slice(2).map(celdaCopia)).join('\t')).join('\n');
 if(modo==='csv'){
  const cab='Código;Nombre;397 - Plus Tra;285 - Sábados;265 - Ausencias;219 - Complemento;214 - Kilometraje;606 - Peajes';
  return '\uFEFF'+[cab].concat(d.filas.concat(d.extras).map(r=>[r[0],'"'+String(r[1]).replace(/"/g,'""')+'"'].concat(r.slice(2).map(celdaCopia)).join(';'))).join('\r\n');
 }
 throw Error('Modo de exportación desconocido');
}
return Object.freeze({crearAlmacen,crearTransporte,decodificarMes,exportarAsesoria});
});
