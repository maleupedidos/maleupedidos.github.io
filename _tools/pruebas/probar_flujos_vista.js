// Flujos: cámara estable, cajas hermanas e hijas y alto del ERP. Todas las lecturas y escrituras se simulan en memoria; ninguna llega a la base.
const fs=require('fs'), assert=require('assert');
const pw=require(process.env.PW || require('child_process').execFileSync(process.execPath,[require('path').join(__dirname,'../pw_buscar.js')],{encoding:'utf8'}).trim());
const root=require('path').resolve(__dirname,'../../..').replaceAll('\\','/');
(async()=>{
 const br=await pw.chromium.launch();const page=await br.newPage({viewport:{width:1440,height:900}});
 let flow={id:'prueba',titulo:'Canales de prueba',tipo:'mapa',preguntas:[],arreglos:[],pasos:[{id:'raiz',titulo:'Representantes',pos:{x:0,y:0},siguientes:[{a:'lou'}]},{id:'lou',titulo:'Lourdes Thomas',pos:{x:0,y:300},siguientes:[]},{id:'fondo',titulo:'Fin',pos:{x:800,y:1400},siguientes:[]}]};
 const panel=fs.readFileSync(root+'/maleupedidos.github.io/_src/panel.src.html','utf8');
 const styles=[...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m=>m[0]).join('');
 const wrapper='<!doctype html><html><head>'+styles+'</head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div><script>let f='+JSON.stringify(flow)+';window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{...f,mtime:"1"}];if(fn==="flujo_pantalla")return {ok:true,flujo:f};if(fn==="flujo_guardar_directo"){f=p.datos;return {ok:true}}throw Error(fn)}</script></body></html>';
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.endsWith('mermaid.min.js'))return r.fulfill({path:root+'/flujos/node_modules/mermaid/dist/mermaid.min.js',contentType:'text/javascript'});if(u.pathname==='/')return r.fulfill({body:wrapper,contentType:'text/html'});if(u.pathname==='/flujos.html')return r.fulfill({path:root+'/maleupedidos.github.io/flujos.html',contentType:'text/html'});return r.abort();});
 await page.goto('http://flujos.test/#prueba');const d=page.frameLocator('#flujosFrame');await d.locator('[data-caja="lou"]').waitFor();const fr=page.frames().find(f=>f.url().includes('flujos.html'));await page.waitForTimeout(500);
 await fr.evaluate(()=>{S.zoom=.7;S.zoomAuto=false;aplicarZoom();seleccionar('lou');document.querySelector('#cuerpo').scrollTop+=140;});await page.waitForTimeout(400);
 const state=()=>fr.evaluate(()=>{let r=document.querySelector('[data-caja="lou"]').getBoundingClientRect();return {x:r.x,y:r.y,z:S.zoom,scroll:document.querySelector('#cuerpo').scrollTop,h:innerHeight,doc:document.documentElement.scrollHeight};});
 const before=await state();console.log('BEFORE',before);
 await fr.locator('[data-caja="lou"]').hover();await page.waitForTimeout(150);await fr.locator('[data-caja-par="lou"]').click();await page.waitForTimeout(500);
 const after=await state();console.log('AFTER',after);assert(Math.abs(before.x-after.x)<2&&Math.abs(before.y-after.y)<2,'camera jumped');assert.equal(before.z,after.z);assert(after.doc<=after.h,'outer overflow');
 let result=await fr.evaluate(()=>{const p=S.f.pasos.find(p=>p.id===S.sel);return {p,parent:S.f.pasos.find(p=>p.id==='raiz')};});assert.equal(result.p.pos.y,300);assert(result.parent.siguientes.some(a=>a.a===result.p.id));console.log('PASS sibling position, parent and camera');
 await fr.locator('[data-caja="lou"]').hover();await page.waitForTimeout(150);await fr.locator('[data-caja-hija="lou"]').click();await page.waitForTimeout(400);const child=await fr.evaluate(()=>({p:S.f.pasos.find(p=>p.id===S.sel),lou:S.f.pasos.find(p=>p.id==='lou')}));assert(child.p.pos.y>300);assert(child.lou.siguientes.some(a=>a.a===child.p.id));const afterChild=await state();assert(Math.abs(before.y-afterChild.y)<2);console.log('PASS child and camera');if(process.env.OUT)await page.screenshot({path:process.env.OUT+'/flujos_vista_hija.png'});
 // (7/12) Cada caja nueva es su propio paso de deshacer (antes, hermana e hija seguidas se deshacían juntas).
 const nAntes=await fr.evaluate(()=>S.f.pasos.length);await fr.evaluate(()=>{document.activeElement.blur();deshacer(false)});await page.waitForTimeout(300);assert.equal(await fr.evaluate(()=>S.f.pasos.length),nAntes-1);console.log('PASS undo');
 await fr.evaluate(()=>deshacer(true));await page.waitForTimeout(300);assert.equal(await fr.evaluate(()=>S.f.pasos.length),nAntes);console.log('PASS redo');
 await fr.evaluate(()=>{plegar('der',true);});await page.waitForTimeout(400);
 const folded=await state();await fr.locator('[data-caja="lou"]').hover();await page.waitForTimeout(150);await fr.locator('[data-caja-par="lou"]').click();await page.waitForTimeout(500);const unfolded=await state();assert(Math.abs(folded.x-unfolded.x)<2&&Math.abs(folded.y-unfolded.y)<2,'opening editor moved camera');console.log('PASS closed editor');
 for(const size of [{width:1440,height:900},{width:1366,height:768}]){await page.setViewportSize(size);await page.waitForTimeout(300);const layout=await page.evaluate(()=>{const f=document.querySelector('#flujosFrame').getBoundingClientRect();return {doc:document.documentElement.scrollHeight,h:innerHeight,bottom:f.bottom}});assert(layout.doc<=layout.h&&layout.bottom<=layout.h-22,JSON.stringify(layout));console.log('PASS ERP fit',size,layout);}
 if(process.env.FOTO)await page.screenshot({path:process.env.FOTO});
 assert.equal(errs.length,0,errs.join('\n'));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});

