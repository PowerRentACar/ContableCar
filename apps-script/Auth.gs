/* Client PBKDF2-HMAC-SHA256 (600k) + server HMAC pepper.
   The derived secret is password-equivalent: only HTTPS, never stored or logged.
   Sheets stores only the HMAC verifier. The pepper stays in Script Properties. */
const PASSWORD_ITERATIONS=600000;
function hmac_(value){const key=prop_().getProperty('AUTH_PEPPER');Ledger.assert(key,'Ejecuta setup() para preparar el acceso.',503);return Utilities.computeHmacSha256Signature(value,key,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,'0')).join('');}
function same_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function email_(v){const email=Ledger.text(v,'Usuario / correo',200).toLowerCase();Ledger.assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Usuario inválido.');return email;}
function credential_(c){Ledger.assert(c&&typeof c==='object'&&/^[a-f0-9]{32}$/.test(c.salt)&&/^[a-f0-9]{64}$/.test(c.secret)&&c.iterations===PASSWORD_ITERATIONS,'Credencial inválida. Genérala desde el formulario de contraseñas.');return {salt:c.salt,iterations:c.iterations,verifier:hmac_('password:'+c.salt+':'+c.secret)};}
function validSecret_(u,secret){const c=u&&u.password;const expected=c?c.verifier:hmac_('missing-account');const candidate=hmac_('password:'+(c?c.salt:'0'.repeat(32))+':'+String(secret||''));return same_(expected,candidate)&&typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret);}
function passwordParams_(d){
  rate_('auth-params-global',120,60);const email=email_(d.email);rate_('auth-params:'+email,30,900);
  const u=all_('Usuarios').find(x=>x.email===email);
  // Unknown, inactive and not-yet-provisioned users get the same response shape.
  return {salt:u&&u.password?u.password.salt:hmac_('dummy-salt:'+email).slice(0,32),iterations:PASSWORD_ITERATIONS};
}
function issueSession_(u){const token=hmac_('session:'+uuid_()+uuid_()+uuid_());prop_().setProperty('session:'+hash_(token),JSON.stringify({scheme:'sheets-password-v1',user:u.id,version:u.version,expires:Date.now()+3600000}));return {token,user:publicUser_(u),expires_in:3600};}
function login_(d){
  rate_('login-global',60,60);const email=email_(d.email);rate_('login:'+email,10,900);
  const u=all_('Usuarios').find(x=>x.email===email);const valid=validSecret_(u,d.secret);
  Ledger.assert(valid&&u&&u.active===true,'Usuario o contraseña incorrectos.',401);
  Ledger.scope(u,'',all_('Sucursales'));const result=issueSession_(u);audit_(u,'login','Acceso con contraseña del sistema');return result;
}
function auth_(token){
  Ledger.assert(typeof token==='string'&&token.length>50&&token.length<300,'Inicia sesión.',401);
  const s=JSON.parse(prop_().getProperty('session:'+hash_(token))||'null');Ledger.assert(s&&s.scheme==='sheets-password-v1'&&s.expires>Date.now(),'La sesión expiró. Inicia sesión nuevamente.',401);
  const u=all_('Usuarios').find(x=>x.id===s.user);Ledger.assert(u&&u.password&&u.active===true&&u.version===s.version,'El acceso fue revocado.',401);
  Ledger.scope(u,'',all_('Sucursales'));rate_('api:'+u.id,120,60);return u;
}
function changePassword_(u,d){
  rate_('password-change:'+u.id,10,900);Ledger.assert(validSecret_(u,d.current_secret),'La contraseña actual no es correcta.',403);
  const users=all_('Usuarios'),index=users.findIndex(x=>x.id===u.id);
  const updated={...users[index],password:credential_(d.credential),mustChangePassword:false,version:u.version+1};
  replace_('Usuarios',index,updated);audit_(u,'password.change','Contraseña actualizada; sesiones anteriores revocadas');return issueSession_(updated);
}
function provisionAdmin_(email){
  const p=prop_(),users=all_('Usuarios'),index=users.findIndex(u=>u.email===email),old=users[index];
  if(!p.getProperty('AUTH_PEPPER')){Ledger.assert(!users.some(u=>u.password),'Falta AUTH_PEPPER. Restaura la propiedad desde el respaldo antes de continuar.',503);p.setProperty('AUTH_PEPPER',uuid_()+uuid_()+uuid_());}
  const raw=p.getProperty('ADMIN_CREDENTIAL');
  if(!raw){Ledger.assert(old&&old.password&&old.active&&old.role==='admin','Genera ADMIN_CREDENTIAL con crear-acceso.html y guárdala en las propiedades del script.');return;}
  let c;try{c=JSON.parse(raw);}catch(_){Ledger.assert(false,'ADMIN_CREDENTIAL debe contener el JSON generado por crear-acceso.html.');}
  const user={id:old?old.id:uuid_(),email,name:old?old.name:'Administrador general',role:'admin',branch:'',active:true,version:(old?old.version:0)+1,password:credential_(c),mustChangePassword:false};
  if(index<0)append_('Usuarios',user);else replace_('Usuarios',index,user);
  p.deleteProperty('ADMIN_CREDENTIAL');
}
