/* Shared calculation engine. Integer cents, no Google services. */
var Ledger = (() => {
  const ACCOUNTS = ['Bancos','Efectivo'];
  const BANKS={bank1:'Cuenta 1 — Caja Chica',bank2:'Cuenta 2 — Cuenta Empresarial',legacy:'Bancos sin asignar (histórico)'};
  function accountLabel(l){if(!(l.in||l.out))return 'Sin flujo monetario';return l.account==='Bancos'?BANKS[l.bankAccount]||BANKS.legacy:l.account;}
  function operating(l){const net=l.in-l.out,a=l.adjustment||0;return l.flow==='income'?net+a:['fixed','variable'].includes(l.flow)?net-a:0;}
  function ownerShare(l){if(!l.ownerKey||!l.owner||!Number.isInteger(l.powerBps)||l.powerBps>=10000)return 0;const n=operating(l);return Math.sign(n)*Math.round(Math.abs(n)*(10000-l.powerBps)/10000);}

  const CATEGORIES = {
    'RENTA':'income','DOM. REC.':'income','RECARGOS':'income','RASTREO':'income','OTROS INGRESOS':'income','INTERESES GANADOS':'income',
    'ARRIENDO':'fixed','SUELDOS':'fixed','IESS':'fixed','SERVICIOS BASICOS':'fixed','POLIZA':'fixed','PUBLICIDAD':'fixed',
    'GASOLINA':'variable','LAVADO':'variable','MANTENIMIENTO':'variable','UTILES DE OFICINA':'variable','VIATICOS':'variable','ALIMENTACION':'variable',
    'INSUMOS MECANICOS':'variable','PIEZAS AUTOS / REPARACIÓN':'variable','MATRICULAS':'variable','MULTAS':'variable','RECARGAS':'variable',
    'PRODUCTOS DE LIMPIEZA':'variable','ADMINISTRATIVOS':'variable','COMISIONES':'variable',
    'PENALIDAD RESERVA':'income','RESERVA':'neutral','GARANTIA':'neutral','PRESTAMO':'neutral','PRESTAMOS':'neutral','DEPOSITO':'neutral','CAJA CHICA':'neutral','TRASPASO':'neutral','PAGO A PROPIETARIO':'neutral',
    'POR CLASIFICAR':'pending','AUTOS':'pending','GASTOS ALEX':'pending','GASTOS CRIS':'pending'
  };
  function assert(ok,msg,status=400){if(!ok){const e=new Error(msg);e.status=status;throw e;}}
  function text(v,label,max=300,optional=false){assert(typeof v==='string',label+': texto requerido.');v=v.trim();assert((optional||v.length>0)&&v.length<=max&&!v.includes('\u0000'),label+': valor inválido.');return v;}
  function date(v){assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v,'Fecha inválida.');return v;}
  function month(v){assert(typeof v==='string'&&/^\d{4}-\d{2}$/.test(v),'Mes inválido.');date(v+'-01');return v;}
  function money(v,allowZero=false){const s=String(v);assert(/^\d{1,8}(\.\d{1,2})?$/.test(s),'Importe inválido. Usa hasta dos decimales.');const [a,b='']=s.split('.');const n=Number(a)*100+Number((b+'00').slice(0,2));assert(allowZero?n>=0:n>0,'El importe debe ser mayor a cero.');return n;}
  function integer(n){assert(Number.isSafeInteger(n)&&Math.abs(n)<=1e10,'Importe interno inválido.');return n;}
  function admin(u){assert(u&&u.role==='admin','Acceso reservado al administrador.',403);}
  function write(u){assert(u&&['admin','operator'].includes(u.role),'Usuario de solo consulta.',403);}
  function scope(u,branch,branches){assert(u&&['admin','operator','viewer'].includes(u.role),'Usuario no autorizado.',403);if(u.role!=='admin'){assert(u.branch&&(!branch||branch===u.branch),'No tienes acceso a esa sucursal.',403);branch=u.branch;}assert(!branch||branches.some(b=>b.id===branch),'Sucursal no válida.');return branch||'';}
  function flow(category,dir){const f=CATEGORIES[category]||'pending';if(category==='LAVADO'||category==='GASOLINA')return dir==='in'?'income':'variable';if(f==='income'&&dir==='out')return 'pending';if(['fixed','variable'].includes(f)&&dir==='in')return 'pending';return f;}
  function effective(events){const result=new Map();for(const e of events){if(e.kind==='edit'){const old=result.get(e.target);if(old)result.set(e.target,{...old,...e.replacement,edited:true});}else if(e.kind==='classification'){const old=result.get(e.target);if(old)result.set(e.target,{...old,legs:old.legs.map(l=>({...l,flow:e.flow,category:e.category,concept:e.category,reference:e.reference,reviewed:true}))});}else result.set(e.id,e);}return [...result.values()];}
  function guaranteeBalance(events,branch,reference,asOf){return effective(events).filter(e=>!asOf||e.date<=asOf).reduce((s,e)=>s+e.legs.filter(l=>l.branch===branch&&l.reference===reference).reduce((n,l)=>n+(l.guarantee||0),0),0);}
  function validateGuarantees(events,candidate){
    const negatives=candidate.legs.filter(l=>(l.guarantee||0)<0);if(!negatives.length)return;
    const effectiveEvents=effective([...events,candidate]);const days=[...new Set([candidate.date,...events.filter(e=>e.date>=candidate.date).map(e=>e.date),...effectiveEvents.filter(e=>e.date>=candidate.date).map(e=>e.date)])].sort();
    for(const l of negatives){const amounts=new Map();let balance=0;for(const e of effectiveEvents)for(const leg of e.legs)if(leg.branch===l.branch&&leg.reference===l.reference){const n=leg.guarantee||0;if(e.date<candidate.date)balance+=n;else amounts.set(e.date,(amounts.get(e.date)||0)+n);}for(const day of days){balance+=amounts.get(day)||0;assert(balance>=0,'La operación dejaría una garantía negativa. Revisa devoluciones o aplicaciones posteriores.');}}

  }
  function build(u,d,events,branches,id,now){
    write(u);const branch=scope(u,d.branch,branches);assert(branch,'Selecciona una sucursal.');date(d.date);
    const description=text(d.description,'Concepto',500),reference=text(d.reference||'','Contrato / referencia',100,true),vehicle=text(d.vehicle||'','Vehículo',100,true);
    const e={id,kind:d.kind,date:d.date,description,author:u.email,created:now,legs:[]};
    if(d.kind==='classification'){
      admin(u);const old=events.find(x=>x.id===d.target);assert(old&&old.legs.length===1&&old.legs[0].branch===branch&&!['reversal','transfer','opening'].includes(old.kind),'Movimiento no disponible para clasificar.');
      assert(!events.some(x=>x.reverses===old.id),'Un movimiento anulado no se puede reclasificar.');
      assert(['income','fixed','variable','neutral','pending'].includes(d.flow),'Clasificación inválida.');
      Object.assign(e,{target:old.id,branch,flow:d.flow,category:text(d.category,'Categoría',100),reference});return e;
    }
    if(d.kind==='reversal'){
      admin(u);const old=effective(events).find(x=>x.id===d.target);assert(old&&old.legs.some(l=>l.branch===branch),'Movimiento no encontrado.',404);
      assert(!['reversal','opening','import'].includes(old.kind)&&!events.some(x=>x.reverses===old.id),'No se puede anular este movimiento.');assert(d.date>=old.date,'La anulación no puede ser anterior al original.');
      e.reverses=old.id;e.legs=old.legs.map(l=>({...l,in:l.out,out:l.in,guarantee:-(l.guarantee||0),adjustment:-(l.adjustment||0),reversed:true}));
      for(const l of e.legs)if(l.guarantee<0)assert(guaranteeBalance(events,l.branch,l.reference,d.date)+l.guarantee>=0,'Primero anula la devolución o aplicación de esa garantía.');
      validateGuarantees(events,e);return e;
    }
    const account=d.account;assert(ACCOUNTS.includes(account),'Selecciona Bancos o Efectivo.');
    const amount=money(d.amount,d.kind==='opening');
    const leg={branch,account,in:0,out:0,flow:'neutral',category:'',reference,vehicle,guarantee:0,adjustment:0};
    if(d.kind==='opening'){
      admin(u);assert(!events.some(x=>x.legs.some(l=>l.branch===branch&&l.account===account&&(account!=='Bancos'||!d.bankAccount||!l.bankAccount||l.bankAccount===d.bankAccount))),'Registra la apertura antes de los movimientos de esa cuenta.');
      leg.in=amount;leg.category='SALDO INICIAL';
    } else if(d.kind==='transfer'){
      const target=scope(u,d.target_branch||branch,branches);assert(target,'Selecciona destino.');assert(ACCOUNTS.includes(d.target_account),'Cuenta de destino inválida.');assert(target!==branch||account!==d.target_account||account==='Bancos'&&d.bankAccount&&d.target_bankAccount&&d.bankAccount!==d.target_bankAccount,'El origen y destino deben ser diferentes.');
      if(target!==branch)admin(u);leg.out=amount;leg.category='TRASPASO';e.legs.push({...leg,branch:target,account:d.target_account,in:amount,out:0});
    } else if(d.kind==='adjustment'){
      admin(u);assert(['income','fixed','variable'].includes(d.flow),'Clasificación inválida.');leg.flow=d.flow;leg.category=text(d.category,'Categoría',100);leg.adjustment=amount*(d.direction==='decrease'?-1:1);
    } else if(['guarantee_in','guarantee_out','guarantee_apply','guarantee_opening'].includes(d.kind)){
      assert(reference,'La garantía necesita contrato o referencia.');leg.category='GARANTIA';
      if(d.kind==='guarantee_in'){leg.in=amount;leg.guarantee=amount;}
      if(d.kind==='guarantee_opening'){admin(u);leg.guarantee=amount;leg.category='GARANTIA INICIAL';}
      if(['guarantee_out','guarantee_apply'].includes(d.kind)){
        assert(guaranteeBalance(events,branch,reference,d.date)>=amount,'El importe supera la garantía disponible en esa fecha.');leg.guarantee=-amount;
        if(d.kind==='guarantee_out')leg.out=amount;else{leg.flow='income';leg.adjustment=amount;leg.category='APLICACIÓN DE GARANTÍA';}
      }
    } else {
      assert(d.kind==='movement'&&['in','out'].includes(d.direction),'Movimiento inválido.');
      leg.category=text(d.category,'Categoría',100);assert(Object.hasOwn(CATEGORIES,leg.category),'Categoría inválida.');assert(leg.category!=='GARANTIA','Usa la operación específica para garantías.');
      leg[d.direction]=amount;leg.flow=flow(leg.category,d.direction);
    }
    e.legs.unshift(leg);validateGuarantees(events,e);return e;
  }
  function report(events,u,filters,branches){
    const branch=scope(u,filters.branch,branches),start=filters.start||'',end=filters.end||'';if(start)date(start);if(end)date(end);assert(!start||!end||start<=end,'Rango de fechas inválido.');
    const visible=branches.filter(b=>!branch||b.id===branch), scoped=effective(events).filter(e=>!end||e.date<=end).map(e=>({...e,legs:e.legs.filter(l=>visible.some(b=>b.id===l.branch))})).filter(e=>e.legs.length);
    const blank=()=>({opening:0,in:0,out:0,closing:0});const bankBlank=()=>({bank1:blank(),bank2:blank(),legacy:blank()});const results=visible.map(b=>({branch:b.id,name:b.name,Bancos:blank(),Efectivo:blank(),income:0,fixed:0,variable:0,pending:0,pending_in:0,pending_out:0,guarantees:0,advances:0,banks:bankBlank(),ownerShare:0,ownerPayable:0,ownerRecoverable:0}));
    const map=Object.fromEntries(results.map(r=>[r.branch,r]));const outstanding=new Map(),owners=new Map();const rows=[];const overview=filters.view==='overview',totalsOnly=filters.view==='totals',compare=(a,b)=>a.date.localeCompare(b.date)||a.created.localeCompare(b.created);
    for(const e of scoped)for(const l of e.legs){
      const r=map[l.branch],a=r[l.account];const before=start&&e.date<start,net=l.in-l.out;
      if(before||e.kind==='opening'){a.opening+=net;}else{a.in+=l.in;a.out+=l.out;}
      a.closing+=net;
      if(l.account==='Bancos'){const b=r.banks[l.bankAccount]||r.banks.legacy;if(before||e.kind==='opening')b.opening+=net;else{b.in+=l.in;b.out+=l.out;}b.closing+=net;}
      const share=ownerShare(l);if(l.owner&&l.ownerKey&&l.vehicleId&&(share||l.ownerPayout||l.powerBps<10000)){
        const key=JSON.stringify([l.branch,l.ownerKey,l.vehicleId]);let q=owners.get(key);if(!q){q={branch:l.branch,key:l.ownerKey,owner:l.owner,vehicleId:l.vehicleId,vehicle:l.vehicle,balance:0,earned:0,paid:0,periodIncome:0,periodExpense:0,periodShare:0,periodPaid:0};owners.set(key,q);}
        q.balance+=share-(l.ownerPayout||0);q.earned+=share;q.paid+=l.ownerPayout||0;
        if(!before&&e.kind!=='opening'){q.periodShare+=share;q.periodPaid+=l.ownerPayout||0;const op=operating(l);if(l.flow==='income')q.periodIncome+=op;else if(['fixed','variable'].includes(l.flow))q.periodExpense-=op;r.ownerShare+=share;}
      }
      r.guarantees+=l.guarantee||0;r.advances+=l.advance||0;
      if(l.guarantee){const key=l.branch+'|'+(l.reference||'SIN REFERENCIA');let q=outstanding.get(key);if(!q){q={branch:l.branch,reference:l.reference||'SIN REFERENCIA',balance:0,received:0,released:0,customer:l.customer||'',vehicle:l.vehicle||'',lastDate:e.date};outstanding.set(key,q);}q.balance+=l.guarantee;if(l.guarantee>0)q.received+=l.guarantee;else q.released-=l.guarantee;if(e.date>=q.lastDate)q.lastDate=e.date;if(l.customer)q.customer=l.customer;if(l.vehicle)q.vehicle=l.vehicle;}
      if(before||e.kind==='opening')continue;
      if(l.flow==='income')r.income+=net+(l.adjustment||0);
      if(l.flow==='fixed')r.fixed+=-net+(l.adjustment||0);
      if(l.flow==='variable')r.variable+=-net+(l.adjustment||0);
      if(l.flow==='pending'){r.pending++;r.pending_in+=l.in;r.pending_out+=l.out;}
      if(totalsOnly)continue;const row={id:e.id,date:e.date,kind:e.kind,description:e.description,author:e.author,created:e.created,source:e.source||'',reverses:e.reverses||'',...l,accountLabel:accountLabel(l),ownerShare:share,powerShare:operating(l)-share};if(!overview)rows.push(row);else if(rows.length<6||compare(row,rows[0])>=0){rows.push(row);rows.sort(compare);if(rows.length>6)rows.shift();}
    }
    const total={Bancos:blank(),Efectivo:blank(),income:0,fixed:0,variable:0,pending:0,pending_in:0,pending_out:0,guarantees:0,advances:0,banks:bankBlank(),ownerShare:0,ownerPayable:0,ownerRecoverable:0};
    for(const q of owners.values()){const r=map[q.branch];r.ownerPayable+=Math.max(0,q.balance);r.ownerRecoverable+=Math.max(0,-q.balance);}
    for(const r of results){r.expenses=r.fixed+r.variable;r.result=r.income-r.expenses;r.powerResult=r.result-r.ownerShare;r.total=r.Bancos.closing+r.Efectivo.closing;for(const k of ['income','fixed','variable','pending','pending_in','pending_out','guarantees','advances','ownerShare','ownerPayable','ownerRecoverable'])total[k]+=r[k];for(const id of Object.keys(BANKS))for(const k of Object.keys(total.banks[id]))total.banks[id][k]+=r.banks[id][k];for(const a of ACCOUNTS)for(const k of Object.keys(total[a]))total[a][k]+=r[a][k];}
    total.expenses=total.fixed+total.variable;total.result=total.income-total.expenses;total.powerResult=total.result-total.ownerShare;total.total=total.Bancos.closing+total.Efectivo.closing;
    const difference=ACCOUNTS.reduce((s,a)=>s+total[a].closing-total[a].opening-total[a].in+total[a].out,0);
    return {branch,start,end,total,by_branch:results,rows:overview?rows:rows.sort(compare),outstanding:[...outstanding.values()].filter(q=>q.balance),guaranteeAccounts:[...outstanding.values()],owners:[...owners.values()],reconciliation:difference,provisional:total.pending>0};
  }
  function validateImport(payload){
    assert(payload&&payload.schema===1&&Array.isArray(payload.records)&&payload.records.length>0&&payload.records.length<=5000,'Archivo de importación inválido.');
    assert(/^[a-f0-9]{64}$/.test(payload.sha256),'Falta la huella del Excel.');date(payload.opening_date);
    for(const a of ACCOUNTS)assert(integer(payload.opening[a])>=0,'Saldo inicial inválido.');
    const ids=new Set();for(const r of payload.records){assert(typeof r.id==='string'&&!ids.has(r.id),'Registro repetido.');ids.add(r.id);date(r.date);assert(r.date>=payload.opening_date,'Movimiento anterior a la apertura.');assert(ACCOUNTS.includes(r.account),'Cuenta inválida.');integer(r.in);integer(r.out);assert(r.in>=0&&r.out>=0&&((r.in>0)!==(r.out>0)),'Entrada/salida inválida.');text(r.description,'Concepto',500);text(r.category,'Categoría',100);text(r.reference||'','Referencia',100,true);text(r.vehicle||'','Vehículo',100,true);text(r.source||'','Origen',200,true);}
    assert(Array.isArray(payload.controls)&&payload.controls.length>0,'Faltan controles de conciliación.');
    for(const c of payload.controls){month(c.month);for(const a of ACCOUNTS){const balance=payload.opening[a]+payload.records.filter(r=>r.account===a&&r.date.slice(0,7)<=c.month).reduce((s,r)=>s+r.in-r.out,0);assert(balance===c[a],'El saldo de '+a+' no coincide con el control de '+c.month);}assert(c.total===c.Bancos+c.Efectivo,'Total de control inválido.');assert(c.count===payload.records.filter(r=>r.date.startsWith(c.month)).length,'Cantidad de movimientos inválida.');}
    return true;
  }
  function importEvents(payload,branch,author,now){
    validateImport(payload);const prefix='excel-'+payload.sha256.slice(0,16)+'-'+branch+'-';
    const events=ACCOUNTS.map(a=>({id:prefix+a,kind:'opening',date:payload.opening_date,description:'Saldo inicial del Excel',author,created:now,source:'ENE 26!'+(a==='Efectivo'?'N10':'N13'),legs:[{branch,account:a,in:payload.opening[a],out:0,flow:'neutral',category:'SALDO INICIAL',reference:'',vehicle:'',guarantee:0,adjustment:0}]}));
    for(const r of payload.records){const dir=r.in?'in':'out';events.push({id:prefix+r.id,kind:'import',date:r.date,description:r.description,author,created:now,source:r.source,legs:[{branch,account:r.account,in:r.in,out:r.out,flow:flow(r.category,dir),category:r.category,reference:r.reference||'',vehicle:r.vehicle||'',guarantee:r.category==='GARANTIA'?r.in-r.out:0,adjustment:0}]});}
    return events;
  }
  return {ACCOUNTS,BANKS,accountLabel,operating,ownerShare,CATEGORIES,assert,text,date,month,money,integer,admin,write,scope,flow,effective,build,report,validateImport,importEvents,guaranteeBalance,validateGuarantees};
})();
if(typeof module!=='undefined')module.exports=Ledger;
