function summarySheet_(u,d){
  Ledger.admin(u);const branches=all_('Sucursales'),report=Ledger.report(all_('Eventos'),u,d,branches),ss=book_();
  let s=ss.getSheetByName('Resumen');if(!s)s=ss.insertSheet('Resumen');s.clearContents();
  const rows=[['POWER RENT A CAR — RESUMEN', '', '', '', '', '', '', '', '', ''],['Desde',d.start||'Inicio','Hasta',d.end||'Último registro','','','','','',''],['Sucursal','Bancos anterior','Bancos entradas','Bancos salidas','Bancos final','Efectivo anterior','Efectivo entradas','Efectivo salidas','Efectivo final','Total']];
  for(const r of report.by_branch){const row=rows.length+1;rows.push([safe_(r.name),r.Bancos.opening/100,r.Bancos.in/100,r.Bancos.out/100,'=B'+row+'+C'+row+'-D'+row,r.Efectivo.opening/100,r.Efectivo.in/100,r.Efectivo.out/100,'=F'+row+'+G'+row+'-H'+row,'=E'+row+'+I'+row]);}
  const last=rows.length;rows.push(['GENERAL',...Array.from({length:9},(_,i)=>'=SUM('+String.fromCharCode(66+i)+'4:'+String.fromCharCode(66+i)+last+')')]);
  s.getRange(1,1,rows.length,10).setValues(rows);s.getRange(3,1,1,10).setBackground('#172435').setFontColor('#ffffff').setFontWeight('bold');s.getRange(4,2,rows.length-3,9).setNumberFormat('"$"#,##0.00');s.setFrozenRows(3);s.autoResizeColumns(1,10);
  s.getRange(rows.length+2,1).setValue('Actualizado: '+now_()+'. Actualiza desde Reportes para reflejar movimientos nuevos.');
  const pad=r=>[...r,...Array(10-r.length).fill('')],extra=[pad(['ESTADO DE RESULTADOS GERENCIAL']),['Sucursal','Ingresos','Gastos fijos','Gastos variables','Gastos totales','Resultado bruto','Parte dueño','Resultado Power','Garantías netas','Anticipos']];
  for(const b of [...report.by_branch,{...report.total,name:'TOTAL'}])extra.push([safe_(b.name),...['income','fixed','variable','expenses','result','ownerShare','powerResult','guarantees','advances'].map(k=>b[k]/100)]);
  extra.push(pad([]),pad(['SALDOS POR CUENTA BANCARIA / OBLIGACIONES']),pad(['Sucursal','Cuenta 1 - Caja Chica','Cuenta 2 - Empresarial','Bancos históricos sin asignar','Efectivo físico','Por pagar a dueños','Por compensar dueños']));
  for(const b of [...report.by_branch,{...report.total,name:'TOTAL'}])extra.push(pad([safe_(b.name),b.banks.bank1.closing/100,b.banks.bank2.closing/100,b.banks.legacy.closing/100,b.Efectivo.closing/100,b.ownerPayable/100,b.ownerRecoverable/100]));
  extra.push(pad([]),pad(['DETALLE DE GASTOS OPERATIVOS']),['Fecha','Sucursal','Concepto','Detalle','Vehículo','Cuenta','Gasto neto','Parte dueño','Parte Power','ID']);
  for(const l of report.rows.filter(x=>['fixed','variable'].includes(x.flow)))extra.push([l.date,safe_(branches.find(b=>b.id===l.branch)?.name||l.branch),safe_(l.category),safe_(l.description),safe_(l.vehicle),Ledger.accountLabel(l),-Ledger.operating(l)/100,-l.ownerShare/100,-l.powerShare/100,safe_(l.id)]);
  ensureRows6_(s,rows.length+4+extra.length);s.getRange(rows.length+4,1,extra.length,10).setValues(extra);SpreadsheetApp.flush();return {url:ss.getUrl()+'#gid='+s.getSheetId()};
}
