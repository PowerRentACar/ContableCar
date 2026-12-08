// Synthetic data only. No real API requests, no persistence, no production access.
export function createDemo(role='admin'){
 const branches=[{id:'S01',name:'Ambato'},{id:'S02',name:'Riobamba'},{id:'S03',name:'Latacunga'},{id:'S04',name:'Quito'}];
 const user={id:'demo-'+role,name:role==='admin'?'Administrador de prueba':'Usuario de Latacunga',email:'demo@example.invalid',role,branch:role==='admin'?'':'S03',active:true};
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil'}).format(new Date()),stamp=new Date().toISOString();
 const admin={...user,role:'admin'},events=[],keys=new Map(),periods=[];
 branches.forEach((b,i)=>{for(const [account,amount] of [['Bancos',String(2500+i*1000)],['Efectivo','200']])events.push(Ledger.build(admin,{branch:b.id,date,kind:'opening',description:'Apertura de demostración',account,amount},events,branches,crypto.randomUUID(),stamp));for(const [direction,category,amount,account] of [['in','RENTA',String(950+i*100),'Bancos'],['out','GASOLINA','80','Efectivo'],['out','ARRIENDO','350','Bancos']])events.push(Ledger.build(admin,{branch:b.id,date,kind:'movement',description:category+' — datos ficticios',direction,category,amount,account,reference:'DEMO-'+i},events,branches,crypto.randomUUID(),stamp));});
 return async(path,{data={},key}={})=>{
   if(path==='bootstrap')return {user,branches:branches.filter(b=>role==='admin'||b.id===user.branch),categories:Ledger.CATEGORIES};
   if(path==='catalogs'&&!data.type)return {categories:Ledger.CATEGORIES,concepts:['COMBUSTIBLE','DÍA EXTRA','GARANTÍA','OTROS','RENTA','REPARACIÓN','RESERVA']};
   if(path==='fleet'&&!data.plate||path==='operations'&&!data.status||path==='available')return [];
   if(path==='report')return Ledger.report(events,user,data,branches);
   if(path==='entry'){const hash=JSON.stringify(data);if(keys.has(key)){Ledger.assert(keys.get(key).hash===hash,'Solicitud ya utilizada.',409);return {id:keys.get(key).id};}const e=Ledger.build(user,data,events,branches,crypto.randomUUID(),new Date().toISOString());Ledger.assert(!periods.some(p=>p.closed&&p.month===e.date.slice(0,7)&&e.legs.some(l=>l.branch===p.branch)),'Período cerrado.');events.push(e);keys.set(key,{hash,id:e.id});return {id:e.id};}
   if(path==='users'){Ledger.admin(user);if(data.email)throw new Error('Los usuarios reales se crean después de conectar Google.');return [admin,{...user,id:'demo-op',role:'operator',branch:'S03'},{...user,id:'demo-view',role:'viewer',branch:'S03'}];}
   if(path==='periods'){Ledger.admin(user);if(data.month){const i=periods.findIndex(p=>p.branch===data.branch&&p.month===data.month);if(i>=0)periods[i]=data;else periods.push(data);}return periods;}
   if(path==='audit'){Ledger.admin(user);return events.map(e=>({at:e.created,user:e.author,action:e.kind,detail:e.description}));}
   if(path==='imports')return [];
   if(path==='logout')return {};
   if(path==='branch'){Ledger.admin(user);branches.find(b=>b.id===data.id).name=data.name;return {};}
   throw new Error('Esta función requiere conectar Apps Script. La demostración no guarda información en Google.');
 };
}
