function summarySheet_(u,d){
  Ledger.admin(u);const branches=all_('Sucursales'),report=Ledger.report(all_('Eventos'),u,d,branches),ss=book_();
  let s=ss.getSheetByName('Resumen');if(!s)s=ss.insertSheet('Resumen');s.clearContents();
  const rows=[['POWER RENT A CAR — RESUMEN', '', '', '', '', '', '', '', '', ''],['Desde',d.start||'Inicio','Hasta',d.end||'Último registro','','','','','',''],['Sucursal','Bancos anterior','Bancos entradas','Bancos salidas','Bancos final','Efectivo anterior','Efectivo entradas','Efectivo salidas','Efectivo final','Total']];
  for(const r of report.by_branch){const row=rows.length+1;rows.push([safe_(r.name),r.Bancos.opening/100,r.Bancos.in/100,r.Bancos.out/100,'=B'+row+'+C'+row+'-D'+row,r.Efectivo.opening/100,r.Efectivo.in/100,r.Efectivo.out/100,'=F'+row+'+G'+row+'-H'+row,'=E'+row+'+I'+row]);}
  const last=rows.length;rows.push(['GENERAL',...Array.from({length:9},(_,i)=>'=SUM('+String.fromCharCode(66+i)+'4:'+String.fromCharCode(66+i)+last+')')]);
  s.getRange(1,1,rows.length,10).setValues(rows);s.getRange(3,1,1,10).setBackground('#172435').setFontColor('#ffffff').setFontWeight('bold');s.getRange(4,2,rows.length-3,9).setNumberFormat('"$"#,##0.00');s.setFrozenRows(3);s.autoResizeColumns(1,10);
  s.getRange(rows.length+2,1).setValue('Actualizado: '+now_()+'. Actualiza desde Reportes para reflejar movimientos nuevos.');SpreadsheetApp.flush();return {url:ss.getUrl()+'#gid='+s.getSheetId()};
}
