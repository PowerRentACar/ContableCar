function usd_(n){return '$ '+(n/100).toFixed(2);}
function document_(u,d,key){
  key_(key);const branch=Ledger.scope(u,d.branch,all_('Sucursales')),request=u.id+':'+key,digest=hash_(JSON.stringify(d));
  const existing=all_('Documentos'),old=existing.find(r=>r.request===request);if(old){Ledger.assert(old.digest===digest,'Solicitud reutilizada con otros datos.',409);Ledger.assert(u.role==='admin'||old.branch===u.branch,'Documento fuera de tu sucursal.',403);return shareDocument_(u,old);}
  rate_('docs:'+u.id,10,3600);
  const report=Ledger.report(all_('Eventos'),u,d,all_('Sucursales')),title='Power Rent a Car — '+(branch?report.by_branch[0].name:'Consolidado general')+' — '+(d.end||'actual');
  const doc=DocumentApp.create(title),id=doc.getId(),body=doc.getBody();
  body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('Período: '+(d.start||'Inicio')+' al '+(d.end||'último registro')+'. Generado: '+Utilities.formatDate(new Date(),'America/Guayaquil','yyyy-MM-dd HH:mm'));
  body.appendTable([['Cuenta','Saldo anterior','Entradas','Salidas','Saldo final'],...Ledger.ACCOUNTS.map(a=>{const r=report.total[a];return [a,usd_(r.opening),usd_(r.in),usd_(r.out),usd_(r.closing)];})]);
  body.appendParagraph('Total disponible: '+usd_(report.total.total));
  body.appendParagraph('Resultado operativo: '+usd_(report.total.result)+' = ingresos '+usd_(report.total.income)+' − gastos fijos '+usd_(report.total.fixed)+' − gastos variables '+usd_(report.total.variable));
  if(report.provisional)body.appendParagraph('Resultado provisional: '+report.total.pending+' movimientos por clasificar. Entradas pendientes '+usd_(report.total.pending_in)+'; salidas pendientes '+usd_(report.total.pending_out)+'.');
  body.appendTable([['Sucursal','Bancos','Efectivo','Total','Resultado operativo'],...report.by_branch.map(r=>[r.name,usd_(r.Bancos.closing),usd_(r.Efectivo.closing),usd_(r.total),usd_(r.result)])]);
  body.appendParagraph('Garantías registradas por devolver: '+usd_(report.total.guarantees)+'. Las garantías sin referencia o con saldo negativo requieren conciliación del histórico.');
  if(report.rows.length<=1500)body.appendTable([['Fecha','Concepto','Cuenta','Entrada','Salida','Contrato'],...report.rows.map(r=>[r.date,r.description,r.account,usd_(r.in),usd_(r.out),r.reference||'—'])]);
  else body.appendParagraph('Detalle de '+report.rows.length+' filas disponible en la exportación CSV.');
  body.appendParagraph('Este documento es una copia del reporte a la fecha de generación.');doc.saveAndClose();
  const url='https://docs.google.com/document/d/'+id+'/edit';const record={id,at:now_(),user:u.email,branch,url,request,digest};
  // Preserve the document identity before sharing; a permission retry reuses the file.
  append_('Documentos',record);return shareDocument_(u,record);
}
function shareDocument_(u,record){
  try{
    const metadata=Drive.Files.get(record.id,{fields:'owners(emailAddress),permissions(emailAddress,role)'});
    const access=[...(metadata.owners||[]),...(metadata.permissions||[])].some(p=>(p.emailAddress||'').toLowerCase()===u.email);
    if(!access)Drive.Permissions.create({type:'user',role:'reader',emailAddress:u.email},record.id,{sendNotificationEmail:false});
  }catch(err){console.error('Documento privado: '+record.id+' '+String(err));throw Object.assign(new Error('No se pudo dar acceso al documento. Activa Drive API v3 y revisa las políticas de tu cuenta; reintenta para recuperar el mismo archivo.'),{status:503});}
  return {url:record.url};
}
function summarySheet_(u,d){
  Ledger.admin(u);const branches=all_('Sucursales'),report=Ledger.report(all_('Eventos'),u,d,branches),ss=book_();
  let s=ss.getSheetByName('Resumen');if(!s)s=ss.insertSheet('Resumen');s.clearContents();
  const rows=[['POWER RENT A CAR — RESUMEN', '', '', '', '', '', '', '', '', ''],['Desde',d.start||'Inicio','Hasta',d.end||'Último registro','','','','','',''],['Sucursal','Bancos anterior','Bancos entradas','Bancos salidas','Bancos final','Efectivo anterior','Efectivo entradas','Efectivo salidas','Efectivo final','Total']];
  for(const r of report.by_branch){const row=rows.length+1;rows.push([safe_(r.name),r.Bancos.opening/100,r.Bancos.in/100,r.Bancos.out/100,'=B'+row+'+C'+row+'-D'+row,r.Efectivo.opening/100,r.Efectivo.in/100,r.Efectivo.out/100,'=F'+row+'+G'+row+'-H'+row,'=E'+row+'+I'+row]);}
  const last=rows.length;rows.push(['GENERAL',...Array.from({length:9},(_,i)=>'=SUM('+String.fromCharCode(66+i)+'4:'+String.fromCharCode(66+i)+last+')')]);
  s.getRange(1,1,rows.length,10).setValues(rows);s.getRange(3,1,1,10).setBackground('#172435').setFontColor('#ffffff').setFontWeight('bold');s.getRange(4,2,rows.length-3,9).setNumberFormat('"$"#,##0.00');s.setFrozenRows(3);s.autoResizeColumns(1,10);
  s.getRange(rows.length+2,1).setValue('Actualizado: '+now_()+'. Actualiza desde Reportes para reflejar movimientos nuevos.');SpreadsheetApp.flush();return {url:ss.getUrl()+'#gid='+s.getSheetId()};
}
