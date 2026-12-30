/* PRIVATE backend. Deploy executing as the owner; access: Anyone.
   Every private route independently checks the user's server-side assignment. */
const SCHEMA={
  Sucursales:['ID','Nombre','JSON'],
  Usuarios:['ID','Correo','Nombre','Rol','Sucursal','Activo','JSON'],
  Eventos:['ID','Fecha','Sucursales','Tipo','Concepto','Bancos_entradas','Bancos_salidas','Efectivo_entradas','Efectivo_salidas','JSON'],
  Cierres:['ID','Sucursal','Mes','Cerrado','JSON'],
  Auditoria:['ID','Fecha','Usuario','Accion','Detalle','JSON'],
  Importaciones:['ID','Fecha','Sucursal','Archivo','JSON'],
  Flota:['ID','Placa','Sucursal','Estado','JSON'],
  Alquileres:['ID','Sucursal','Estado','Cliente','Reserva','Contrato','JSON'],
  Catalogos:['ID','Tipo','Nombre','JSON'],
  Gestion:['ID','Sucursal','Tipo','Fecha','Estado','JSON'],
  Adjuntos:['ID','Sucursal','Archivo','P1','P2','P3','P4','P5','P6','P7','P8','P9','P10','JSON']
};
function prop_(){return PropertiesService.getScriptProperties();}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,'0')).join('');}
function uuid_(){return Utilities.getUuid();}
function now_(){return new Date().toISOString();}
let request6_=null;
function book_(){if(request6_?.book)return request6_.book;const id=prop_().getProperty('SHEETS_ID');Ledger.assert(id,'Ejecuta setup() antes de continuar.',503);const b=SpreadsheetApp.openById(id);if(request6_)request6_.book=b;return b;}
function tab_(name){if(request6_?.tabs[name])return request6_.tabs[name];Ledger.assert(Object.hasOwn(SCHEMA,name),'Tabla inválida.');const s=book_().getSheetByName(name);Ledger.assert(s,'Falta la pestaña '+name+'. Ejecuta setup().',503);if(request6_)request6_.tabs[name]=s;return s;}
function all_(name){if(request6_&&Object.hasOwn(request6_.rows,name))return request6_.rows[name];const s=tab_(name),n=s.getLastRow();Ledger.assert(n<40000,'Archiva el libro antes de seguir; se alcanzó la capacidad operativa.',503);const rows=n<2?[]:s.getRange(2,SCHEMA[name].length,n-1,1).getValues().map(row=>{try{return JSON.parse(row[0]);}catch(e){throw new Error('Registro JSON incompleto en '+name);}});if(request6_)request6_.rows[name]=rows;return rows;}
function invalidate6_(name){if(request6_)delete request6_.rows[name];}
function ensureRows6_(s,n){if(typeof s.getMaxRows==='function'&&s.getMaxRows()<n)s.insertRowsAfter(s.getMaxRows(),n-s.getMaxRows());}
function safe_(v){return typeof v==='string'&&/^[\s]*[=+\-@]/.test(v)?"'"+v:v??'';}
function cells_(name,r){
  const keys={Gestion:['id','branch','type','date','status'],Flota:['id','plate','branch','status'],Alquileres:['id','branch','status','customer','reservation','contract'],Catalogos:['id','type','name'],Sucursales:['id','name'],Usuarios:['id','email','name','role','branch','active'],Cierres:['id','branch','month','closed'],Auditoria:['id','at','user','action','detail'],Importaciones:['id','at','branch','file']};
  if(name==='Eventos'){const sums={Bancos:[0,0],Efectivo:[0,0]};for(const l of r.legs){sums[l.account][0]+=l.in;sums[l.account][1]+=l.out;}return [r.id,r.date,[...new Set(r.legs.map(l=>l.branch))].join(','),r.kind,safe_(r.description),...sums.Bancos.map(n=>n/100),...sums.Efectivo.map(n=>n/100),JSON.stringify(r)];}
  return [...keys[name].map(k=>safe_(r[k])),JSON.stringify(r)];
}
function appendMany_(name,items){if(!items.length)return;const s=tab_(name),last=s.getLastRow();Ledger.assert(last+items.length<40000,'Capacidad del libro agotada.',503);const first=last+1;ensureRows6_(s,first+items.length-1);s.getRange(first,1,items.length,SCHEMA[name].length).setValues(items.map(r=>cells_(name,r)));SpreadsheetApp.flush();if(request6_&&Object.hasOwn(request6_.rows,name))request6_.rows[name]=request6_.rows[name].concat(items);}
function append_(name,r){appendMany_(name,[r]);}
function replace_(name,index,r){tab_(name).getRange(index+2,1,1,SCHEMA[name].length).setValues([cells_(name,r)]);SpreadsheetApp.flush();if(request6_&&Object.hasOwn(request6_.rows,name)){const rows=request6_.rows[name].slice();rows[index]=r;request6_.rows[name]=rows;}}
function audit_(u,action,detail){append_('Auditoria',{id:uuid_(),at:now_(),user:u.email,action,detail:String(detail||'')});}
function publicUser_(u){return {id:u.id,email:u.email,name:u.name,role:u.role,branch:u.branch,active:u.active,mustChangePassword:!!u.mustChangePassword,passwordReady:!!u.password};}
function rate_(key,limit,seconds){const p=prop_(),k='rate:'+hash_(key),t=Date.now();let r=JSON.parse(p.getProperty(k)||'null');if(!r||r.expires<t)r={count:0,expires:t+seconds*1000};Ledger.assert(r.count<limit,'Demasiadas solicitudes. Espera un momento.',429);r.count++;p.setProperty(k,JSON.stringify(r));}
function clean_(){const p=prop_(),values=p.getProperties(),t=Date.now();for(const k of Object.keys(values))if(k.startsWith('session:')||k.startsWith('rate:')){try{if(JSON.parse(values[k]).expires<t)p.deleteProperty(k);}catch(_){p.deleteProperty(k);}}}
function key_(key){Ledger.assert(typeof key==='string'&&/^[A-Za-z0-9_-]{16,100}$/.test(key),'Falta una clave de operación válida.');return key;}
function closed_(branch,date){return all_('Cierres').some(c=>c.branch===branch&&c.month===date.slice(0,7)&&c.closed);}
function post_(u,d,key){
  const branch=Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.write(u);key_(key);const events=all_('Eventos'),requestKey=u.id+':'+key,digest=hash_(JSON.stringify(d));
  const old=events.find(e=>e.requestKey===requestKey);if(old){Ledger.assert(old.digest===digest,'La clave ya se utilizó con otros valores.',409);Ledger.assert(old.legs.every(l=>u.role==='admin'||l.branch===u.branch)&&(!old.branch||u.role==='admin'||old.branch===u.branch),'Operación fuera de tu sucursal.',403);return {id:old.id,reused:true};}
  const e=buildEntry7_(u,d,events,all_('Sucursales'),uuid_(),now_());
  for(const l of e.legs)Ledger.assert(!closed_(l.branch,e.date),'El mes está cerrado para una de las sucursales.',409);
  if(e.kind==='edit'){const old=Ledger.effective(events).find(x=>x.id===e.target);Ledger.assert(!closed_(branch,old.date)&&!closed_(branch,e.date),'Reabre el mes original y el nuevo antes de editar.',409);}
  if(e.kind==='classification'){const old=Ledger.effective(events).find(x=>x.id===e.target);Ledger.assert(!closed_(branch,old.date),'Reabre el mes original antes de reclasificar.',409);}
  opsGuard5_(u,d,e,events);e.requestKey=requestKey;e.digest=digest;append_('Eventos',e);return {id:e.id};
}
function saveUser_(u,d){
  Ledger.admin(u);const email=Ledger.text(d.email,'Correo',200).toLowerCase();Ledger.assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Correo inválido.');Ledger.assert(['admin','operator','viewer'].includes(d.role),'Rol inválido.');Ledger.assert(typeof d.active==='boolean','Estado inválido.');
  const branch=d.role==='admin'?'':Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.assert(d.role==='admin'||branch,'Selecciona una sucursal.');
  const users=all_('Usuarios'),i=users.findIndex(x=>x.email===email),old=users[i];if(old&&old.role==='admin'&&(!d.active||d.role!=='admin'))Ledger.assert(users.some(x=>x.id!==old.id&&x.role==='admin'&&x.active&&x.password),'Debe quedar al menos un administrador activo con contraseña.');
  Ledger.assert(old||d.credential,'Asigna una contraseña inicial al nuevo usuario.');
  const password=d.credential?credential_(d.credential):(old?old.password:null);
  const user={id:old?old.id:uuid_(),email,name:Ledger.text(d.name,'Nombre',100),role:d.role,branch,active:d.active,version:(old?old.version:0)+1,password,mustChangePassword:d.credential?true:!!old.mustChangePassword};
  if(old)replace_('Usuarios',i,user);else append_('Usuarios',user);audit_(u,'user.save',email+' / '+d.role+' / '+branch+(d.credential?' / contraseña inicial o restablecida':''));return {id:user.id};
}
function import_(u,d,key){
  Ledger.admin(u);key_(key);const branch=Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.assert(branch,'Selecciona la sucursal de destino.');const p=d.payload;Ledger.validateImport(p);Ledger.assert(!opsRows5_(branch).some(x=>x.type==='cash'&&x.status==='active'),'Anula los arqueos antes de importar históricos.');
  const events=all_('Eventos'),list=Ledger.importEvents(p,branch,u.email,now_());const ids=new Set(events.map(e=>e.id));const present=list.filter(e=>ids.has(e.id));
  if(present.length){Ledger.assert(present.length===list.length,'Importación parcial detectada. Revisa el libro antes de repetir.',409);
    if(!all_('Importaciones').some(i=>i.id===p.sha256+'-'+branch))append_('Importaciones',{id:p.sha256+'-'+branch,at:now_(),branch,file:p.source_name,count:p.records.length,controls:p.controls,operational_reference:p.operational_reference,issues:p.issues});
    return {count:p.records.length,reused:true};}
  Ledger.assert(!events.some(e=>e.legs.some(l=>l.branch===branch)),'La importación inicial requiere una sucursal sin movimientos.',409);
  for(const e of list)Ledger.assert(!closed_(branch,e.date),'Abre los meses antes de importar.',409);
  // One contiguous range write for all imported events; retry is checked using deterministic IDs.
  appendMany_('Eventos',list);
  append_('Importaciones',{id:p.sha256+'-'+branch,at:now_(),branch,file:p.source_name,count:p.records.length,controls:p.controls,operational_reference:p.operational_reference,issues:p.issues});
  return {count:p.records.length};
}
function report7_(u,d,branches){const report=Ledger.report(all_('Eventos'),u,d,branches),rentals=new Map(latest4_('Alquileres').map(r=>[r.id,r]));if(d.view==='overview')report.rows=report.rows.slice(-6);for(const l of [...report.rows,...report.guaranteeAccounts]){const r=rentals.get(l.reference);if(r&&r.branch===l.branch){l.document=[r.reservation,r.contract].filter(Boolean).join(' / ')||'Sin número';l.customer=r.customer;l.vehicle=l.vehicle||r.vehicleLabel;}}
 if(d.view==='financial'){const visible=new Set(report.by_branch.map(b=>b.branch)),asOf=d.end||opsDate5_(),docs=latest4_('Gestion').filter(x=>visible.has(x.branch)&&x.date<=asOf&&x.status==='active'),alloc=new Map();for(const x of docs)if(x.type==='allocation')alloc.set(x.parent,(alloc.get(x.parent)||0)+x.amount);let payable=0,receivable=0;for(const x of docs){const balance=Math.max(0,(x.amount||0)-(alloc.get(x.id)||0));if(x.type==='payable')payable+=balance;if(x.type==='receivable')receivable+=balance;}const paid=new Map();for(const e of Ledger.effective(all_('Eventos')))if(e.date<=asOf)for(const l of e.legs)if(visible.has(l.branch)&&l.reference)paid.set(l.reference,(paid.get(l.reference)||0)+(l.rentalPaid||0));let rentDue=0;for(const r of rentals.values())if(visible.has(r.branch)&&r.start<=asOf&&!['cancelled','completed'].includes(r.status))rentDue+=Math.max(0,r.rentTotal-(paid.get(r.id)||0));report.obligations={payable,receivable,rentDue};}if(d.view==='overview'){delete report.guaranteeAccounts;delete report.owners;}return report;}
