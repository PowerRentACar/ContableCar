import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
assert.equal(fs.readFileSync(path.join(root,'apps-script/Ledger.gs'),'utf8'),fs.readFileSync(path.join(root,'site/ledger.js'),'utf8'),'Ledger.gs and site/ledger.js differ');
for(const file of fs.readdirSync(path.join(root,'apps-script')).filter(n=>n.endsWith('.gs')))new vm.Script(fs.readFileSync(path.join(root,'apps-script',file),'utf8'),{filename:file});
const manifest=JSON.parse(fs.readFileSync(path.join(root,'apps-script/appsscript.json')));
assert.deepEqual(manifest.oauthScopes,['https://www.googleapis.com/auth/spreadsheets']);
assert.deepEqual(manifest.dependencies,{});
for(const dir of ['site','apps-script'])for(const file of fs.readdirSync(path.join(root,dir))){const source=fs.readFileSync(path.join(root,dir,file),'utf8');assert(!/firebase|gstatic|fonts\.googleapis|DocumentApp|DriveApp|UrlFetchApp|https:\/\/[^\s]+cdn/i.test(source),'External dependency in '+dir+'/'+file);}
const config=fs.readFileSync(path.join(root,'site/config.js'),'utf8');assert(!/apiKey|password|credential/.test(config));
const publicFiles=fs.readdirSync(path.join(root,'site'));assert(!publicFiles.some(n=>/\.xlsx$|importacion|historico_privado/i.test(n)),'Private data in site');
for(const file of ['app.js','auth.js','transport.js','ledger.js','config.js','style.css'])assert(publicFiles.includes(file));
const generator=fs.readFileSync(path.join(root,'site/crear-acceso.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(generator);
const sharedAuth=fs.readFileSync(path.join(root,'site/auth.js'),'utf8').split('export async function loginWithPassword')[0].replaceAll('export ','');
assert(generator.startsWith(sharedAuth),'Credential generator diverged from production derivation');
console.log('Validación de sintaxis, recursos y separación de datos: correcta.');
