/* PRIVATE backend. Deploy executing as the owner; access: Anyone.
   Every private route independently checks the user's server-side assignment. */
const SCHEMA={
  Sucursales:['ID','Nombre','JSON'],
  Usuarios:['ID','Correo','Nombre','Rol','Sucursal','Activo','JSON'],
  Eventos:['ID','Fecha','Sucursales','Tipo','Concepto','Bancos_entradas','Bancos_salidas','Efectivo_entradas','Efectivo_salidas','JSON'],
  Cierres:['ID','Sucursal','Mes','Cerrado','JSON'],
  Auditoria:['ID','Fecha','Usuario','Accion','Detalle','JSON'],
  Importaciones:['ID','Fecha','Sucursal','Archivo','JSON'],
  Documentos:['ID','Fecha','Usuario','Sucursal','URL','JSON']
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
  const keys={Sucursales:['id','name'],Usuarios:['id','email','name','role','branch','active'],Cierres:['id','branch','month','closed'],Auditoria:['id','at','user','action','detail'],Importaciones:['id','at','branch','file'],Documentos:['id','at','user','branch','url']};
  if(name==='Eventos'){const sums={Bancos:[0,0],Efectivo:[0,0]};for(const l of r.legs){sums[l.account][0]+=l.in;sums[l.account][1]+=l.out;}return [r.id,r.date,[...new Set(r.legs.map(l=>l.branch))].join(','),r.kind,safe_(r.description),...sums.Bancos.map(n=>n/100),...sums.Efectivo.map(n=>n/100),JSON.stringify(r)];}
  return [...keys[name].map(k=>safe_(r[k])),JSON.stringify(r)];
}
function appendMany_(name,items){if(!items.length)return;const s=tab_(name);Ledger.assert(s.getLastRow()+items.length<40000,'Capacidad del libro agotada.',503);s.getRange(s.getLastRow()+1,1,items.length,SCHEMA[name].length).setValues(items.map(r=>cells_(name,r)));SpreadsheetApp.flush();}
function append_(name,r){appendMany_(name,[r]);}
function replace_(name,index,r){tab_(name).getRange(index+2,1,1,SCHEMA[name].length).setValues([cells_(name,r)]);SpreadsheetApp.flush();}
function audit_(u,action,detail){append_('Auditoria',{id:uuid_(),at:now_(),user:u.email,action,detail:String(detail||'')});}
function publicUser_(u){return {id:u.id,email:u.email,name:u.name,role:u.role,branch:u.branch,active:u.active};}
function rate_(key,limit,seconds){const p=prop_(),k='rate:'+hash_(key),t=Date.now();let r=JSON.parse(p.getProperty(k)||'null');if(!r||r.expires<t)r={count:0,expires:t+seconds*1000};Ledger.assert(r.count<limit,'Demasiadas solicitudes. Espera un momento.',429);r.count++;p.setProperty(k,JSON.stringify(r));}
function clean_(){const p=prop_(),values=p.getProperties(),t=Date.now();for(const k of Object.keys(values))if(k.startsWith('session:')||k.startsWith('rate:')){try{if(JSON.parse(values[k]).expires<t)p.deleteProperty(k);}catch(_){p.deleteProperty(k);}}}
function verify_(credential){
  Ledger.assert(typeof credential==='string'&&credential.length>=100&&credential.length<=12000,'Credencial inválida.',401);
  const key=prop_().getProperty('FIREBASE_API_KEY');Ledger.assert(key,'Configura FIREBASE_API_KEY.',503);
  const response=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(key),{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:credential}),muteHttpExceptions:true});
  Ledger.assert(response.getResponseCode()===200,'La sesión Google no es válida.',401);const u=(JSON.parse(response.getContentText()).users||[])[0];
  Ledger.assert(u&&u.localId&&u.email&&u.emailVerified===true&&!u.disabled&&(u.providerUserInfo||[]).some(p=>p.providerId==='google.com'),'Se requiere una cuenta Google verificada.',401);return {sub:u.localId,email:u.email.toLowerCase()};
}
function login_(d){
  rate_('login',60,60);const identity=verify_(d.credential);rate_('login:'+identity.sub,10,600);
  const users=all_('Usuarios'),i=users.findIndex(u=>u.email===identity.email),u=users[i];Ledger.assert(u&&u.active===true,'Tu cuenta no está autorizada. Contacta al administrador.',403);
  Ledger.assert(!u.subject||u.subject===identity.sub,'La identidad no coincide con la autorizada.',403);if(!u.subject){u.subject=identity.sub;replace_('Usuarios',i,u);}
  const token=uuid_()+uuid_()+uuid_();prop_().setProperty('session:'+hash_(token),JSON.stringify({user:u.id,version:u.version,expires:Date.now()+3600000}));audit_(u,'login','Acceso');return {token,user:publicUser_(u),expires_in:3600};
}
function auth_(token){
  Ledger.assert(typeof token==='string'&&token.length>50&&token.length<300,'Inicia sesión.',401);const s=JSON.parse(prop_().getProperty('session:'+hash_(token))||'null');Ledger.assert(s&&s.expires>Date.now(),'La sesión expiró. Inicia sesión nuevamente.',401);
  const u=all_('Usuarios').find(x=>x.id===s.user);Ledger.assert(u&&u.active===true&&u.version===s.version,'El acceso fue revocado.',401);Ledger.scope(u,'',all_('Sucursales'));rate_('api:'+u.id,120,60);return u;
}
function key_(key){Ledger.assert(typeof key==='string'&&/^[A-Za-z0-9_-]{16,100}$/.test(key),'Falta una clave de operación válida.');return key;}
function closed_(branch,date){return all_('Cierres').some(c=>c.branch===branch&&c.month===date.slice(0,7)&&c.closed);}
function post_(u,d,key){
  const branch=Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.write(u);key_(key);const events=all_('Eventos'),requestKey=u.id+':'+key,digest=hash_(JSON.stringify(d));
  const old=events.find(e=>e.requestKey===requestKey);if(old){Ledger.assert(old.digest===digest,'La clave ya se utilizó con otros valores.',409);Ledger.assert(old.legs.every(l=>u.role==='admin'||l.branch===u.branch),'Operación fuera de tu sucursal.',403);return {id:old.id,reused:true};}
  const e=Ledger.build(u,d,events,all_('Sucursales'),uuid_(),now_());
  for(const l of e.legs)Ledger.assert(!closed_(l.branch,e.date),'El mes está cerrado para una de las sucursales.',409);
  if(e.kind==='classification'){const old=events.find(x=>x.id===e.target);Ledger.assert(!closed_(branch,old.date),'Reabre el mes original antes de reclasificar.',409);}
  e.requestKey=requestKey;e.digest=digest;append_('Eventos',e);return {id:e.id};
}
function saveUser_(u,d){
  Ledger.admin(u);const email=Ledger.text(d.email,'Correo',200).toLowerCase();Ledger.assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Correo inválido.');Ledger.assert(['admin','operator','viewer'].includes(d.role),'Rol inválido.');Ledger.assert(typeof d.active==='boolean','Estado inválido.');
  const branch=d.role==='admin'?'':Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.assert(d.role==='admin'||branch,'Selecciona una sucursal.');
  const users=all_('Usuarios'),i=users.findIndex(x=>x.email===email),old=users[i];if(old&&old.role==='admin'&&(!d.active||d.role!=='admin'))Ledger.assert(users.some(x=>x.id!==old.id&&x.role==='admin'&&x.active),'Debe quedar al menos un administrador activo.');
  const user={id:old?old.id:uuid_(),email,name:Ledger.text(d.name,'Nombre',100),role:d.role,branch,active:d.active,version:(old?old.version:0)+1,subject:old?old.subject||'':''};if(old)replace_('Usuarios',i,user);else append_('Usuarios',user);audit_(u,'user.save',email+' / '+d.role+' / '+branch);return {id:user.id};
}
function import_(u,d,key){
  Ledger.admin(u);key_(key);const branch=Ledger.scope(u,d.branch,all_('Sucursales'));Ledger.assert(branch,'Selecciona la sucursal de destino.');const p=d.payload;Ledger.validateImport(p);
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
  if(path==='config'&&method==='GET')return {name:'Power Rent a Car',version:'2.0',accounts:Ledger.ACCOUNTS,auth:'firebase'};
  if(path==='login'&&method==='POST')return login_(d);
  const u=auth_(q.token),branches=all_('Sucursales');
  if(path==='logout'&&method==='POST'){prop_().deleteProperty('session:'+hash_(q.token));return {ok:true};}
  if(path==='bootstrap'&&method==='GET')return {user:publicUser_(u),branches:branches.filter(b=>u.role==='admin'||b.id===u.branch),categories:Ledger.CATEGORIES};
  if(path==='report'&&method==='GET')return Ledger.report(all_('Eventos'),u,d,branches);
  if(path==='entry'&&method==='POST')return post_(u,d,q.key);
  if(path==='users'){Ledger.admin(u);if(method==='GET')return all_('Usuarios').map(publicUser_);return saveUser_(u,d);}
  if(path==='branch'&&method==='POST'){Ledger.admin(u);const i=branches.findIndex(b=>b.id===d.id);Ledger.assert(i>=0,'Sucursal inválida.');replace_('Sucursales',i,{id:d.id,name:Ledger.text(d.name,'Nombre',80)});audit_(u,'branch.rename',d.id);return {ok:true};}
  if(path==='periods'){Ledger.admin(u);if(method==='GET')return all_('Cierres');const branch=Ledger.scope(u,d.branch,branches);Ledger.assert(branch,'Selecciona sucursal.');Ledger.month(d.month);Ledger.assert(typeof d.closed==='boolean','Estado inválido.');const reason=Ledger.text(d.reason,'Motivo',300);const rows=all_('Cierres'),id=branch+'-'+d.month,i=rows.findIndex(x=>x.id===id),r={id,branch,month:d.month,closed:d.closed,reason,user:u.email,at:now_()};if(i<0)append_('Cierres',r);else replace_('Cierres',i,r);audit_(u,d.closed?'period.close':'period.reopen',id+' '+reason);return r;}
  if(path==='import'&&method==='POST')return import_(u,d,q.key);
  if(path==='imports'&&method==='GET')return all_('Importaciones').filter(r=>u.role==='admin'||r.branch===u.branch);
  if(path==='document'&&method==='POST')return document_(u,d,q.key);
  if(path==='summary-sheet'&&method==='POST'){Ledger.admin(u);return summarySheet_(u,d);}
  if(path==='audit'&&method==='GET'){Ledger.admin(u);return [...all_('Auditoria'),...all_('Eventos').map(e=>({id:e.id,at:e.created,user:e.author,action:'entry.'+e.kind,detail:e.description}))].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,1500);}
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
    const p=prop_(),email=(p.getProperty('ADMIN_EMAIL')||'').trim().toLowerCase();Ledger.assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Configura ADMIN_EMAIL.');Ledger.assert(p.getProperty('FIREBASE_API_KEY'),'Configura FIREBASE_API_KEY.');
    let id=p.getProperty('SHEETS_ID');if(!id){id=SpreadsheetApp.create('Power Rent a Car — Contabilidad').getId();p.setProperty('SHEETS_ID',id);}const ss=SpreadsheetApp.openById(id);ss.setSpreadsheetTimeZone('America/Guayaquil');
    for(const name of Object.keys(SCHEMA)){const headers=SCHEMA[name];let s=ss.getSheetByName(name);if(!s)s=ss.insertSheet(name);if(s.getLastRow())Ledger.assert(JSON.stringify(s.getRange(1,1,1,headers.length).getValues()[0])===JSON.stringify(headers),'Esquema distinto en '+name+'. No se reemplazaron datos.');else s.getRange(1,1,1,headers.length).setValues([headers]);s.setFrozenRows(1);s.getRange(1,1,1,headers.length).setBackground('#172435').setFontColor('#ffffff').setFontWeight('bold');s.hideColumns(headers.length);s.autoResizeColumns(1,headers.length-1);}
    if(!all_('Sucursales').length)appendMany_('Sucursales',[{id:'S01',name:'Ambato'},{id:'S02',name:'Riobamba'},{id:'S03',name:'Latacunga'},{id:'S04',name:'Quito'}]);Ledger.assert(all_('Sucursales').length===4,'El libro debe tener cuatro sucursales.');
    if(!all_('Usuarios').length)append_('Usuarios',{id:uuid_(),email,name:'Administrador general',role:'admin',branch:'',active:true,version:1,subject:''});
    console.log('Configuración lista. Libro privado: '+ss.getUrl());
  }finally{lock.releaseLock();}
}
