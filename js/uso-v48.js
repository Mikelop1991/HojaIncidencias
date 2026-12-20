/* Funciones de la vista. Los borradores nunca forman parte de la cola de envíos. */
const Uso48 = (() => {
  const clave = () => 'inc_trabajo48_' + S.codigo;
  function leer() {
    const datos=store.getJ(clave())||{};
    const limite=Date.now()-7*86400000;
    let caducado=false;
    for(const k of Object.keys(datos)){
      if(datos[k].t<limite){delete datos[k];caducado=true;}
    }
    if(caducado)store.setJ(clave(),datos);
    return datos;
  }
  const claves=()=>new Set(Object.keys(leer()));
  function escribir(cambios) {
    return store.setJ(clave(), {...leer(), ...cambios});
  }
  const id = (tipo, d, persona) => JSON.stringify([tipo,d.anio || S.datos[d.mes]?.anio || (MESES_NUM[d.mes]>=9?2026:2027),d.mes,persona]);
  const fichaId = (m,d=S.datosMes) => id('monitor',d,[d.grupo,m.key]);
  const misId = d => id('mis',d,d.responsable);
  function borrador(k) {
    return leer()[k];
  }
  function quitar(k) {
    const datos=leer();
    if (datos[k]) {delete datos[k]; store.setJ(clave(),datos);}
  }
  function guardar(k, datos) {
    const ok=escribir({[k]:{...datos,t:Date.now()}});
    if(!ok) toast('No hay espacio para el borrador. Guarda antes de salir.',true);
    return ok;
  }
  function copiarFicha() {
    const f=S.ficha;
    if(!f?.sucio || bloq(S.datosMes)) return;
    guardar(fichaId(f.m), {v:f.v,dias:[...f.sel],version:f.m.actualizado});
  }
  function recuperar(f) {
    const k=fichaId(f.m), b=borrador(k);
    if(!b || bloq(S.datosMes)) return;
    const aviso=b.version!==f.m.actualizado?'La ficha ha cambiado en la hoja. Comprueba los datos antes de guardar. ':'';
    if(confirm(aviso+'¿Recuperar el borrador local de '+f.m.nombre+' de '+S.mes+'? Cancelar descarta el borrador.')){
      f.v=b.v; f.sel=new Set(b.dias); f.sucio=true;
    } else quitar(k);
  }
  function prepararMis(d,v,actualizar) {
    const k=misId(d), b=borrador(k);
    const campos=['mKm','o-sust','mPeajes','mObs'];
    if(b && confirm('¿Recuperar el borrador de '+d.responsable+' de '+S.mes+'? Revisa los datos antes de guardar. Cancelar descarta el borrador.')){
      campos.forEach(c=>$('#'+c).value=b[c]);
      v.partidos=b.partidos; $('#o-partidos').textContent=v.partidos;
      actualizar();
    } else if(b) quitar(k);
    const copiar=()=>guardar(k,{partidos:v.partidos,...Object.fromEntries(campos.map(c=>[c,$('#'+c).value]))});
    campos.forEach(c=>$('#'+c).addEventListener('input',copiar));
    document.querySelectorAll('#main [data-m]').forEach(el=>el.addEventListener('click',copiar));
    $('#main').dataset.borrador=k;
  }
  function visibles(d=S.datosMes) {
    return RevisionMensual.preparar(d.monitores,S.filtro,S.revisionFiltro).lista;
  }
  const pendiente=m=>['pendiente','enhoja','error'].includes(m.estado);
  function siguiente(m) {
    const lista=visibles(), i=lista.indexOf(m);
    return i<0?null:[...lista.slice(i+1),...lista.slice(0,i)].find(pendiente);
  }
  function navegacion(f) {
    const l=visibles(), i=l.indexOf(f.m);
    const contador=i<0?'Fuera del filtro':(i+1)+' de '+l.length;
    return '<nav class="pasar48" aria-label="Fichas del listado">'+
      '<button data-paso48="-1" '+(i<=0?'disabled':'')+'>‹ Anterior</button>'+
      '<span>'+contador+' · '+l.filter(pendiente).length+' por revisar</span>'+
      '<button data-paso48="1" '+(i<0||i===l.length-1?'disabled':'')+'>Siguiente ›</button></nav>';
  }
  function enlazarFicha(f) {
    document.querySelectorAll('[data-paso48]').forEach(el=>el.onclick=()=>{
      const l=visibles(), i=l.indexOf(f.m), m=l[i+Number(el.dataset.paso48)];
      if(i<0||!m)return;
      if(f.sucio && (!confirm('¿Continuar dejando un borrador en este móvil?') ||
        !guardar(fichaId(f.m),{v:f.v,dias:[...f.sel],version:f.m.actualizado}))) return;
      abrirFicha(m,true);
    });
  }
  function recordar(m) {
    escribir({ultimo:{t:Date.now(),k:fichaId(m),y:window.scrollY,modo:S.revisionFiltro||'todos',filtro:S.filtro}});
  }
  function reanudar(d) {
    const u=leer().ultimo;
    const m=u&&d.monitores.find(x=>fichaId(x,d)===u.k);
    if(!m)return;
    const b=document.createElement('button');
    b.className='volver48'; b.textContent='Retomar · '+m.nombre+' '+(m.ap1||'');
    b.onclick=()=>{
      S.revisionFiltro=u.modo; S.filtro=u.filtro;
      if(!visibles().includes(m)){S.revisionFiltro='todos';S.filtro='';}
      pintarLista(); window.scrollTo(0,u.y);
      abrirFicha(m);
    };
    $('.buscador-mes').after(b);
  }

  // Solo se puede cancelar un paquete que todavía no ha salido del dispositivo.
  let retenidos=[], reloj;
  function soltar(){
    clearTimeout(reloj); retenidos=[];
    $('#deshacer48').hidden=true;
  }
  function retener(items,antes) {
    soltar();
    retenidos=items;
    const b=$('#deshacer48');
    b.hidden=false; b.textContent='Todo OK ('+items.length+') · Deshacer';
    b.onclick=()=>{
      if(S.ficha||!items.every(x=>S.cola.includes(x)))return;
      const nueva=S.cola.filter(x=>!items.includes(x));
      if(!store.setJ('inc_cola_'+S.codigo,nueva)){toast('No se pudo deshacer. Revisa el almacenamiento.',true);return;}
      S.cola=nueva;
      items.forEach(({params:p},i)=>{
        const m=S.datos[p.mes]?.grupos[p.grupo]?.find(x=>x.key===p.key);
        if(m)Object.assign(m,antes[i]);
      });
      soltar();invalidarInformes();guardarCache();estadoConexion();
      if(S.tab==='monitores')pintar();
      toast('Confirmación cancelada'); enviarCola();
    };
    reloj=setTimeout(()=>{soltar();estadoConexion();enviarCola();},5000);
  }
  function paquete(){
    if(retenidos.length&&!retenidos.every(x=>S.cola.includes(x)))soltar();
    return S.cola.filter(x=>!retenidos.includes(x)).slice(0,30);
  }
  function alertas(d,c) {
    const avisos=[];
    const revisados=new Set(d.avisos.filter(a=>a.tipo==='cambio').map(a=>String(a.codigo)));
    const nombres=['transporte','sábados','ausencias','complemento','kilometraje','peajes'];
    for(const cambio of c.cambios){
      const base=d.anterior.v[cambio.codigo];
      if(!base||revisados.has(String(cambio.codigo)))continue;
      cambio.dif.forEach((v,i)=>{
        const anterior=Math.abs(Number(base[i])||0), actual=Math.abs(Number(base[i]||0)+v);
        if(actual-anterior < (i===4?100:50) || actual<anterior*1.5)return;
        avisos.push('<li>'+esc(cambio.nombre)+' · '+nombres[i]+': '+nf(Number(base[i]||0),2)+' → '+nf(Number(base[i]||0)+v,2)+(i===4?' km':' €')+'</li>');
      });
    }
    return avisos.length?'<details class="tarjeta noprint"><summary>Revisar variaciones · '+avisos.length+'</summary><p class="ayuda">Aumentos en valor absoluto desde '+esc(c.mes)+' de al menos un 50 % y 50 € o 100 km. Solo códigos comunes sin otro aviso de cambio. Son orientativos.</p><ul>'+avisos.join('')+'</ul></details>':'';
  }
  return {claves,fichaId,misId,quitar,borrador,limpiar:()=>store.del(clave()),copiarFicha,recuperar,prepararMis,
    siguiente,navegacion,enlazarFicha,recordar,reanudar,retener,enEspera:n=>retenidos.length===n,paquete,alertas};
})();
