/* Prueba de persistencia con escrituras diferidas hasta flush, sin datos reales. */
module.exports=function pruebaConfirmaciones(gs){
return new Function(gs+`
 const c={grupo:0,nombre:1,ap1:2,ap2:3,dias:[4,5,6,7,8],partidos:9,ausencias:10,sust:11,km:12,peajes:13,obs:14};
 const sheets={Diciembre:[['Zona','Ana','Prueba','',1,'','','','','',1.5,'','','',''],['Zona','Luis','Prueba','','','','','','','','',2.5,'','','']],_Dias:[],_Registro:[]};
 const cache=new Map(), pendientes=[], eventos=[];let locked=false, omitirDias=false, alterarImporte=false;
 const SpreadsheetApp={flush(){eventos.push('flush');while(pendientes.length)pendientes.shift()();}};
 const CacheService={getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>{if(!locked)throw Error('caché fuera del bloqueo');cache.set(k,v)},removeAll:ks=>{eventos.push('invalidar');ks.forEach(k=>cache.delete(k));}})};
 const LockService={getScriptLock:()=>({tryLock:()=>{if(locked)throw Error('bloqueo duplicado');locked=true;return true},releaseLock:()=>{locked=false}})};
 function fake(n){return {n,getLastRow:()=>sheets[n].length+1,getRange:(row,col,h,w)=>({getValues:()=>sheets[n].slice(row-2,row-2+h).map(r=>r.slice(col-1,col-1+w)),setValues:values=>{if(!locked)throw Error('escritura sin bloqueo');pendientes.push(()=>values.forEach((v,i)=>{const r=sheets[n][row-2+i]||(sheets[n][row-2+i]=[]);v.forEach((x,j)=>{if(n==='_Dias'&&omitirDias)return;if(n==='Diciembre'&&alterarImporte&&col-1+j===10){r[col-1+j]=99;return;}r[col-1+j]=x;})}))}}),appendRow:v=>pendientes.push(()=>sheets[n].push(v))};}
 hoja_=n=>fake(n);hojaMes_=n=>fake(n);filas_=sh=>sheets[sh.n].map(r=>r.slice());columnasMes_=()=>c;
 fijosMap_=()=>({});bajas_=()=>({});filasCache_=()=>[];ajustes_=()=>({TEMPORADA_INICIO:2026,cerrados:[]});
 usuario_=()=>({persona:'Responsable',grupos:['Zona'],admin:true});comprobarMes_=()=>{};comprobarGrupo_=()=>{};festivosDelMes_=()=>({});
 ACCIONES.login=()=>({meses:['Diciembre'],mesActual:'Diciembre'});
 const leer=()=>ACCIONES.mes({codigo:'TEST',mes:'Diciembre'}).grupos.Zona;
 const arranque=()=>ACCIONES.inicio({codigo:'TEST',mes:'Diciembre'}).datos.grupos.Zona;
 const a={mes:'Diciembre',grupo:'Zona',key:claveMonitor_('Ana','Prueba',''),dias:[7],ausencias:1.5};
 const b={mes:'Diciembre',grupo:'Zona',key:claveMonitor_('Luis','Prueba',''),dias:[],sust:2.5};
 const antes=leer().every(m=>m.estado==='enhoja');
 eventos.length=0;
 const res=ACCIONES.lote({codigo:'TEST',items:[a,b,{...a,dias:[14]}].map(params=>({action:'guardarMonitor',params}))});
 const orden=eventos.indexOf('flush')>=0&&eventos.indexOf('flush')<eventos.indexOf('invalidar');
 const dosFilas=sheets._Dias.length===2&&sheets._Dias[0][3]==='14,';
 const despues=leer(), alReabrir=arranque();
 // Simular una entrada obsoleta en caché y comprobar que el arranque la descarta.
 cache.set('mes_v45_Diciembre',JSON.stringify({anio:2026,mesNum:12,grupos:{Zona:despues.map(m=>({...m,estado:'enhoja'}))}}));
 const fresco=arranque().every(m=>m.estado==='guardado');
 // Duplicados históricos: guardado individual actualiza la fila que utiliza la lectura.
 sheets._Dias.push(['Diciembre','Zona',a.key,'7',new Date(),'Anterior']);
 ACCIONES.guardarMonitor({...a,codigo:'TEST',dias:[21]});
 const individual=arranque()[0].estado==='guardado'&&arranque()[0].dias.join(',')==='21';
 // Una edición manual de los viajes invalida una confirmación antigua, como antes.
 sheets.Diciembre[0][4]=2;
 const editado=arranque()[0].estado==='enhoja';
 const codificacion=leerDias_(codificarDias_([7,14])).join(',')==='7,14'&&leerDias_(codificarDias_([])).length===0&&leerDias_(7.14)===null&&leerDias_(0)===null;
 const previo=sheets._Dias.map(r=>r.slice());sheets._Dias=[];omitirDias=true;
 const sinRegistro=ACCIONES.lote({codigo:'TEST',items:[{action:'guardarMonitor',params:b} ]})[0];omitirDias=false;sheets._Dias=previo;
 const detectaFalta=!sinRegistro.ok&&/registro en _Dias/.test(sinRegistro.error);
 alterarImporte=true;const cambiado=ACCIONES.lote({codigo:'TEST',items:[{action:'guardarMonitor',params:a}]})[0];alterarImporte=false;
 const detectaImporte=!cambiado.ok&&/importes/.test(cambiado.error);
 const confirmacionReal=res.every(x=>x.ok&&x.data.confirmado===true);
 return {antes,ok:res.every(x=>x.ok),orden,dosFilas,despues:despues.every(m=>m.estado==='guardado'),alReabrir:alReabrir.every(m=>m.estado==='guardado'),decimales:alReabrir[0].datos.ausencias===1.5&&alReabrir[1].datos.sust===2.5,fresco,individual,editado,codificacion,detectaFalta,detectaImporte,confirmacionReal};
 `)();
};
