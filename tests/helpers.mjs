import vm from 'node:vm';import fs from 'node:fs';import crypto from 'node:crypto';
export const credential={salt:'12'.repeat(16),iterations:600000,secret:'ab'.repeat(32)};
export function runtime(){
 const tables={},properties={},metrics={reads:{},opens:0};
 class Sheet{constructor(name){this.name=name;this.rows=[];}getLastRow(){return this.rows.length;}getRange(row,col,n=1,m=1){return{getValues:()=>{metrics.reads[this.name]=(metrics.reads[this.name]||0)+1;return Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>this.rows[row-1+i]?.[col-1+j]??''));},setValues:vals=>{if(vals.length!==n||vals.some(r=>r.length!==m))throw Error('Range dimensions');for(let i=0;i<n;i++){this.rows[row-1+i]||=[];for(let j=0;j<m;j++)this.rows[row-1+i][col-1+j]=vals[i][j];}return this.getRange(row,col,n,m);},setValue:v=>{this.rows[row-1]||=[];this.rows[row-1][col-1]=v;},setBackground(){return this;},setFontColor(){return this;},setFontWeight(){return this;},setNumberFormat(){return this;}};}setFrozenRows(){}hideColumns(){}autoResizeColumns(){}clearContents(){this.rows=[];}getSheetId(){return 1;}}
 const book={getSheetByName:n=>tables[n],insertSheet:n=>tables[n]=new Sheet(n),getId:()=> 'book',getUrl:()=> 'https://docs.google.com/spreadsheets/d/book/edit',setSpreadsheetTimeZone(){}};
 const ctx=vm.createContext({console:{log(){},error(){}},Date,JSON,Object,Array,Set,Map,Number,String,Math,Error,encodeURIComponent,
 Utilities:{base64Decode:s=>[...Buffer.from(s,'base64')],formatDate:(d)=>d.toISOString().slice(0,16),getUuid:()=>crypto.randomUUID(),computeHmacSha256Signature:(s,k)=>[...crypto.createHmac('sha256',k).update(s).digest()],computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties[k]??null,setProperty:(k,v)=>{properties[k]=v;},getProperties:()=>({...properties}),deleteProperty:k=>delete properties[k]})},
 SpreadsheetApp:{openById:()=>{metrics.opens++;return book;},create:()=>book,flush(){}},
 LockService:{getScriptLock:()=>({tryLock:()=>true,waitLock(){},hasLock:()=>true,releaseLock(){}})},
 ContentService:{createTextOutput:s=>({setMimeType(){return this;},getContent:()=>s}),MimeType:{JSON:'json'}},
 UrlFetchApp:{fetch:()=>{throw new Error('External service calls are forbidden');}}
 });
 for(const name of ['Ledger','Code','Auth','Reports','Operations'])vm.runInContext(fs.readFileSync(new URL('../apps-script/'+name+'.gs',import.meta.url),'utf8'),ctx,{filename:name+'.gs'});
 properties.ADMIN_EMAIL='admin@test.invalid';properties.ADMIN_CREDENTIAL=JSON.stringify(credential);ctx.setup();
 return {ctx,tables,properties,book,metrics,ledger:ctx.Ledger,admin:ctx.all_('Usuarios')[0],branches:ctx.all_('Sucursales')};
}
export const plain=x=>JSON.parse(JSON.stringify(x));
