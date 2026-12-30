// Private in-memory cache: never persisted; no authorization or write result cached.
export function createReadCache({ttl=15000,limit=10,clock=()=>Date.now()}={}){
 const items=new Map();let generation=0;
 function clear(){generation++;items.clear();}
 function get(key,load){const now=clock(),old=items.get(key);if(old&&(old.pending||old.until>now))return old.promise;items.delete(key);const g=generation,entry={pending:true,until:0,promise:null};entry.promise=Promise.resolve().then(load).then(value=>{if(g===generation&&items.get(key)===entry){entry.pending=false;entry.until=clock()+ttl;}return value;},err=>{if(items.get(key)===entry)items.delete(key);throw err;});items.set(key,entry);while(items.size>limit)items.delete(items.keys().next().value);return entry.promise;}
 function seed(key,value){items.set(key,{pending:false,until:clock()+ttl,promise:Promise.resolve(value)});while(items.size>limit)items.delete(items.keys().next().value);}
 return {get,clear,seed};
}
