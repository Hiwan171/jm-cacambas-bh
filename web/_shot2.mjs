import { chromium } from 'playwright';
const [,, name, out] = process.argv;
const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p = await b.newPage({viewport:{width:1600,height:900}});
p.on('console',m=>console.log(m.text())); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:4500/_glb/${name}`);
await p.waitForFunction(()=>document.title==='done',null,{timeout:120000});
await p.screenshot({path:out}); await b.close();
