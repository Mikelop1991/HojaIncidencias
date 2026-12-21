/* Creación de meses: hojas simuladas, sin acceso a datos reales. */
module.exports=function(gs){
return new Function(gs+`
 const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
 const h=CABECERA_MES.slice();
 const make=(name,rows,forms)=>({name,rows,forms:forms||rows.map(()=>Array(15).fill('')),
 getName(){return this.name},getLastColumn(){return 15},getLastRow(){return this.rows.length},
 getRange(r,c,n,w){let self=this;return {getValues(){return self.rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w))},getFormulas(){return self.forms.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w))}}},
 copyTo(){assert(locked,'copia sin bloqueo');copies++;let copy=make('Copia de '+this.name,this.rows.map(r=>r.slice()),this.forms.map(r=>r.slice()));sheets[copy.name]=copy;return copy},
 getRangeList(ranges){let self=this;return {clearContent(){assert(locked,'limpieza sin bloqueo');if(fail)throw Error('Fallo simulado');ranges.forEach(a=>{let m=a.match(/^([A-Z])(\\d+):([A-Z])(\\d+)$/);for(let c=m[1].charCodeAt(0)-65;c<=m[3].charCodeAt(0)-65;c++)self.rows[+m[2]-1][c]=''})}}},
 setName(n){delete sheets[this.name];this.name=n;sheets[n]=this;return this}});
 const monitor=['Zona','Ana','Prueba','',4,3,2,1,1,2,1.5,2.5,40,5,'Obs'];
 let sheets={},locked=false,copies=0,fail=false,confirmaciones=[],admin=true;
 ['Octubre','Noviembre','Diciembre'].forEach(m=>{sheets[m]=make(m,[h.slice(),monitor.slice()])});
 const ss={getSheetByName:n=>sheets[n],deleteSheet(sh){assert(sh.name.startsWith('Copia de '),'borrado de hoja original');delete sheets[sh.name]}};
 ss_=()=>ss;hoja_=()=>null;filas_=()=>confirmaciones;usuario_=()=>({admin,persona:'Admin'});
 ajustes_=()=>({TEMPORADA_INICIO:2026});invalidarMes_=()=>{};log_=()=>{};
 mesesDisponibles_=()=>MESES.filter(m=>sheets[m]);
 const SpreadsheetApp={flush(){}};
 const LockService={getScriptLock:()=>({tryLock(){assert(!locked,'doble bloqueo');locked=true;return true},releaseLock(){locked=false}})};
 const plan=ACCIONES.planMes({codigo:'a'});
 assert(plan.mes==='Enero'&&plan.anio===2027&&plan.origen==='Diciembre','plan diciembre a enero');
 admin=false;let denied=false;try{ACCIONES.crearMes({mes:'Enero',origen:'Diciembre'})}catch(e){denied=true}assert(denied&&copies===0,'permisos');
 admin=true;let invalid=false;try{ACCIONES.crearMes({mes:'Febrero',origen:'Diciembre'})}catch(e){invalid=true}assert(invalid&&copies===0,'no saltar meses');
 confirmaciones=[['Enero']];let orphan=false;try{ACCIONES.crearMes({mes:'Enero',origen:'Diciembre'})}catch(e){orphan=true}assert(orphan&&copies===0,'no copiar sobre confirmaciones existentes');confirmaciones=[];
 fail=true;let rejected=false;try{ACCIONES.crearMes({mes:'Enero',origen:'Diciembre'})}catch(e){rejected=true}assert(rejected&&!sheets.Enero&&!sheets['Copia de Diciembre']&&!locked,'rollback');fail=false;
 let r=ACCIONES.crearMes({mes:'Enero',origen:'Diciembre'});
 assert(r.creado&&r.meses.includes('Enero')&&sheets.Enero.rows[1].slice(0,4).join()===monitor.slice(0,4).join(),'creación');
 assert(sheets.Enero.rows[1].slice(4).every(x=>x==='')&&sheets.Diciembre.rows[1].join()===monitor.join(),'limpieza e histórico protegido');
 const prevCopies=copies;r=ACCIONES.crearMes({mes:'Enero',origen:'Diciembre'});
 assert(!r.creado&&copies===prevCopies&&ACCIONES.planMes({}).mes==='Febrero','reintento idempotente');
 return true;
`)();
};
