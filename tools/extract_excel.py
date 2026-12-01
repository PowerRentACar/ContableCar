"""Lectura del Excel original; no modifica el archivo. Requiere openpyxl."""
import sys,json,datetime,hashlib,decimal,pathlib,collections
import openpyxl
source=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
w=openpyxl.load_workbook(source,data_only=True); f=openpyxl.load_workbook(source,data_only=False)
months=['ENE 26','FEB 26','MAR 26','ABR 26','MAY 26','JUN 26','JUL 26']
def cents(n):return int((decimal.Decimal(str(n or 0))*100).quantize(decimal.Decimal('1'),rounding=decimal.ROUND_HALF_UP))
records=[];controls=[];issues=[]
for month,name in enumerate(months,1):
 s=w[name]; ins=collections.Counter(); outs=collections.Counter();count=0
 for row in s.iter_rows(min_row=16,max_col=11):
  d,desc,code,vi,vo,inc,vehicle,contract,exp,vehicle_out=[c.value for c in row[1:11]]
  if not isinstance(d,datetime.datetime) or not (isinstance(vi,(int,float)) and vi or isinstance(vo,(int,float)) and vo):continue
  assert code in (1,3,4),(name,row[0].row,code)
  assert not (vi and vo),(name,row[0].row)
  account='Efectivo' if code==1 else 'Bancos';a,b=cents(vi),cents(vo)
  ins[account]+=a;outs[account]+=b;count+=1
  category=str((inc if a else exp) or '').strip().upper()
  rec={'id':f'LAT-2026-{month:02}-{row[0].row:04}', 'date':d.date().isoformat(),'description':str(desc or '[Sin concepto en el Excel]'),'account':account,'in':a,'out':b,'category':category or 'POR CLASIFICAR','vehicle':str((vehicle if a else vehicle_out) or ''),'reference':str(contract or ''),'source':name+'!B'+str(row[0].row)+':K'+str(row[0].row),'source_code':code}
  records.append(rec)
  if not category or not desc:issues.append({'source':rec['source'],'issue':'Falta categoría o concepto; conservar y clasificar.'})
 controls.append({'month':f'2026-{month:02}','count':count,'Efectivo':cents(s['N17'].value),'Bancos':cents(s['N19'].value),'total':cents(s['N6'].value),'in':dict(ins),'out':dict(outs),'source':name+'!N17,N19,N6'})
operational=[]
for s in w:
 if not s.title.startswith('UTOPER'):continue
 result={'sheet':s.title,'values':{}}
 for row in s:
  for c in row:
   if c.column<8 or not isinstance(c.value,str):continue
   label=c.value.strip().upper();value=s.cell(c.row,c.column+1).value
   if label in ['INGRESOS','GASTOS','GASTOS FIJOS','GASTOS VARIABLES','GANANCIA'] and isinstance(value,(float,int)):
    result['values'][label]={'cents':cents(value),'cell':s.cell(c.row,c.column+1).coordinate,'formula':f[s.title].cell(c.row,c.column+1).value}
 operational.append(result)
payload={'schema':1,'source_name':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'branch_name':'Latacunga','opening_date':'2026-01-01','opening':{'Efectivo':10305,'Bancos':286332},'records':records,'controls':controls,'operational_reference':operational,'issues':issues}
(out/'LAT_2026_importacion.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2))
print(json.dumps({'rows':len(records),'issues':len(issues),'controls':controls},ensure_ascii=False))
