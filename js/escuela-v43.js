/* Escuela · componentes visuales v43. No realizan peticiones ni escrituras. */
const EscuelaUI=(()=>{
 const trazos={
  equipo:'M2 20v-2a6 6 0 0 1 12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7m1 3q5 1 5 6',
  reloj:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  hecho:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  aviso:'M4 3v18M4 4q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
  ir:'M4 12h16m-7-7 7 7-7 7',
  viaje:'M4 10l2-6h12l2 6M2 11l2-1h16l2 1v7H2zM5 18v2m14-2v2M6 14h2m8 0h2',
  lista:'M9 5h12M9 12h12M9 19h12M2 5l1 1 2-2M2 12l1 1 2-2M2 19l1 1 2-2',
  calendario:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15l3 3 5-5',
  descargar:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
  grafico:'M3 3v18h18M7 16v-4m6 4V5m6 11V9'
 };
 const icono=k=>'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+trazos[k]+'"/></svg>';
 function dibujarTendencia(el,datos,estado){
  if(!el||!datos.length)return;
  const opciones={aus:'Ausencias',sust:'Sustituciones',km:'Kilómetros',peajes:'Peajes (€)'};
  const numero=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const selector=el.querySelector('select'),grafico=el.querySelector('.serie');
  for(const [k,n] of Object.entries(opciones))selector.add(new Option(n,k));
  selector.value=estado.indicador43||'aus';
  function dibujar(){
   estado.indicador43=selector.value;
   const k=selector.value,max=Math.max(1,...datos.map(x=>Math.abs(x[k])));
   grafico.replaceChildren();
   datos.forEach(x=>{
    const col=document.createElement('button'),v=document.createElement('b'),bar=document.createElement('i'),mes=document.createElement('span');
    col.setAttribute('aria-pressed',String(estado.periodo===x.m));
    col.type='button';v.textContent=numero.format(x[k]);bar.style.height=(Math.abs(x[k])/max*84)+'px';
    mes.textContent=x.m.slice(0,3);col.append(v,bar,mes);
    col.setAttribute('aria-label',x.m+' · '+v.textContent+' '+opciones[k]+'. Ver informe del mes');
    col.onclick=()=>Array.from(document.querySelectorAll('#main [data-p]')).find(b=>b.dataset.p===x.m)?.click();
    grafico.append(col);
   });
  }
  selector.onchange=dibujar;dibujar();
 }
 function habituales(m,hab,fest){
  return hab.filter(h=>!fest[h.d]&&(m.fijos.includes(h.wd)||Number(m.km?.[h.wd])>0)).map(h=>h.d);
 }
 return {icono,dibujarTendencia,habituales};
})();