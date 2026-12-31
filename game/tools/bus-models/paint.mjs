import { createRequire } from 'node:module';import fs from 'fs';
const { chromium } = createRequire('/')('/opt/node22/lib/node_modules/playwright');
const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
fs.mkdirSync(process.argv[2],{recursive:true});
for(const k of['brt','city']){await p.goto(new URL('paint.html',import.meta.url).href+'?k='+k);await p.waitForFunction(()=>window.done,null,{timeout:20000});
const u=await p.evaluate(()=>document.getElementById('c').toDataURL('image/png'));fs.writeFileSync(process.argv[2]+'/'+k+'.png',Buffer.from(u.split(',')[1],'base64'))}
await b.close();
