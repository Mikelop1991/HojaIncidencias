/* Reglas de la bandeja mensual. Sin DOM ni acceso a datos externos. */
(function(root,factory){
  if(typeof module==='object' && module.exports) module.exports=factory();
  else root.RevisionMensual=factory();
})(globalThis,function(){
  'use strict';
  function normalizar(texto){
    return String(texto||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  }
  function conIncidencias(m){
    const v=m.datos||{};
    return ['ausencias','sust','km','peajes','partidos'].some(k=>Number.isFinite(Number(v[k])) && Number(v[k])!==0)
      || !!String(v.obs||'').trim();
  }
  function preparar(monitores,busqueda,modo){
    const grupos={todos:monitores,pendientes:[],hechos:[],incidencias:[]};
    for(const m of monitores){
      grupos[m.estado==='guardado'?'hechos':'pendientes'].push(m);
      if(conIncidencias(m)) grupos.incidencias.push(m);
    }
    const palabras=normalizar(busqueda).split(/\s+/).filter(Boolean);
    const base=grupos[modo]||monitores;
    const lista=palabras.length?base.filter(m=>{
      const nombre=normalizar([m.nombre,m.ap1,m.ap2].join(' '));
      return palabras.every(p=>nombre.includes(p));
    }):base;
    return {grupos,lista};
  }
  return Object.freeze({preparar,conIncidencias});
});
