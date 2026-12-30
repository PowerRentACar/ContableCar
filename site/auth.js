// Browser-native Web Crypto. No external SDK or authentication provider.
export const ITERATIONS=600000;
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
export async function deriveSecret(password,salt){
  if(!globalThis.crypto?.subtle)throw new Error('Abre la página mediante HTTPS o localhost.');
  if(typeof password!=='string'||password.length<1||password.length>128)throw new Error('Contraseña inválida.');
  if(!/^[a-f0-9]{32}$/.test(salt))throw new Error('Parámetros de acceso inválidos.');
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password.normalize('NFC')),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:ITERATIONS,hash:'SHA-256'},key,256));
}
export async function createCredential(password,confirmation){
  if(typeof password!=='string'||password.length<12||password.length>128)throw new Error('Usa una contraseña propia del sistema de 12 a 128 caracteres.');
  if(password!==confirmation)throw new Error('Las contraseñas no coinciden.');
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  return {salt,iterations:ITERATIONS,secret:await deriveSecret(password,salt)};
}
export async function loginWithPassword(api,email,password,overview){
  const p=await api('auth/params',{method:'POST',data:{email}});
  if(p.iterations!==ITERATIONS)throw new Error('Actualiza la página para usar la versión actual del acceso.');
  return api('login',{method:'POST',data:{email,secret:await deriveSecret(password,p.salt),...(overview?{overview}:{})}});
}
