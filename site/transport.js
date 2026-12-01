export async function request(config,token,path,{method='GET',data={},key}={},fetcher=fetch){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.appsScriptUrl||''))throw new Error('Completa appsScriptUrl en config.js con la URL /exec de Apps Script.');
  let response;try{response=await fetcher(config.appsScriptUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({path,method,data,token:token||'',key}),redirect:'follow',credentials:'omit',cache:'no-store'});}catch(_){const e=new Error('No se pudo confirmar la operación. Reintenta sin cambiar el formulario; se conservará la misma clave para evitar duplicados.');e.uncertain=true;throw e;}
  let result;try{result=await response.json();}catch(_){const e=new Error('Respuesta no válida. Comprueba URL /exec y permisos. Si estabas guardando, reintenta el mismo formulario.');e.uncertain=true;throw e;}
  if(!response.ok||result.ok!==true){const e=new Error(result.error||'Error al completar la operación.');e.status=result.status||response.status;throw e;}return result.data;
}
