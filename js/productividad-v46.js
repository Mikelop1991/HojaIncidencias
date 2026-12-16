/* v46: cálculos de seguimiento independientes de la interfaz y del servidor. */
(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.Productividad46=v;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const estados=['guardado','enhoja','pendiente','enviando','error'];
function cierre(d,contactos=[],now=Date.now()){
 if(!d||!d.grupos)return null;
 const zonas=Object.entries(d.grupos).map(([g,l])=>{
  const r={g,total:l.length,guardado:0,enhoja:0,pendiente:0,enviando:0,error:0};
  l.forEach(m=>r[estados.includes(m.estado)?m.estado:'pendiente']++);
  r.faltan=r.total-r.guardado;return r;
 }).sort((a,b)=>b.faltan-a.faltan||a.g.localeCompare(b.g,'es'));
 const total=zonas.reduce((a,z)=>a+z.total,0),hechos=zonas.reduce((a,z)=>a+z.guardado,0);
 const suma=k=>zonas.reduce((a,z)=>a+z[k],0);
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const responsables=contactos.map(c=>{
  const gs=new Set((c.grupos||[]).map(norm)),z=zonas.filter(x=>gs.has(norm(x.g)));
  return {nombre:c.persona,total:z.reduce((a,x)=>a+x.total,0),faltan:z.reduce((a,x)=>a+x.faltan,0),zonas:z.length};
 }).filter(x=>x.zonas).sort((a,b)=>b.faltan-a.faltan||a.nombre.localeCompare(b.nombre,'es'));
 return {zonas,responsables,total,hechos,faltan:total-hechos,enhoja:suma('enhoja'),pendiente:suma('pendiente'),enviando:suma('enviando'),error:suma('error'),fresco:!!d._fresco&&now-d._fresco<=60000&&now>=d._fresco};
}
function comparativa(d){
 if(!d?.anterior?.v)return null;
 const actual=new Map(),antes=d.anterior.v,tot=[0,0,0,0,0,0],prev=[0,0,0,0,0,0],nuevos=[],cambios=[];
 const num=x=>Number.isFinite(Number(x))?Number(x):0;
 for(const r of [...(d.filas||[]),...(d.extras||[])]){
  if(!r[0])continue;const k=String(r[0]);if(actual.has(k))continue;actual.set(k,r);
  const a=r.slice(2,8).map(num),b=antes[k]||[0,0,0,0,0,0],dif=a.map((x,i)=>x-num(b[i]));
  dif.forEach((v,i)=>{tot[i]+=a[i];prev[i]+=num(b[i]);});
  if(!Object.prototype.hasOwnProperty.call(antes,k)&&a.some(x=>Math.abs(x)>=.005))nuevos.push(r[1]);
  if(dif.some(x=>Math.abs(x)>=.005))cambios.push({codigo:k,nombre:r[1],dif});
 }
 const ausentes=Object.keys(antes).filter(k=>!actual.has(k)&&antes[k].some(x=>Math.abs(num(x))>=.005));
 return {mes:d.anterior.mes,delta:tot.map((x,i)=>x-prev[i]),cambios,nuevos,ausentes,comparables:actual.size};
}
function individual(R,meses){
 const map=new Map();
 for(const mes of meses)for(const r of R.filas[mes]||[]){
  const [g,n,...valores]=r,k=JSON.stringify([g,n]);if(!map.has(k))map.set(k,{g,n,meses:[],tot:[0,0,0,0,0,0]});
  const m=map.get(k),v=valores.slice(0,6).map(x=>Number(x)||0);m.meses.push({mes,v});v.forEach((x,i)=>m.tot[i]+=x);
 }
 return [...map.values()].sort((a,b)=>a.n.localeCompare(b.n,'es')||a.g.localeCompare(b.g,'es'));
}
return Object.freeze({cierre,comparativa,individual});
});
