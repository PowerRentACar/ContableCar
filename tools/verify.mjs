import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import vm from 'node:vm';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
assert.equal(fs.readFileSync(path.join(root,'apps-script/Ledger.gs'),'utf8'),fs.readFileSync(path.join(root,'site/ledger.js'),'utf8'),'Ledger.gs and site/ledger.js differ');
for(const file of fs.readdirSync(path.join(root,'apps-script')).filter(n=>n.endsWith('.gs')))new vm.Script(fs.readFileSync(path.join(root,'apps-script',file),'utf8'),{filename:file});
JSON.parse(fs.readFileSync(path.join(root,'apps-script/appsscript.json')));
const publicFiles=fs.readdirSync(path.join(root,'site'));assert(!publicFiles.some(n=>/\.xlsx$|importacion|historico_privado/i.test(n)),'Private data in site');
for(const file of ['app.js','auth.js','transport.js','ledger.js','config.js','style.css'])assert(publicFiles.includes(file));
console.log('Validación de sintaxis, recursos y separación de datos: correcta.');