function route_(q){const previous=request6_;request6_={book:null,tabs:{},rows:{},latest:{}};try{return route6_(q);}finally{request6_=previous;}}
function route6_(q){
  Ledger.assert(q&&typeof q==='object'&&!Array.isArray(q),'Solicitud inválida.');const path=q.path,method=q.method||'GET',d=q.data||{};Ledger.assert(['GET','POST'].includes(method),'Método inválido.');
  if(path==='config'&&method==='GET')return {name:'Power Rent a Car',version:'7.0',accounts:Ledger.ACCOUNTS,auth:'sheets-password'};
  if(path==='auth/params'&&method==='POST')return passwordParams_(d);
  if(path==='login'&&method==='POST'){const result=login_(d),branches=all_('Sucursales'),out={...result,bootstrap:bootstrap6_(result.user,branches)};if(d.overview&& !result.user.mustChangePassword){try{out.initialReport=report7_(result.user,{start:d.overview.start,end:d.overview.end,branch:result.user.branch,view:'overview'},branches);}catch(e){console.error('Resumen inicial no disponible: '+String(e));}}return out;}
  const u=auth_(q.token),branches=all_('Sucursales');
  if(path==='logout'&&method==='POST'){prop_().deleteProperty('session:'+hash_(q.token));return {ok:true};}
  if(path==='bootstrap'&&method==='GET')return bootstrap6_(publicUser_(u),branches);
  if(path==='auth/password'&&method==='POST')return changePassword_(u,d);
  Ledger.assert(!u.mustChangePassword,'Debes cambiar la contraseña inicial antes de continuar.',403);
  if(path==='daily'&&method==='GET')return daily6_(u,d,branches);
  if(path==='daily-sheets'&&method==='POST')return dailySheets6_(u,d,branches);
  if(path==='fleet-import'&&method==='POST')return fleetImport6_(u,d,q.key,branches);
  if(path==='report'&&method==='GET')return report7_(u,d,branches);
  if(path==='guarantee-list'&&method==='GET')return report7_(u,{branch:d.branch,end:d.end||opsDate5_(),view:'totals'},branches).guaranteeAccounts;
  if(path==='guarantees'&&method==='GET')return report7_(u,{branch:d.branch,end:d.end||opsDate5_()},branches);
  if(path==='management')return method==='GET'?opsRead5_(u,d,branches):opsSave5_(u,d,q.key,branches);
  if(path==='attachments')return opsFiles5_(u,d,method,q.key,branches);
  if(path==='movement-options'&&method==='GET'){const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');return {fleet:latest4_('Flota').filter(v=>v.branch===branch&&!v.archived).map(v=>({id:v.id,plate:v.plate,model:v.model,powerBps:v.powerBps})),rentals:latest4_('Alquileres').filter(r=>r.branch===branch&&['reserved','active','returned'].includes(r.status)).map(r=>({id:r.id,contract:r.contract,reservation:r.reservation,customer:r.customer,vehicle:r.vehicle,vehicleLabel:r.vehicleLabel,status:r.status}))};}
  if(path==='operations')return operations4_(u,d,method,q.key,branches);
  if(path==='fleet')return fleet4_(u,d,method,q.key,branches);
  if(path==='available'&&method==='GET')return available4_(u,d,branches);
  if(path==='catalogs')return catalog4_(u,d,method,q.key);
  if(path==='rental-history'&&method==='GET')return rentalHistory4_(u,d,branches);
  if(path==='entry'&&method==='POST')return post_(u,d,q.key);
  if(path==='users'){Ledger.admin(u);if(method==='GET')return all_('Usuarios').map(publicUser_);return saveUser_(u,d);}
  if(path==='branch'&&method==='POST'){Ledger.admin(u);const i=branches.findIndex(b=>b.id===d.id);Ledger.assert(i>=0,'Sucursal inválida.');replace_('Sucursales',i,{id:d.id,name:Ledger.text(d.name,'Nombre',80)});audit_(u,'branch.rename',d.id);return {ok:true};}
  if(path==='periods'){Ledger.admin(u);if(method==='GET')return all_('Cierres');const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');Ledger.month(d.month);Ledger.assert(typeof d.closed==='boolean','Estado inválido.');const reason=Ledger.text(d.reason,'Motivo',300);const rows=all_('Cierres'),id=branch+'-'+d.month,i=rows.findIndex(x=>x.id===id),r={id,branch,month:d.month,closed:d.closed,reason,user:u.email,at:now_()};if(i<0)append_('Cierres',r);else replace_('Cierres',i,r);audit_(u,d.closed?'period.close':'period.reopen',id+' '+reason);return r;}
  if(path==='import'&&method==='POST')return import_(u,d,q.key);
  if(path==='imports'&&method==='GET')return all_('Importaciones').filter(r=>u.role==='admin'||r.branch===u.branch);
  if(path==='summary-sheet'&&method==='POST'){Ledger.admin(u);return summarySheet_(u,d);}
  if(path==='audit'&&method==='GET'){Ledger.admin(u);return [...all_('Auditoria'),...['Alquileres','Flota','Catalogos','Gestion','Adjuntos'].flatMap(n=>all_(n).map(x=>({id:x.id,at:x.at,user:x.author,action:n+'.save',detail:x.id+' / '+(x.status||x.name||'')}))),...all_('Eventos').map(e=>({id:e.id,at:e.created,user:e.author,action:'entry.'+e.kind,detail:e.description}))].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,1500);}
  Ledger.assert(false,'Ruta no encontrada.',404);
}
function doPost(e){
  const lock=LockService.getScriptLock();let result;
  try{Ledger.assert(e&&e.postData&&e.postData.contents.length<=3000000,'Solicitud demasiado grande.');Ledger.assert(lock.tryLock(20000),'Sistema ocupado. Reintenta la misma operación.',503);const props=prop_(),last=Number(props.getProperty('LAST_CLEAN_6')||0);if(Date.now()-last>300000){clean_();props.setProperty('LAST_CLEAN_6',String(Date.now()));}result={ok:true,data:route_(JSON.parse(e.postData.contents))};}
  catch(err){console.error(String(err));result={ok:false,status:err.status||500,error:err.status?err.message:'No se pudo completar. Reintenta la misma solicitud. Si persiste, el administrador debe revisar Ejecuciones en Apps Script.'};}
  finally{if(lock.hasLock())lock.releaseLock();}
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
function doGet(){return ContentService.createTextOutput('Power Rent a Car: servicio contable activo. Inicia sesión desde la página web.');}
function setup(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    const p=prop_(),email=(p.getProperty('ADMIN_EMAIL')||'').trim().toLowerCase();Ledger.assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Configura ADMIN_EMAIL.');
    let id=p.getProperty('SHEETS_ID');if(!id){id=SpreadsheetApp.create('Power Rent a Car — Contabilidad').getId();p.setProperty('SHEETS_ID',id);}const ss=SpreadsheetApp.openById(id);ss.setSpreadsheetTimeZone('America/Guayaquil');
    for(const name of Object.keys(SCHEMA)){const headers=SCHEMA[name];let s=ss.getSheetByName(name);if(!s)s=ss.insertSheet(name);if(s.getLastRow())Ledger.assert(JSON.stringify(s.getRange(1,1,1,headers.length).getValues()[0])===JSON.stringify(headers),'Esquema distinto en '+name+'. No se reemplazaron datos.');else s.getRange(1,1,1,headers.length).setValues([headers]);s.setFrozenRows(1);s.getRange(1,1,1,headers.length).setBackground('#172435').setFontColor('#ffffff').setFontWeight('bold');s.hideColumns(headers.length);s.autoResizeColumns(1,headers.length-1);}
    if(!all_('Sucursales').length)appendMany_('Sucursales',[{id:'S01',name:'Ambato'},{id:'S02',name:'Riobamba'},{id:'S03',name:'Latacunga'},{id:'S04',name:'Quito'}]);Ledger.assert(all_('Sucursales').length===4,'El libro debe tener cuatro sucursales.');
    provisionAdmin_(email);
    console.log('Configuración lista. Libro privado: '+ss.getUrl());
  }finally{lock.releaseLock();}
}

/* V4: private rental subledger, fleet and configurable catalogs. All routes run under doPost lock. */
function categories4_(){return {...Ledger.CATEGORIES,...Object.fromEntries(all_('Catalogos').filter(x=>x.type==='category').map(x=>[x.name,x.flow]))};}
function concepts4_(){return [...new Set(['RESERVA','RENTA','GARANTÍA','REPARACIÓN','DÍA EXTRA','COMBUSTIBLE','MULTA','LIMPIEZA','DEVOLUCIÓN','COMISIÓN','PENALIDAD RESERVA','OTROS',...all_('Catalogos').filter(x=>x.type==='concept').map(x=>x.name)])].sort((a,b)=>a.localeCompare(b,'es'));}
function latest4_(name){const source=all_(name),cached=request6_?.latest[name];if(cached&&cached.source===source)return cached.values;const values=[...new Map(source.map(x=>[x.id,x])).values()];if(request6_)request6_.latest[name]={source,values};return values;}
function replay4_(name,u,d,key){key_(key);const old=all_(name).find(x=>x.requestKey===u.id+':'+key);if(old)Ledger.assert(old.digest===hash_(JSON.stringify(d)),'La clave ya se utilizó con otros valores.',409);return old;}
function stamp4_(u,d,key,r){return {...r,requestKey:u.id+':'+key,digest:hash_(JSON.stringify(d)),author:u.email,at:now_()};}
function catalog4_(u,d,method,key){if(method==='GET')return {categories:categories4_(),concepts:concepts4_()};Ledger.admin(u);const old=replay4_('Catalogos',u,d,key);if(old)return old;const type=d.type,name=Ledger.text(d.name,'Nombre',100).toUpperCase();Ledger.assert(['category','concept'].includes(type),'Tipo inválido.');if(type==='category'){Ledger.assert(['income','fixed','variable','neutral','pending'].includes(d.flow),'Clasificación inválida.');Ledger.assert(!Object.keys(categories4_()).some(c=>c.normalize('NFD').replace(/[\u0300-\u036f]/g,'')===name.normalize('NFD').replace(/[\u0300-\u036f]/g,'')),'Categoría existente.');}else Ledger.assert(!concepts4_().includes(name),'Concepto existente.');const r=stamp4_(u,d,key,{id:uuid_(),type,name,flow:type==='category'?d.flow:''});append_('Catalogos',r);return r;}
function fleet4_(u,d,method,key,branches){const branch=Ledger.scope(u,d.branch,branches),rows=latest4_('Flota');if(method==='GET')return rows.filter(x=>!branch||x.branch===branch);Ledger.admin(u);Ledger.assert(branch,'Selecciona sucursal.');const replay=replay4_('Flota',u,d,key);if(replay)return replay;const old=d.id?rows.find(x=>x.id===d.id):null;Ledger.assert(!d.id||old,'Vehículo no encontrado.');if(d.archive===true){Ledger.assert(old&&old.branch===branch,'Vehículo no encontrado.');Ledger.assert(!latest4_('Alquileres').some(x=>x.vehicle===old.id&&['reserved','active'].includes(x.status)),'El vehículo tiene una reserva o contrato vigente.');const archived=stamp4_(u,d,key,{...old,status:'inactive',archived:true});append_('Flota',archived);return archived;}const plate=Ledger.text(d.plate,'Placa',30).toUpperCase(),model=Ledger.text(d.model,'Modelo',100);Ledger.assert(['available','maintenance','inactive'].includes(d.status),'Estado inválido.');Ledger.assert(!rows.some(x=>x.id!==d.id&&plate7_(x.plate)===plate7_(plate)),'Placa duplicada.');if(old&&(old.branch!==branch||d.status!=='available'))Ledger.assert(!latest4_('Alquileres').some(x=>x.vehicle===old.id&&['reserved','active'].includes(x.status)),'El vehículo tiene una reserva o contrato vigente.');const r=stamp4_(u,d,key,{...old,id:old?.id||uuid_(),branch,plate,model,status:d.status,archived:false,...fleetDetails7_(d,old)});append_('Flota',r);return r;}
function available4_(u,d,branches){const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');Ledger.date(d.start);Ledger.date(d.end);Ledger.assert(d.start<=d.end,'Fechas inválidas.');const rentals=latest4_('Alquileres');return latest4_('Flota').filter(v=>v.branch===branch&&!v.archived&&v.status==='available'&&!rentals.some(r=>r.id!==d.exclude&&r.vehicle===v.id&&(r.status==='reserved'||r.status==='active')&&r.start<=d.end&&(r.end>=d.start||r.status==='active'&&r.end<Utilities.formatDate(new Date(),'America/Guayaquil','yyyy-MM-dd').slice(0,10)))).map(v=>({id:v.id,plate:v.plate,model:v.model}));}
function rentalTotals4_(r,events){const rows=Ledger.effective(events).flatMap(e=>e.legs.filter(l=>l.branch===r.branch&&l.reference===r.id).map(l=>({...l,date:e.date,id:e.id,kind:e.kind,description:e.description,author:e.author})));const sum=k=>rows.reduce((n,l)=>n+(l[k]||0),0);const advance=sum('advance'),guarantee=sum('guarantee'),paid=sum('rentalPaid');return {advance,guarantee,paid,rentDue:r.rentTotal-paid,guaranteeDue:['returned','completed','cancelled'].includes(r.status)?0:Math.max(0,r.guaranteeTarget-guarantee),rows};}
function operations4_(u,d,method,key,branches){const branch=Ledger.scope(u,d.branch,branches),rows=latest4_('Alquileres'),events=all_('Eventos');if(method==='GET'){const byRef=new Map();for(const e of Ledger.effective(events))for(const l of e.legs){if(!l.reference)continue;const k=l.branch+'|'+l.reference,t=byRef.get(k)||{advance:0,guarantee:0,paid:0};t.advance+=l.advance||0;t.guarantee+=l.guarantee||0;t.paid+=l.rentalPaid||0;byRef.set(k,t);}return rows.filter(r=>!branch||r.branch===branch).map(r=>{const t=byRef.get(r.branch+'|'+r.id)||{advance:0,guarantee:0,paid:0};return {...r,...t,rentDue:r.rentTotal-t.paid,guaranteeDue:['returned','completed','cancelled'].includes(r.status)?0:Math.max(0,r.guaranteeTarget-t.guarantee)};});}Ledger.write(u);Ledger.assert(branch,'Selecciona sucursal.');const replay=replay4_('Alquileres',u,d,key);if(replay){Ledger.assert(replay.branch===branch,'Sucursal inválida.',403);return replay;}const old=d.id?rows.find(r=>r.id===d.id&&r.branch===branch):null;Ledger.assert(!d.id||old,'Reserva o contrato no encontrado.',404);if(old)Ledger.assert(String(old.version)===String(d.version),'El registro cambió; actualiza la pantalla.',409);Ledger.assert(['reserved','active','returned','completed','cancelled'].includes(d.status),'Estado inválido.');Ledger.assert(old||['reserved','active'].includes(d.status),'Crea primero una reserva o contrato.');if(old){Ledger.assert(['reserved','active','returned'].includes(old.status)||d.status===old.status,'No se puede reabrir un registro finalizado.');Ledger.assert(!(old.status==='active'&&d.status==='reserved'),'No se puede volver a reserva.');Ledger.assert(!(old.status==='active'&&d.status==='cancelled'),'Finaliza el contrato activo.');Ledger.assert(old.status!=='returned'||['returned','completed'].includes(d.status),'El vehículo ya fue devuelto.');Ledger.assert(old.status!=='reserved'||['reserved','active','cancelled'].includes(d.status),'Convierte la reserva a contrato primero.');}
 Ledger.date(d.start);Ledger.date(d.end);Ledger.assert(d.start<=d.end,'Fechas inválidas.');const reservation=Ledger.text(d.reservation||'','Número de reserva',80,true).toUpperCase(),contract=Ledger.text(d.contract||'','Número de contrato',80,true).toUpperCase();Ledger.assert(!rows.some(x=>x.id!==d.id&&((reservation&&x.reservation===reservation)||(contract&&x.contract===contract))),'Número de reserva o contrato duplicado.');const vehicle=latest4_('Flota').find(v=>v.id===d.vehicle&&v.branch===branch);Ledger.assert(vehicle,'Vehículo inválido.');if(old&&old.status!=='reserved')Ledger.assert(old.vehicle===vehicle.id,'No se cambia el vehículo de un contrato iniciado.');if(['reserved','active'].includes(d.status))Ledger.assert(available4_(u,{branch,start:d.start,end:d.end,exclude:old?.id},branches).some(v=>v.id===vehicle.id),'Vehículo no disponible para estas fechas.',409);
 const r={id:old?.id||'R-'+uuid_(),version:(old?.version||0)+1,branch,status:d.status,customer:Ledger.text(d.customer,'Cliente',150),customerId:Ledger.text(d.customerId,'Identificación del cliente',60),phone:Ledger.text(d.phone||'','Teléfono',60,true),reservation,contract,vehicle:vehicle.id,vehicleLabel:vehicle.plate+' · '+vehicle.model,start:d.start,end:d.end,rentTotal:Ledger.money(d.rentTotal,true),guaranteeTarget:Ledger.money(d.guaranteeTarget,true),notes:Ledger.text(d.notes||'','Observaciones',500,true)};
 if(old&&['completed','cancelled'].includes(old.status))Ledger.assert(r.rentTotal===old.rentTotal&&r.guaranteeTarget===old.guaranteeTarget&&r.start===old.start&&r.end===old.end,'El expediente finalizado solo admite correcciones documentales.');if(old&&['completed','cancelled'].includes(d.status)){const totals=rentalTotals4_(old,events);Ledger.assert(totals.advance===0&&totals.guarantee===0,'Liquida anticipos y garantías antes de finalizar.');if(d.status==='completed')Ledger.assert(r.rentTotal-totals.paid===0,'Liquida el saldo de renta antes de finalizar.');if(d.status==='cancelled')Ledger.assert(totals.paid===0,'Regulariza los cobros de renta antes de cancelar.');}const result=stamp4_(u,d,key,r);append_('Alquileres',result);return result;}
function rentalHistory4_(u,d,branches){const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');const r=latest4_('Alquileres').find(x=>x.id===d.id&&x.branch===branch);Ledger.assert(r,'Registro no encontrado.',404);return {rental:r,...rentalTotals4_(r,all_('Eventos')),versions:all_('Alquileres').filter(x=>x.id===r.id).map(x=>({at:x.at,author:x.author,status:x.status,reservation:x.reservation,contract:x.contract,rentTotal:x.rentTotal,guaranteeTarget:x.guaranteeTarget,customer:x.customer,customerId:x.customerId,vehicleLabel:x.vehicleLabel,start:x.start,end:x.end,notes:x.notes}))};}
function buildEntry4_(u,d,events,branches,id,now){const branch=Ledger.scope(u,d.branch,branches);Ledger.write(u);Ledger.assert(branch,'Selecciona sucursal.');let effectiveRows;const getEffective=()=>effectiveRows||(effectiveRows=Ledger.effective(events));const rental=d.reference&&latest4_('Alquileres').find(x=>x.id===d.reference);if(rental){Ledger.assert(rental.branch===branch,'Contrato fuera de tu sucursal.',403);Ledger.assert(!['completed','cancelled'].includes(rental.status)||['edit','reversal'].includes(d.kind),'Registro finalizado.');d={...d,vehicle:rental.vehicleLabel};}else {Ledger.assert(!String(d.reference||'').startsWith('R-'),'Registro de alquiler no encontrado.');if(d.reference&& !['classification','edit','reversal'].includes(d.kind))Ledger.assert(!latest4_('Alquileres').some(x=>x.branch===branch&&[x.reservation,x.contract].includes(String(d.reference).trim().toUpperCase())),'Usa Pagos / garantía del expediente para no duplicar el saldo.');}
 if(d.kind==='edit'){Ledger.admin(u);const old=getEffective().find(x=>x.id===d.target);Ledger.assert(old&&old.legs.length===1&&old.legs[0].branch===branch&&!['opening','transfer','reversal','adjustment','owner_payout'].includes(old.kind)&&!events.some(x=>x.reverses===old.id),'Movimiento no editable.');const l=old.legs[0];const linked=!!(l.guarantee||l.advance||l.rentalPaid||String(l.reference||'').startsWith('R-')); const reason=Ledger.text(d.reason,'Motivo',300),description=Ledger.text(d.description,'Detalle',500),category=Ledger.text(d.category,'Categoría',100);Ledger.assert(linked?category===l.category:Object.hasOwn(categories4_(),category)&&!['GARANTIA','RESERVA','TRASPASO','PAGO A PROPIETARIO'].includes(category),'Categoría inválida.');Ledger.date(d.date);const amount=Ledger.money(d.amount,linked);Ledger.assert(['in','out'].includes(d.direction)&&Ledger.ACCOUNTS.includes(d.account),'Cuenta o dirección inválida.');if(old.kind==='import'||linked)Ledger.assert(d.date===old.date&&d.account===l.account&&amount===(l.in||l.out)&&d.direction===(l.in?'in':'out'),'Este movimiento conserva fecha, cuenta e importe; corrige los valores mediante anulación y nuevo registro.');const leg={...l,account:d.account,in:d.direction==='in'?amount:0,out:d.direction==='out'?amount:0,category,flow:linked?l.flow:flow4_(category,d.direction),reference:l.reference,vehicle:l.vehicle,...payment4_(d,!!(l.in||l.out)&&old.kind!=='import')};return {id,kind:'edit',target:old.id,branch,date:d.date,description:reason,author:u.email,created:now,legs:[],replacement:{date:d.date,description,legs:[leg]}};}
 if(d.kind==='classification'){const old=getEffective().find(x=>x.id===d.target);Ledger.assert(old&&!old.legs.some(l=>l.guarantee||l.advance||l.rentalPaid||String(l.reference||'').startsWith('R-'))&&!rental&&!['GARANTIA','RESERVA','TRASPASO','PAGO A PROPIETARIO'].includes(d.category),'Usa operaciones específicas para anticipos, garantías y alquileres.');}
 if(d.kind==='reversal'){const old=getEffective().find(x=>x.id===d.target);if(old)for(const l of old.legs){const r=latest4_('Alquileres').find(x=>x.id===l.reference);Ledger.assert(!r||!['completed','cancelled'].includes(r.status),'No se puede anular un pago de un alquiler finalizado.');}}
 let e;if(['advance_in','advance_out','advance_rent','advance_guarantee','advance_charge','rental_refund'].includes(d.kind)){Ledger.assert(rental,'Selecciona una reserva o contrato.');Ledger.date(d.date);Ledger.assert(Ledger.ACCOUNTS.includes(d.account),'Cuenta inválida.');const n=Ledger.money(d.amount),l={branch,account:d.account,in:0,out:0,flow:'neutral',category:'RESERVA',reference:rental.id,vehicle:rental.vehicleLabel,guarantee:0,adjustment:0,advance:0,rentalPaid:0};if(d.kind==='advance_in'){l.in=n;l.advance=n;}else if(d.kind==='advance_out'){l.out=n;l.advance=-n;}else if(d.kind==='advance_rent'){l.advance=-n;l.rentalPaid=n;l.flow='income';l.adjustment=n;}else if(d.kind==='advance_guarantee'){l.advance=-n;l.guarantee=n;l.category='GARANTIA';}else if(d.kind==='advance_charge'){l.advance=-n;l.flow='income';l.adjustment=n;l.category='PENALIDAD RESERVA';}else{l.category='RENTA';l.out=n;l.flow='income';l.rentalPaid=-n;}e={id,kind:d.kind,date:d.date,description:Ledger.text(d.description,'Detalle',500),author:u.email,created:now,legs:[l]};}
 else if(d.kind==='movement'&&Object.hasOwn(categories4_(),d.category)&&!Object.hasOwn(Ledger.CATEGORIES,d.category)){Ledger.assert(d.category!=='RESERVA','Usa la operación de anticipo.');e=Ledger.build(u,{...d,category:'POR CLASIFICAR'},events,branches,id,now);e.legs[0].category=d.category;e.legs[0].flow=flow4_(d.category,d.direction);}
 else e=Ledger.build(u,d,events,branches,id,now);
 if(d.kind==='movement')Ledger.assert(d.category!=='RESERVA','Registra un anticipo desde Reservas.');
 if(rental&&d.kind==='movement'&&d.category==='RENTA'){Ledger.assert(d.direction==='in','Usa devolución de renta para un reembolso.');e.legs[0].rentalPaid=e.legs[0].in;}
 if(rental&&d.kind==='guarantee_apply'&&d.applyTo==='rent')e.legs[0].rentalPaid=-(e.legs[0].guarantee||0);
 if(d.kind==='reversal'){const old=getEffective().find(x=>x.id===d.target);e.legs.forEach((l,i)=>{l.advance=-(old.legs[i].advance||0);l.rentalPaid=-(old.legs[i].rentalPaid||0);});}
 if(!['reversal','classification'].includes(d.kind))for(const l of e.legs){Object.assign(l,payment4_(d,!!(l.in||l.out)&&!['opening','transfer'].includes(d.kind)));if(!['opening','transfer','adjustment','guarantee_opening'].includes(d.kind))Ledger.assert(l.concept,'Selecciona un concepto de pago.');}
 const refs=[...new Set(e.legs.filter(l=>l.advance||l.rentalPaid).map(l=>l.reference))];for(const ref of refs){const r=latest4_('Alquileres').find(x=>x.id===ref);if(!r)continue;const days=new Map();for(const item of [...getEffective(),e])for(const l of item.legs)if(l.branch===r.branch&&l.reference===r.id){const t=days.get(item.date)||[0,0];t[0]+=l.advance||0;t[1]+=l.rentalPaid||0;days.set(item.date,t);}let advance=0,paid=0;for(const day of [...days.keys()].sort()){const t=days.get(day);advance+=t[0];paid+=t[1];if(day>=e.date)Ledger.assert(advance>=0&&paid>=0,'La operación dejaría un anticipo o cobro de renta negativo.');}}
 Ledger.validateGuarantees(events,e);return e;
}
function flow4_(c,dir){if(Object.hasOwn(Ledger.CATEGORIES,c))return Ledger.flow(c,dir);const f=categories4_()[c];return f==='income'&&dir==='out'||['fixed','variable'].includes(f)&&dir==='in'?'pending':f;}
function payment4_(d,required){const method=Ledger.text(d.payment_method||'','Forma de pago',40,true),receipt=Ledger.text(d.receipt||'','Comprobante',100,true),concept=Ledger.text(d.concept||'','Concepto de pago',100,true);if(required)Ledger.assert(concept||d.category,'Selecciona un concepto.');if(d.account==='Bancos'&&required){Ledger.assert(['transfer','credit','debit','deposit','other'].includes(method),'Selecciona forma de pago bancaria.');}if(concept)Ledger.assert(concepts4_().includes(concept)||Object.hasOwn(categories4_(),concept)||['GARANTIA INICIAL','APLICACIÓN DE GARANTÍA','PAGO A PROPIETARIO','SALDO INICIAL','TRASPASO'].includes(concept),'Concepto no registrado.');return {payment_method:d.account==='Bancos'?method:'cash',receipt:d.account==='Bancos'?receipt:'',concept};}

/* V6: live daily subledger, private export and validated bulk CRM fleet import. */
function bootstrap6_(user,branches){return {user,branches:branches.filter(b=>user.role==='admin'||b.id===user.branch),categories:categories4_(),concepts:concepts4_()};}
function daily6_(u,d,branches){
 const branch=Ledger.scope(u,d.branch,branches),start=d.start,end=d.end;Ledger.date(start);Ledger.date(end);Ledger.assert(start<=end,'Rango inválido.');
 const n=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;Ledger.assert(n<=366,'Selecciona hasta 366 días para el libro diario.');
 const r=report7_(u,{branch,start,end},branches),ids=r.by_branch.map(b=>b.branch),map=new Map();
 const blank=(day,id)=>({date:day,branch:id,bankIn:0,bankOut:0,cashIn:0,cashOut:0,income:0,fixed:0,variable:0,pending:0,guarantee:0,advance:0,result:0,net:0,ownerShare:0,powerResult:0,bank1Net:0,bank2Net:0,legacyNet:0});
 for(let i=0;i<n;i++){const day=new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10);for(const id of ids)map.set(day+'|'+id,blank(day,id));}
 for(const l of r.rows){const t=map.get(l.date+'|'+l.branch),net=l.in-l.out,p=l.account==='Bancos'?'bank':'cash';t[p+'In']+=l.in;t[p+'Out']+=l.out;if(l.account==='Bancos')t[(l.bankAccount||'legacy')+'Net']+=net;if(l.flow==='income')t.income+=net+(l.adjustment||0);if(l.flow==='fixed'||l.flow==='variable')t[l.flow]+=-net+(l.adjustment||0);if(l.flow==='pending')t.pending++;t.guarantee+=l.guarantee||0;t.advance+=l.advance||0;t.ownerShare+=l.ownerShare||0;}
 const list=[...map.values()];for(const t of list){t.result=t.income-t.fixed-t.variable;t.powerResult=t.result-t.ownerShare;t.net=t.bankIn-t.bankOut+t.cashIn-t.cashOut;}
 const groups=r.by_branch.map(b=>({id:b.branch,name:b.name,days:list.filter(t=>t.branch===b.branch)}));
 if(!branch&&u.role==='admin'){const general=[];for(let i=0;i<n;i++){const day=list[i*ids.length].date,t=blank(day,'');for(const row of list.slice(i*ids.length,(i+1)*ids.length))for(const k of Object.keys(t))if(typeof t[k]==='number')t[k]+=row[k];general.push(t);}groups.unshift({id:'',name:'Consolidado general',days:general});}
 return {branch,start,end,groups,total:r.total,rows:r.rows};
}
function dailySheets6_(u,d,branches){Ledger.admin(u);const report=daily6_(u,{...d,branch:''},branches),ss=book_(),headers=['Fecha','Bancos entrada','Bancos salida','Efectivo entrada','Efectivo salida','Ingresos operativos','Gastos fijos','Gastos variables','Resultado operativo','Flujo neto','Garantía neta','Anticipo neto','Por clasificar','Participación dueño','Resultado Power','Cuenta 1 neto','Cuenta 2 neto','Bancos sin asignar neto'];
 const marker='POWER — LIBRO DIARIO V6 (generado)',sheetName=id=>'Diario_'+({'S01':'Ambato','S02':'Riobamba','S03':'Latacunga','S04':'Quito'}[id]||'General');
 for(const g of report.groups){const name=sheetName(g.id),s=ss.getSheetByName(name);if(s&&s.getLastRow())Ledger.assert(s.getRange(1,1).getValues()[0][0]===marker,'La hoja '+name+' ya existe y no fue creada por V6. Renómbrala antes de exportar.');}
 for(const g of report.groups){const name=sheetName(g.id),s=ss.getSheetByName(name)||ss.insertSheet(name),pad=a=>[...a,...Array(Math.max(0,18-a.length)).fill('')];const rows=[pad([marker,safe_(g.name)]),pad(['Desde',report.start,'Hasta',report.end,'Actualizado UTC',now_()]),headers,...g.days.map(t=>[t.date,...['bankIn','bankOut','cashIn','cashOut','income','fixed','variable','result','net','guarantee','advance'].map(k=>t[k]/100),t.pending,...['ownerShare','powerResult','bank1Net','bank2Net','legacyNet'].map(k=>t[k]/100)])];
 const sum=g.days.reduce((a,t)=>{for(const k of ['bankIn','bankOut','cashIn','cashOut','income','fixed','variable','result','net','guarantee','advance','pending','ownerShare','powerResult','bank1Net','bank2Net','legacyNet'])a[k]=(a[k]||0)+t[k];return a;},{});rows.push(['TOTAL',...['bankIn','bankOut','cashIn','cashOut','income','fixed','variable','result','net','guarantee','advance'].map(k=>sum[k]/100),sum.pending,...['ownerShare','powerResult','bank1Net','bank2Net','legacyNet'].map(k=>sum[k]/100)]);const detailHeader=rows.length+2;rows.push(pad([]),['Fecha','Sucursal','Cuenta','Detalle','Categoría','Entrada USD','Salida USD','Ajuste USD','Clasificación','Referencia','Vehículo','Comprobante','ID','Propietario','% Power','Parte dueño','Parte Power','Pago dueño']);
 for(const l of report.rows.filter(l=>!g.id||l.branch===g.id))rows.push([l.date,safe_(branches.find(b=>b.id===l.branch)?.name||l.branch),Ledger.accountLabel(l),safe_(l.description),safe_(l.category),l.in/100,l.out/100,(l.adjustment||0)/100,l.flow,safe_(l.reference),safe_(l.vehicle),safe_(l.receipt),safe_(l.id),safe_(l.owner),l.powerBps===undefined?'':l.powerBps/100,l.ownerShare/100,l.powerShare/100,(l.ownerPayout||0)/100]);
 ensureRows6_(s,rows.length);if(typeof s.clear==='function')s.clear();else s.clearContents();s.getRange(1,1,rows.length,18).setValues(rows);s.getRange(3,1,1,18).setBackground('#1b1b1b').setFontColor('#ffffff').setFontWeight('bold');s.getRange(detailHeader,1,1,18).setBackground('#1b1b1b').setFontColor('#ffffff').setFontWeight('bold');s.getRange(4,2,g.days.length+1,11).setNumberFormat('"$"#,##0.00;[Red]-"$"#,##0.00');if(rows.length>detailHeader)s.getRange(detailHeader+1,6,rows.length-detailHeader,3).setNumberFormat('"$"#,##0.00');s.setFrozenRows(3);}
 SpreadsheetApp.flush();return {url:ss.getUrl(),sheets:report.groups.length};
}
function fleetImport6_(u,d,key,branches){Ledger.admin(u);key_(key);const input=d.vehicles;Ledger.assert(Array.isArray(input)&&input.length>0&&input.length<=500,'Importa entre 1 y 500 vehículos.');const all=all_('Flota'),requestKey=u.id+':'+key,digest=hash_(JSON.stringify(d)),previous=all.filter(v=>v.requestKey===requestKey);if(previous.length){Ledger.assert(previous.every(v=>v.digest===digest),'La clave ya se utilizó con otros valores.',409);return {reused:true,changed:previous.length};}
 const plateKey=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,''),norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase(),rows=latest4_('Flota'),byPlate=new Map(),busy=new Set(latest4_('Alquileres').filter(r=>['reserved','active'].includes(r.status)).map(r=>r.vehicle));
 for(const v of rows){const k=plateKey(v.plate);Ledger.assert(!byPlate.has(k),'Hay placas duplicadas en la flota existente; corrígelas antes de importar.');byPlate.set(k,v);}
 const seen=new Set(),seenCrm=new Set(),updates=[];let unchanged=0,blocked=0;const statuses={available:'available',operativo:'available',disponible:'available',maintenance:'maintenance',mantenimiento:'maintenance',inactive:'inactive',inactivo:'inactive',reserved:'inactive',reservado:'inactive',reservada:'inactive',rented:'inactive',active:'inactive',arrendado:'inactive',alquilado:'inactive','en renta':'inactive','en alquiler':'inactive',ocupado:'inactive'};
 for(const item of input){Ledger.assert(item&&typeof item==='object'&&!Array.isArray(item),'Fila de vehículo inválida.');const plate=Ledger.text(item.plate||item.placa,'Placa',30).toUpperCase(),k=plateKey(plate);Ledger.assert(k&&!seen.has(k),'Placa repetida o inválida en archivo: '+plate);seen.add(k);const b=norm(item.branch||item.sucursal),branch=branches.find(x=>norm(x.id)===b||norm(x.name)===b)?.id;Ledger.assert(branch,'Sucursal desconocida para '+plate);const model=Ledger.text(item.model||item.modelo,'Modelo',100),source=norm(item.status||item.estado);let status=statuses[source];Ledger.assert(Object.hasOwn(statuses,source),'Estado desconocido para '+plate+'. Indica disponible, mantenimiento, inactivo o arrendado/reservado.');const old=byPlate.get(k),crmId=Ledger.text(String(item.crmId||item.id||old?.crmId||''),'ID CRM',100,true);if(crmId){Ledger.assert(!seenCrm.has(crmId)&&!rows.some(v=>v.crmId===crmId&&plateKey(v.plate)!==k),'ID CRM duplicado o placa modificada: '+crmId);seenCrm.add(crmId);}if(old&&busy.has(old.id)){Ledger.assert(old.branch===branch&&old.status==='available'&&(status==='available'||status==='inactive'&&!['inactive','inactivo'].includes(source)),'Vehículo '+plate+' con contrato/reserva vigente: conserva sucursal y estado operativo.');status='available';}if(status==='inactive'&&!['inactive','inactivo'].includes(source))blocked++;if(old&&old.branch===branch&&old.model===model&&old.status===status&&String(old.crmId||'')===crmId){unchanged++;continue;}updates.push(stamp4_(u,d,key,{...old,id:old?.id||uuid_(),branch,plate:old?.plate||plate,model,status,archived:old?.archived||false,crmId,crmSourceStatus:source}));}
 appendMany_('Flota',updates);return {changed:updates.length,unchanged,blocked};
}

/* V7: explicit bank buckets, optional document reference and vehicle ownership.
   Only event snapshots affect the owner subledger; fleet edits are prospective. */
function plate7_(s){return String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
function fleetDetails7_(d,old={}){
 old=old||{};const fields={brand:80,year:4,color:80,bodyType:80,vin:40,engine:50,fuel:40,transmission:40,registration:100,condition:500,owner:150,ownerId:80,ownerPhone:60,insurance:100};
 const out={};for(const [k,max] of Object.entries(fields))out[k]=Ledger.text(String(d[k]??old[k]??''),k,max,true);
 if(out.year)Ledger.assert(/^\d{4}$/.test(out.year)&&Number(out.year)>=1900&&Number(out.year)<=2100,'Año del vehículo inválido.');
 if(d.odometer!==undefined||old.odometer!==undefined){const val=d.odometer??old.odometer;out.odometer=val===''?'':opsInt5_(val,'Kilometraje',0,10000000);}
 if(d.powerPercent!==undefined||old.powerBps!==undefined){const val=d.powerPercent===undefined?String(old.powerBps/100):String(d.powerPercent);Ledger.assert(/^\d{1,3}(\.\d{1,2})?$/.test(val)&&Number(val)<=100,'Porcentaje Power: entre 0 y 100, hasta dos decimales.');out.powerBps=Math.round(Number(val)*100);Ledger.assert(out.powerBps===10000||out.owner,'Indica el dueño para repartir utilidades.');}
 return out;
}
function bank7_(d,account,field='bankAccount'){
 if(account!=='Bancos')return '';
 const val=d[field];if(val===undefined)return ''; // V6 clients / historical rows remain unassigned
 Ledger.assert(['bank1','bank2'].includes(val)||d.kind==='transfer'&&val==='legacy','Selecciona Cuenta 1 (Caja Chica) o Cuenta 2 (Cuenta Empresarial).');return val;
}
function vehicle7_(branch,id,label){
 const rows=latest4_('Flota');
 if(id){const v=rows.find(x=>x.id===id&&x.branch===branch);Ledger.assert(v,'Vehículo fuera de sucursal o inexistente.',403);return v;}
 if(label){const found=rows.filter(v=>v.branch===branch&&[v.id,v.plate,v.plate+' · '+v.model].includes(label));if(found.length===1)return found[0];}
 return null;
}
function ownerSnapshot7_(l,v){
 if(!v)return;
 l.vehicleId=v.id;l.vehicle=v.plate+' · '+v.model;
 if(v.powerBps!==undefined){l.powerBps=v.powerBps;l.owner=v.owner||'';l.ownerKey=v.ownerId?'ID:'+v.ownerId.trim().toUpperCase():'NAME:'+String(v.owner||'').trim().toUpperCase();}
}
function ownerPayout7_(u,d,events,branches,id,now){
 Ledger.admin(u);const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');Ledger.date(d.date);
 const report=Ledger.report(events,u,{branch,end:d.date},branches);const item=report.owners.find(x=>x.key===d.ownerKey&&x.vehicleId===d.vehicleId&&x.branch===branch);
 Ledger.assert(item&&item.balance>0,'No existe saldo a favor de ese propietario y vehículo.');
 if(d.unified===true&&d.account==='Bancos')Ledger.assert(d.bankAccount,'Selecciona la cuenta bancaria.');
 const amount=Ledger.money(d.amount);Ledger.assert(amount<=item.balance,'El pago supera la cuenta por pagar disponible.');
 const e=Ledger.build(u,{...d,kind:'movement',direction:'out',category:'CAJA CHICA',vehicle:item.vehicle,reference:''},events,branches,id,now);
 e.kind='owner_payout';const l=e.legs[0];Object.assign(l,{category:'PAGO A PROPIETARIO',concept:'PAGO A PROPIETARIO',vehicleId:item.vehicleId,owner:item.owner,ownerKey:item.key,ownerPayout:amount,powerBps:10000,bankAccount:bank7_(d,l.account),...payment4_({...d,category:'PAGO A PROPIETARIO',concept:'PAGO A PROPIETARIO'},true)});
 return e;
}
function buildEntry7_(u,data,events,branches,id,now){
 const branch=Ledger.scope(u,data.branch,branches);Ledger.write(u);Ledger.assert(branch,'Selecciona sucursal.');
 let d={...data};
 if(d.kind==='transfer'&&(d.bankAccount==='legacy'||d.target_bankAccount==='legacy'))Ledger.admin(u);
 if(d.kind==='owner_payout')return ownerPayout7_(u,d,events,branches,id,now);
 // A document is optional. If a registered contract is selected, retain its permanent ID.
 if(d.rentalId){Ledger.assert(!d.reference||d.reference===d.rentalId,'Selecciona expediente o referencia libre, no ambos.');d.reference=d.rentalId;}
 const rentals=latest4_('Alquileres');let rental=d.reference&&rentals.find(r=>r.id===d.reference);if(!rental&&d.unified===true&&d.reference&&!['edit','classification','reversal'].includes(d.kind)){const ref=String(d.reference).trim().toUpperCase();rental=rentals.find(r=>r.branch===branch&&[r.reservation,r.contract].includes(ref));if(rental)d.reference=rental.id;}
 if(rental)Ledger.assert(rental.branch===branch,'Contrato fuera de tu sucursal.',403);
 if(d.kind==='movement'&&d.category==='GARANTIA'){d.kind=d.direction==='in'?'guarantee_in':'guarantee_out';Ledger.assert(['in','out'].includes(d.direction),'Dirección inválida.');}
 if(d.kind==='movement'&&d.category==='RESERVA'){d.kind=d.direction==='in'?'advance_in':'advance_out';}
 Ledger.assert(!(d.kind==='movement'&&d.category==='PAGO A PROPIETARIO'),'Usa la liquidación a propietario.');
 if(d.unified===true&&['guarantee_in','guarantee_opening'].includes(d.kind)&&!rental)Ledger.assert(d.customer&&String(d.customer).trim(),'Indica el cliente de la garantía sin contrato.');
 if(['guarantee_in','guarantee_opening'].includes(d.kind)&&!d.reference){Ledger.assert(d.customer&&String(d.customer).trim(),'Indica el cliente de la garantía sin contrato.');d.reference='G-'+id;}
 if(['guarantee_out','guarantee_apply'].includes(d.kind))Ledger.assert(d.reference,'Selecciona la garantía existente.');
 const old=['edit','classification','reversal'].includes(d.kind)?Ledger.effective(events).find(x=>x.id===d.target):null;
 if(d.kind==='classification'){Ledger.assert(old&&Object.hasOwn(categories4_(),d.category),'Categoría no registrada.');if(d.unified===true)d.flow=flow4_(d.category,old.legs[0].in?'in':'out');}
 let v=rental?vehicle7_(branch,rental.vehicle,''):d.vehicleId?vehicle7_(branch,d.vehicleId,''):(!old?vehicle7_(branch,'',d.vehicle):null);
 if(v){Ledger.assert(!rental||!d.vehicleId||d.vehicleId===rental.vehicle,'Vehículo distinto al expediente.');d.vehicle=v.plate+' · '+v.model;}
 // Keep legacy concepts on old requests; V7 supplies a single authoritative category.
 if(d.unified===true){const category=d.category||({advance_in:'RESERVA',advance_out:'RESERVA',advance_rent:'RENTA',advance_guarantee:'GARANTIA',advance_charge:'PENALIDAD RESERVA',rental_refund:'RENTA',guarantee_in:'GARANTIA',guarantee_out:'GARANTIA',guarantee_apply:'APLICACIÓN DE GARANTÍA',guarantee_opening:'GARANTIA INICIAL',transfer:'TRASPASO',opening:'SALDO INICIAL'}[d.kind]);d.concept=category||'OTROS';}
 // Permit transfer between the two bank buckets (Ledger checks distinct accounts).
 const e=buildEntry4_(u,d,events,branches,id,now);
 if(e.kind==='reversal'){e.legs.forEach((l,i)=>{l.ownerPayout=-(old.legs[i].ownerPayout||0);});return e;}
 if(e.kind==='classification')return e;
 if(e.kind==='edit'){
   const l=e.replacement.legs[0],prior=old.legs[0];if(d.bankAccount!==undefined){l.bankAccount=bank7_(d,l.account);}else if(l.account!==prior.account)l.bankAccount='';
   if(d.unified===true)l.concept=l.category;
   if(d.editVehicle!==undefined&&d.editVehicle!=='keep'){
     Ledger.admin(u);Ledger.assert(!prior.guarantee&&!prior.advance&&!prior.rentalPaid&&!String(prior.reference||'').startsWith('R-'),'Corrige el vínculo desde el expediente o anula y registra de nuevo.');
     for(const k of ['vehicleId','owner','ownerKey','powerBps'])delete l[k];l.vehicle='';
     if(d.editVehicle!=='none'){const selected=vehicle7_(branch,d.editVehicle,'');Ledger.assert(selected.powerBps!==undefined,'Configura primero el reparto del vehículo.');ownerSnapshot7_(l,selected);}
   }
   if(d.editReference!==undefined){Ledger.assert(!prior.guarantee&&!prior.advance&&!prior.rentalPaid&&!String(prior.reference||'').startsWith('R-'),'Referencia del expediente no editable desde movimientos.');const ref=Ledger.text(d.editReference,'Contrato / referencia',100,true);Ledger.assert(!ref.startsWith('R-')&&!rentals.some(r=>r.branch===branch&&ref&&[r.contract,r.reservation].includes(ref.toUpperCase())),'Para vincular un contrato registrado, usa su expediente.');l.reference=ref;}
   return e;
 }
 let refundSnapshot=null;
 if(d.unified===true&&d.kind==='rental_refund'&&rental){const snapshots=new Map();for(const item of Ledger.effective(events))for(const l of item.legs)if(l.branch===branch&&l.reference===rental.id&&l.rentalPaid>0){const k=JSON.stringify([l.ownerKey||'',l.powerBps??null,l.vehicleId||'']);snapshots.set(k,l);}Ledger.assert(snapshots.size<=1,'Hay cobros con diferentes repartos. Anula el cobro correspondiente o regulariza la liquidación antes de devolver.');refundSnapshot=[...snapshots.values()][0]||null;}
 const customer=Ledger.text(String(d.customer||''),'Cliente',150,true);
 if(d.unified===true&&['guarantee_in','guarantee_opening'].includes(e.kind)&&!rental){const prior=Ledger.effective(events).flatMap(x=>x.legs).find(l=>l.branch===branch&&l.reference===d.reference&&l.guarantee>0);if(prior){Ledger.assert(!prior.customer||prior.customer.toUpperCase()===customer.toUpperCase(),'La referencia ya pertenece a otro cliente.');Ledger.assert(!prior.vehicleId||!v||prior.vehicleId===v.id,'La referencia pertenece a otro vehículo.');}}
 // In standalone guarantee refunds/applications use the original vehicle and owner allocation.
 let groupLeg=null;if(['guarantee_out','guarantee_apply'].includes(e.kind)){for(const item of Ledger.effective(events)){const leg=item.legs.find(l=>l.branch===branch&&l.reference===d.reference&&l.guarantee>0);if(leg){groupLeg=leg;break;}}}
 for(let i=0;i<e.legs.length;i++){
   const l=e.legs[i];const bankField=i>0?'target_bankAccount':'bankAccount';if(d.unified===true&&l.account==='Bancos'&&(l.in||l.out))Ledger.assert(d[bankField],'Selecciona la cuenta bancaria.');l.bankAccount=bank7_(d,l.account,bankField);
   if(d.unified===true)l.concept=l.category;
   if(e.kind!=='transfer'&&e.kind!=='opening'){
     if(groupLeg){if(!v&&groupLeg.vehicleId)v=vehicle7_(branch,groupLeg.vehicleId,'');ownerSnapshot7_(l,v);for(const k of ['vehicle','vehicleId','powerBps','owner','ownerKey','customer'])if(groupLeg[k]!==undefined)l[k]=groupLeg[k];}
     else ownerSnapshot7_(l,v);
     if(refundSnapshot){for(const k of ['vehicle','vehicleId','ownerKey','owner','powerBps']){if(refundSnapshot[k]!==undefined)l[k]=refundSnapshot[k];else if(k!=='vehicle'&&k!=='vehicleId')delete l[k];}if(refundSnapshot.powerBps===undefined){l.powerBps=10000;l.owner='';l.ownerKey='';}}
     if(customer&&!l.customer)l.customer=customer;
     if(d.unified===true&&l.vehicleId&&l.powerBps===undefined&&(Ledger.operating(l)!==0||l.flow==='pending'))Ledger.assert(false,'Configura el dueño y porcentaje de utilidad del vehículo en Flota antes de registrar ingresos o gastos vinculados.');
   }
 }
 return e;
}
