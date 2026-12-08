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
function book_(){const id=prop_().getProperty('SHEETS_ID');Ledger.assert(id,'Ejecuta setup() antes de continuar.',503);return SpreadsheetApp.openById(id);}
function tab_(name){Ledger.assert(Object.hasOwn(SCHEMA,name),'Tabla inválida.');const s=book_().getSheetByName(name);Ledger.assert(s,'Falta la pestaña '+name+'. Ejecuta setup().',503);return s;}
function all_(name){const s=tab_(name),n=s.getLastRow();Ledger.assert(n<40000,'Archiva el libro antes de seguir; se alcanzó la capacidad operativa.',503);if(n<2)return [];return s.getRange(2,SCHEMA[name].length,n-1,1).getValues().map(row=>{try{return JSON.parse(row[0]);}catch(e){throw new Error('Registro JSON incompleto en '+name);}});}
function safe_(v){return typeof v==='string'&&/^[\s]*[=+\-@]/.test(v)?"'"+v:v??'';}
function cells_(name,r){
  const keys={Gestion:['id','branch','type','date','status'],Flota:['id','plate','branch','status'],Alquileres:['id','branch','status','customer','reservation','contract'],Catalogos:['id','type','name'],Sucursales:['id','name'],Usuarios:['id','email','name','role','branch','active'],Cierres:['id','branch','month','closed'],Auditoria:['id','at','user','action','detail'],Importaciones:['id','at','branch','file']};
  if(name==='Eventos'){const sums={Bancos:[0,0],Efectivo:[0,0]};for(const l of r.legs){sums[l.account][0]+=l.in;sums[l.account][1]+=l.out;}return [r.id,r.date,[...new Set(r.legs.map(l=>l.branch))].join(','),r.kind,safe_(r.description),...sums.Bancos.map(n=>n/100),...sums.Efectivo.map(n=>n/100),JSON.stringify(r)];}
  return [...keys[name].map(k=>safe_(r[k])),JSON.stringify(r)];
}
function appendMany_(name,items){if(!items.length)return;const s=tab_(name);Ledger.assert(s.getLastRow()+items.length<40000,'Capacidad del libro agotada.',503);s.getRange(s.getLastRow()+1,1,items.length,SCHEMA[name].length).setValues(items.map(r=>cells_(name,r)));SpreadsheetApp.flush();}
function append_(name,r){appendMany_(name,[r]);}
function replace_(name,index,r){tab_(name).getRange(index+2,1,1,SCHEMA[name].length).setValues([cells_(name,r)]);SpreadsheetApp.flush();}
function audit_(u,action,detail){append_('Auditoria',{id:uuid_(),at:now_(),user:u.email,action,detail:String(detail||'')});}
function publicUser_(u){return {id:u.id,email:u.email,name:u.name,role:u.role,branch:u.branch,active:u.active,mustChangePassword:!!u.mustChangePassword,passwordReady:!!u.password};}
function rate_(key,limit,seconds){const p=prop_(),k='rate:'+hash_(key),t=Date.now();let r=JSON.parse(p.getProperty(k)||'null');if(!r||r.expires<t)r={count:0,expires:t+seconds*1000};Ledger.assert(r.count<limit,'Demasiadas solicitudes. Espera un momento.',429);r.count++;p.setProperty(k,JSON.stringify(r));}
function clean_(){const p=prop_(),values=p.getProperties(),t=Date.now();for(const k of Object.keys(values))if(k.startsWith('session:')||k.startsWith('rate:')){try{if(JSON.parse(values[k]).expires<t)p.deleteProperty(k);}catch(_){p.deleteProperty(k);}}}
function key_(key){Ledger.assert(typeof key==='string'&&/^[A-Za-z0-9_-]{16,100}$/.test(key),'Falta una clave de operación válida.');return key;}
function closed_(branch,date){return all_('Cierres').some(c=>c.branch===branch&&c.month===date.slice(0,7)&&c.closed);}
function post_(u,d,key){
  const branch=Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.write(u);key_(key);const events=all_('Eventos'),requestKey=u.id+':'+key,digest=hash_(JSON.stringify(d));
  const old=events.find(e=>e.requestKey===requestKey);if(old){Ledger.assert(old.digest===digest,'La clave ya se utilizó con otros valores.',409);Ledger.assert(old.legs.every(l=>u.role==='admin'||l.branch===u.branch)&&(!old.branch||u.role==='admin'||old.branch===u.branch),'Operación fuera de tu sucursal.',403);return {id:old.id,reused:true};}
  const e=buildEntry4_(u,d,events,all_('Sucursales'),uuid_(),now_());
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
function route_(q){
  Ledger.assert(q&&typeof q==='object'&&!Array.isArray(q),'Solicitud inválida.');const path=q.path,method=q.method||'GET',d=q.data||{};Ledger.assert(['GET','POST'].includes(method),'Método inválido.');
  if(path==='config'&&method==='GET')return {name:'Power Rent a Car',version:'5.0',accounts:Ledger.ACCOUNTS,auth:'sheets-password'};
  if(path==='auth/params'&&method==='POST')return passwordParams_(d);
  if(path==='login'&&method==='POST')return login_(d);
  const u=auth_(q.token),branches=all_('Sucursales');
  if(path==='logout'&&method==='POST'){prop_().deleteProperty('session:'+hash_(q.token));return {ok:true};}
  if(path==='bootstrap'&&method==='GET')return {user:publicUser_(u),branches:branches.filter(b=>u.role==='admin'||b.id===u.branch),categories:categories4_()};
  if(path==='auth/password'&&method==='POST')return changePassword_(u,d);
  Ledger.assert(!u.mustChangePassword,'Debes cambiar la contraseña inicial antes de continuar.',403);
  if(path==='report'&&method==='GET'){const report=Ledger.report(all_('Eventos'),u,d,branches),rentals=new Map(latest4_('Alquileres').map(r=>[r.id,r]));for(const l of [...report.rows,...report.outstanding]){const r=rentals.get(l.reference);if(r&&r.branch===l.branch){l.document=[r.reservation,r.contract].filter(Boolean).join(' / ')||'Sin número';l.customer=r.customer;}}return report;}
  if(path==='management')return method==='GET'?opsRead5_(u,d,branches):opsSave5_(u,d,q.key,branches);
  if(path==='attachments')return opsFiles5_(u,d,method,q.key,branches);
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
  try{Ledger.assert(e&&e.postData&&e.postData.contents.length<=3000000,'Solicitud demasiado grande.');Ledger.assert(lock.tryLock(20000),'Sistema ocupado. Reintenta la misma operación.',503);clean_();result={ok:true,data:route_(JSON.parse(e.postData.contents))};}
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
function latest4_(name){return [...new Map(all_(name).map(x=>[x.id,x])).values()];}
function replay4_(name,u,d,key){key_(key);const old=all_(name).find(x=>x.requestKey===u.id+':'+key);if(old)Ledger.assert(old.digest===hash_(JSON.stringify(d)),'La clave ya se utilizó con otros valores.',409);return old;}
function stamp4_(u,d,key,r){return {...r,requestKey:u.id+':'+key,digest:hash_(JSON.stringify(d)),author:u.email,at:now_()};}
function catalog4_(u,d,method,key){if(method==='GET')return {categories:categories4_(),concepts:concepts4_()};Ledger.admin(u);const old=replay4_('Catalogos',u,d,key);if(old)return old;const type=d.type,name=Ledger.text(d.name,'Nombre',100).toUpperCase();Ledger.assert(['category','concept'].includes(type),'Tipo inválido.');if(type==='category'){Ledger.assert(['income','fixed','variable','neutral','pending'].includes(d.flow),'Clasificación inválida.');Ledger.assert(!Object.hasOwn(categories4_(),name),'Categoría existente.');}else Ledger.assert(!concepts4_().includes(name),'Concepto existente.');const r=stamp4_(u,d,key,{id:uuid_(),type,name,flow:type==='category'?d.flow:''});append_('Catalogos',r);return r;}
function fleet4_(u,d,method,key,branches){const branch=Ledger.scope(u,d.branch,branches),rows=latest4_('Flota');if(method==='GET')return rows.filter(x=>!branch||x.branch===branch);Ledger.admin(u);Ledger.assert(branch,'Selecciona sucursal.');const replay=replay4_('Flota',u,d,key);if(replay)return replay;const old=d.id?rows.find(x=>x.id===d.id):null;Ledger.assert(!d.id||old,'Vehículo no encontrado.');const plate=Ledger.text(d.plate,'Placa',30).toUpperCase(),model=Ledger.text(d.model,'Modelo',100);Ledger.assert(['available','maintenance','inactive'].includes(d.status),'Estado inválido.');Ledger.assert(!rows.some(x=>x.id!==d.id&&x.plate===plate),'Placa duplicada.');if(old&&(old.branch!==branch||d.status!=='available'))Ledger.assert(!latest4_('Alquileres').some(x=>x.vehicle===old.id&&['reserved','active'].includes(x.status)),'El vehículo tiene una reserva o contrato vigente.');const r=stamp4_(u,d,key,{id:old?.id||uuid_(),branch,plate,model,status:d.status});append_('Flota',r);return r;}
function available4_(u,d,branches){const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');Ledger.date(d.start);Ledger.date(d.end);Ledger.assert(d.start<=d.end,'Fechas inválidas.');const rentals=latest4_('Alquileres');return latest4_('Flota').filter(v=>v.branch===branch&&v.status==='available'&&!rentals.some(r=>r.id!==d.exclude&&r.vehicle===v.id&&(r.status==='reserved'||r.status==='active')&&r.start<=d.end&&(r.end>=d.start||r.status==='active'&&r.end<Utilities.formatDate(new Date(),'America/Guayaquil','yyyy-MM-dd').slice(0,10)))).map(v=>({id:v.id,plate:v.plate,model:v.model}));}
function rentalTotals4_(r,events){const rows=Ledger.effective(events).flatMap(e=>e.legs.filter(l=>l.branch===r.branch&&l.reference===r.id).map(l=>({...l,date:e.date,id:e.id,kind:e.kind,description:e.description,author:e.author})));const sum=k=>rows.reduce((n,l)=>n+(l[k]||0),0);const advance=sum('advance'),guarantee=sum('guarantee'),paid=sum('rentalPaid');return {advance,guarantee,paid,rentDue:r.rentTotal-paid,guaranteeDue:['returned','completed','cancelled'].includes(r.status)?0:Math.max(0,r.guaranteeTarget-guarantee),rows};}
function operations4_(u,d,method,key,branches){const branch=Ledger.scope(u,d.branch,branches),rows=latest4_('Alquileres'),events=all_('Eventos');if(method==='GET')return rows.filter(r=>!branch||r.branch===branch).map(r=>({...r,...Object.fromEntries(Object.entries(rentalTotals4_(r,events)).filter(([k])=>k!=='rows'))}));Ledger.write(u);Ledger.assert(branch,'Selecciona sucursal.');const replay=replay4_('Alquileres',u,d,key);if(replay){Ledger.assert(replay.branch===branch,'Sucursal inválida.',403);return replay;}const old=d.id?rows.find(r=>r.id===d.id&&r.branch===branch):null;Ledger.assert(!d.id||old,'Reserva o contrato no encontrado.',404);if(old)Ledger.assert(String(old.version)===String(d.version),'El registro cambió; actualiza la pantalla.',409);Ledger.assert(['reserved','active','returned','completed','cancelled'].includes(d.status),'Estado inválido.');Ledger.assert(old||['reserved','active'].includes(d.status),'Crea primero una reserva o contrato.');if(old){Ledger.assert(['reserved','active','returned'].includes(old.status)||d.status===old.status,'No se puede reabrir un registro finalizado.');Ledger.assert(!(old.status==='active'&&d.status==='reserved'),'No se puede volver a reserva.');Ledger.assert(!(old.status==='active'&&d.status==='cancelled'),'Finaliza el contrato activo.');Ledger.assert(old.status!=='returned'||['returned','completed'].includes(d.status),'El vehículo ya fue devuelto.');Ledger.assert(old.status!=='reserved'||['reserved','active','cancelled'].includes(d.status),'Convierte la reserva a contrato primero.');}
 Ledger.date(d.start);Ledger.date(d.end);Ledger.assert(d.start<=d.end,'Fechas inválidas.');const reservation=Ledger.text(d.reservation||'','Número de reserva',80,true).toUpperCase(),contract=Ledger.text(d.contract||'','Número de contrato',80,true).toUpperCase();Ledger.assert(!rows.some(x=>x.id!==d.id&&((reservation&&x.reservation===reservation)||(contract&&x.contract===contract))),'Número de reserva o contrato duplicado.');const vehicle=latest4_('Flota').find(v=>v.id===d.vehicle&&v.branch===branch);Ledger.assert(vehicle,'Vehículo inválido.');if(old&&old.status!=='reserved')Ledger.assert(old.vehicle===vehicle.id,'No se cambia el vehículo de un contrato iniciado.');if(['reserved','active'].includes(d.status))Ledger.assert(available4_(u,{branch,start:d.start,end:d.end,exclude:old?.id},branches).some(v=>v.id===vehicle.id),'Vehículo no disponible para estas fechas.',409);
 const r={id:old?.id||'R-'+uuid_(),version:(old?.version||0)+1,branch,status:d.status,customer:Ledger.text(d.customer,'Cliente',150),customerId:Ledger.text(d.customerId,'Identificación del cliente',60),phone:Ledger.text(d.phone||'','Teléfono',60,true),reservation,contract,vehicle:vehicle.id,vehicleLabel:vehicle.plate+' · '+vehicle.model,start:d.start,end:d.end,rentTotal:Ledger.money(d.rentTotal,true),guaranteeTarget:Ledger.money(d.guaranteeTarget,true),notes:Ledger.text(d.notes||'','Observaciones',500,true)};
 if(old&&['completed','cancelled'].includes(old.status))Ledger.assert(r.rentTotal===old.rentTotal&&r.guaranteeTarget===old.guaranteeTarget&&r.start===old.start&&r.end===old.end,'El expediente finalizado solo admite correcciones documentales.');if(old&&['completed','cancelled'].includes(d.status)){const totals=rentalTotals4_(old,events);Ledger.assert(totals.advance===0&&totals.guarantee===0,'Liquida anticipos y garantías antes de finalizar.');if(d.status==='completed')Ledger.assert(r.rentTotal-totals.paid===0,'Liquida el saldo de renta antes de finalizar.');if(d.status==='cancelled')Ledger.assert(totals.paid===0,'Regulariza los cobros de renta antes de cancelar.');}const result=stamp4_(u,d,key,r);append_('Alquileres',result);return result;}
function rentalHistory4_(u,d,branches){const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');const r=latest4_('Alquileres').find(x=>x.id===d.id&&x.branch===branch);Ledger.assert(r,'Registro no encontrado.',404);return {rental:r,...rentalTotals4_(r,all_('Eventos')),versions:all_('Alquileres').filter(x=>x.id===r.id).map(x=>({at:x.at,author:x.author,status:x.status,reservation:x.reservation,contract:x.contract,rentTotal:x.rentTotal,guaranteeTarget:x.guaranteeTarget,customer:x.customer,customerId:x.customerId,vehicleLabel:x.vehicleLabel,start:x.start,end:x.end,notes:x.notes}))};}
function buildEntry4_(u,d,events,branches,id,now){const branch=Ledger.scope(u,d.branch,branches);Ledger.write(u);Ledger.assert(branch,'Selecciona sucursal.');const effective=Ledger.effective(events);const rental=d.reference&&latest4_('Alquileres').find(x=>x.id===d.reference);if(rental){Ledger.assert(rental.branch===branch,'Contrato fuera de tu sucursal.',403);Ledger.assert(!['completed','cancelled'].includes(rental.status)||['edit','reversal'].includes(d.kind),'Registro finalizado.');d={...d,vehicle:rental.vehicleLabel};}else {Ledger.assert(!String(d.reference||'').startsWith('R-'),'Registro de alquiler no encontrado.');if(d.reference&& !['classification','edit','reversal'].includes(d.kind))Ledger.assert(!latest4_('Alquileres').some(x=>x.branch===branch&&[x.reservation,x.contract].includes(String(d.reference).trim().toUpperCase())),'Usa Pagos / garantía del expediente para no duplicar el saldo.');}
 if(d.kind==='edit'){Ledger.admin(u);const old=effective.find(x=>x.id===d.target);Ledger.assert(old&&old.legs.length===1&&old.legs[0].branch===branch&&!['opening','transfer','reversal','adjustment'].includes(old.kind)&&!events.some(x=>x.reverses===old.id),'Movimiento no editable.');const l=old.legs[0];const linked=!!(l.guarantee||l.advance||l.rentalPaid||String(l.reference||'').startsWith('R-')); const reason=Ledger.text(d.reason,'Motivo',300),description=Ledger.text(d.description,'Detalle',500),category=Ledger.text(d.category,'Categoría',100);Ledger.assert(linked?category===l.category:Object.hasOwn(categories4_(),category)&&!['GARANTIA','RESERVA','TRASPASO'].includes(category),'Categoría inválida.');Ledger.date(d.date);const amount=Ledger.money(d.amount,linked);Ledger.assert(['in','out'].includes(d.direction)&&Ledger.ACCOUNTS.includes(d.account),'Cuenta o dirección inválida.');if(old.kind==='import'||linked)Ledger.assert(d.date===old.date&&d.account===l.account&&amount===(l.in||l.out)&&d.direction===(l.in?'in':'out'),'Este movimiento conserva fecha, cuenta e importe; corrige los valores mediante anulación y nuevo registro.');const leg={...l,account:d.account,in:d.direction==='in'?amount:0,out:d.direction==='out'?amount:0,category,flow:linked?l.flow:flow4_(category,d.direction),reference:l.reference,vehicle:l.vehicle,...payment4_(d,!!l.receipt&&!!(l.in||l.out))};return {id,kind:'edit',target:old.id,branch,date:d.date,description:reason,author:u.email,created:now,legs:[],replacement:{date:d.date,description,legs:[leg]}};}
 if(d.kind==='classification'){const old=effective.find(x=>x.id===d.target);Ledger.assert(old&&!old.legs.some(l=>l.guarantee||l.advance||l.rentalPaid||String(l.reference||'').startsWith('R-'))&&!rental&&!['GARANTIA','RESERVA','TRASPASO'].includes(d.category),'Usa operaciones específicas para anticipos, garantías y alquileres.');}
 if(d.kind==='reversal'){const old=effective.find(x=>x.id===d.target);if(old)for(const l of old.legs){const r=latest4_('Alquileres').find(x=>x.id===l.reference);Ledger.assert(!r||!['completed','cancelled'].includes(r.status),'No se puede anular un pago de un alquiler finalizado.');}}
 let e;if(['advance_in','advance_out','advance_rent','advance_guarantee','advance_charge','rental_refund'].includes(d.kind)){Ledger.assert(rental,'Selecciona una reserva o contrato.');Ledger.date(d.date);Ledger.assert(Ledger.ACCOUNTS.includes(d.account),'Cuenta inválida.');const n=Ledger.money(d.amount),l={branch,account:d.account,in:0,out:0,flow:'neutral',category:'RESERVA',reference:rental.id,vehicle:rental.vehicleLabel,guarantee:0,adjustment:0,advance:0,rentalPaid:0};if(d.kind==='advance_in'){l.in=n;l.advance=n;}else if(d.kind==='advance_out'){l.out=n;l.advance=-n;}else if(d.kind==='advance_rent'){l.advance=-n;l.rentalPaid=n;l.flow='income';l.adjustment=n;}else if(d.kind==='advance_guarantee'){l.advance=-n;l.guarantee=n;l.category='GARANTIA';}else if(d.kind==='advance_charge'){l.advance=-n;l.flow='income';l.adjustment=n;l.category='PENALIDAD RESERVA';}else{l.category='RENTA';l.out=n;l.flow='income';l.rentalPaid=-n;}e={id,kind:d.kind,date:d.date,description:Ledger.text(d.description,'Detalle',500),author:u.email,created:now,legs:[l]};}
 else if(d.kind==='movement'&&Object.hasOwn(categories4_(),d.category)&&!Object.hasOwn(Ledger.CATEGORIES,d.category)){Ledger.assert(d.category!=='RESERVA','Usa la operación de anticipo.');e=Ledger.build(u,{...d,category:'POR CLASIFICAR'},events,branches,id,now);e.legs[0].category=d.category;e.legs[0].flow=flow4_(d.category,d.direction);}
 else e=Ledger.build(u,d,events,branches,id,now);
 if(d.kind==='movement')Ledger.assert(d.category!=='RESERVA','Registra un anticipo desde Reservas.');
 if(rental&&d.kind==='movement'&&d.category==='RENTA'){Ledger.assert(d.direction==='in','Usa devolución de renta para un reembolso.');e.legs[0].rentalPaid=e.legs[0].in;}
 if(rental&&d.kind==='guarantee_apply'&&d.applyTo==='rent')e.legs[0].rentalPaid=-(e.legs[0].guarantee||0);
 if(d.kind==='reversal'){const old=effective.find(x=>x.id===d.target);e.legs.forEach((l,i)=>{l.advance=-(old.legs[i].advance||0);l.rentalPaid=-(old.legs[i].rentalPaid||0);});}
 if(!['reversal','classification'].includes(d.kind))for(const l of e.legs){Object.assign(l,payment4_(d,!!(l.in||l.out)&&!['opening','transfer'].includes(d.kind)));if(!['opening','transfer','adjustment','guarantee_opening'].includes(d.kind))Ledger.assert(l.concept,'Selecciona un concepto de pago.');}
 const refs=[...new Set(e.legs.filter(l=>l.advance||l.rentalPaid).map(l=>l.reference))];for(const ref of refs){const r=latest4_('Alquileres').find(x=>x.id===ref);if(!r)continue;const all=[...effective,e];for(const day of [...new Set(all.map(x=>x.date))].filter(x=>x>=e.date)){const t=rentalTotals4_(r,all.filter(x=>x.date<=day));Ledger.assert(t.advance>=0&&t.paid>=0,'La operación dejaría un anticipo o cobro de renta negativo.');}}
 Ledger.validateGuarantees(events,e);return e;
}
function flow4_(c,dir){if(Object.hasOwn(Ledger.CATEGORIES,c))return Ledger.flow(c,dir);const f=categories4_()[c];return f==='income'&&dir==='out'||['fixed','variable'].includes(f)&&dir==='in'?'pending':f;}
function payment4_(d,required){const method=Ledger.text(d.payment_method||'','Forma de pago',40,true),receipt=Ledger.text(d.receipt||'','Comprobante',100,true),concept=Ledger.text(d.concept||'','Concepto de pago',100,true);if(required)Ledger.assert(concept,'Selecciona un concepto de pago.');if(d.account==='Bancos'&&required){Ledger.assert(['transfer','credit','debit','deposit','other'].includes(method)&&receipt,'Selecciona forma de pago bancaria y número de comprobante.');}if(concept)Ledger.assert(concepts4_().includes(concept),'Concepto no registrado.');return {payment_method:d.account==='Bancos'?method:'cash',receipt:d.account==='Bancos'?receipt:'',concept};}
