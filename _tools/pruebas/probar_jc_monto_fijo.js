/* MONTO FIJO POR COMENSAL EN «LA CUENTA DE LA JUNTADA» (1/12/2026, 969). Tadeo, sobre el asado del vie 27/11: «que las chicas
 * paguen 20.000 y todo el restante lo dividimos entre los chicos».
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8165/app.html] [ANCHO=393] [WEBKIT=1] [OUT=<dir>]
 *   node _tools/pruebas/probar_jc_monto_fijo.js
 *
 * El caso real armado SOLO en la página (nada a la base): un Home sin cobrar con Maleu $103.202, 7 personas (Tadeo, Simon,
 * Juan Cruz, José, Josefina, Tati, Sofía) y Tati puso $60.000 de verduras. Las dos lecturas/escrituras de la juntada
 * (juntada_pantalla, juntada_persona_directo) las contesta la prueba como lo haría la base con la 969.
 * Con el dedo: 7 · $23.315 → «le toca» de Josefina, Tati y Sofía a $20.000 → «3 con monto fijo · el resto $25.801», los
 * siete suman $163.202, Tati «le deben $40.000», la marca «fijo» con la cruz; fijar a uno más de lo que entra no sale; la cruz
 * vuelve a partes iguales; «Mandar la cuenta» dice los fijos y el resto.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 768 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[]; window.__share=null;
  try{ navigator.canShare=function(){return true;}; navigator.share=function(d){ window.__share=d; return Promise.resolve(); }; }catch(e){}
  window.__JNT={ok:true,ck:'g:x',titulo:'',nota:'',pedidos:[],gastos:[{id:1,quien:'Tati',que:'Verduras',monto:60000,ts:'2026-11-27 20:00'}],
    integrantes:['Simon Zappella','Juan Cruz Bottcher','José','Josefina Del Bono','Tati','Sofía'].map(function(n){return {nombre:n,tel:'',mas:0,pago:false,pagoPor:'',fijo:null};})};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    var b={};try{b=JSON.parse(String(x&&x.body||'{}'));}catch(e){}
    var ok=function(d){return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));};
    if(r&&r[1]==='juntada_pantalla')return ok(window.__JNT);
    if(r&&r[1]==='juntada_persona_directo'){ var p=b.p||b; window.__posts.push({rpc:r[1],b:p});
      if(p.op==='fijo'){ var k=String(p.nombre||''), it=window.__JNT.integrantes.filter(function(y){return y.nombre===k;})[0];
        if(!it){ it={nombre:k,tel:'',mas:0,pago:false,pagoPor:'',fijo:null}; window.__JNT.integrantes.unshift(it); }
        it.fijo=p.monto===''?null:Math.round(Number(p.monto)); }
      return ok(window.__JNT); }
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$/.test(r[1]))){
      window.__posts.push({rpc:r?r[1]:s,b:b}); return ok({ok:false,err:'cortado por la prueba'});}
    return f.apply(this,arguments);};})();`;
const foto = async (pg, nom) => { await pg.waitForTimeout(350); const f = path.join(OUT, nom + '_' + W + '.png'); await pg.screenshot({ path: f }); console.log('       ' + f); };
const num = (t) => Number(String(t || '').replace(/[^\d]/g, '')) || 0;

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = process.env.WEBKIT ? await pw.webkit.launch() : await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (sel) => { const l = pg.locator(sel).first(); await l.scrollIntoViewIfNeeded(); if (W < 800) await l.tap(); else await l.click(); await pg.waitForTimeout(500); };
  const leer = () => pg.evaluate(() => {
    const r1 = (document.querySelector('#jcOv .jc-r1') || {}).textContent || '', ex = (document.querySelector('#jcOv .jc-excede') || {}).textContent || '';
    const filas = [].map.call(document.querySelectorAll('#jcOv .jc-f'), (f) => ({ n: (f.querySelector('.jc-n b') || {}).textContent, toca: ((f.querySelector('.jc-toca') || { getAttribute: () => '' }).getAttribute('data-toca')) || '', tocaTxt: (f.querySelector('.jc-toca') || {}).textContent || '',
      fijo: !!f.querySelector('.jc-fijo'), der: (f.querySelector('.jc-der') || {}).textContent || '' }));
    return { r1, ex, filas };
  });
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.jcAbrir === 'function' && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    const k = await pg.evaluate(() => { const p = D.pedidos.filter((x) => x.h === 'Home' && x.ep !== 'Cobrado' && x.es !== 'Cancelado' && !/prueba/i.test(x.c || '')).slice(-1)[0];
      p.grp = 'Sí'; p.c = 'Tadeo Ustariz'; p.$ = 103202; p.vn = true; p.pef = 0; p.ptr = 0;   /* SOLO en la página */
      return [p.h, String(p.n)]; });
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k);
    await pg.waitForFunction(() => /persona/.test((document.querySelector('#jcOv .jc-r1') || {}).textContent || ''), null, { timeout: 20000 });
    let v = await leer();
    chk('arranca en partes iguales: «' + v.r1 + '»', /^7 personas · \$23\.315 cada uno$/.test(v.r1.trim()), v);
    await foto(pg, 'jc_fijo_0');
    for (const nm of ['Josefina Del Bono', 'Tati', 'Sofía']) {
      await tocar('#jcOv .jc-toca[data-n="' + nm + '"]');
      await pg.waitForSelector('#jcOv .jc-fijo-ed input', { timeout: 5000 });
      await pg.locator('#jcOv .jc-fijo-ed input').fill('20000');
      if (nm === 'Josefina Del Bono') await foto(pg, 'jc_fijo_campo');
      await tocar('#jcOv .jc-fijo-ed .jc-btn');
      await pg.waitForFunction((nm) => !document.querySelector('#jcOv .jc-fijo-ed') && [].some.call(document.querySelectorAll('#jcOv .jc-f'), (f) => (f.querySelector('.jc-n b') || {}).textContent === nm && f.querySelector('.jc-fijo')), nm, { timeout: 8000 }).catch(() => {});
    }
    v = await leer();
    const tocas = v.filas.map((f) => num(f.toca)), suma = tocas.reduce((a, x) => a + x, 0);
    chk('«' + v.r1 + '»', /^7 personas · 3 con monto fijo · el resto \$25\.801 cada uno$/.test(v.r1.trim()), v.r1);
    chk('los siete suman $163.202 (' + tocas.join(' + ') + ')', suma === 163202, tocas);
    const lib = v.filas.filter((f) => !f.fijo).map((f) => num(f.toca)).sort();
    chk('los cuatro sin fijo pagan $25.800 o $25.801 (' + lib.join(', ') + ')', lib.length === 4 && lib.every((x) => x === 25800 || x === 25801), lib);
    const tati = v.filas.find((f) => f.n === 'Tati');
    chk('Tati: le toca $20.000, con la marca «fijo», y le deben $40.000', tati && num(tati.toca) === 20000 && /\$20\.000/.test(tati.tocaTxt) && tati.fijo && /le deben \$40\.000/.test(tati.der), tati);
    const ps = await pg.evaluate(() => window.__posts.filter((x) => x.rpc === 'juntada_persona_directo'));
    chk('se guardaron 3 montos fijos en la base (op fijo, $20.000)', ps.length === 3 && ps.every((x) => x.b.op === 'fijo' && String(x.b.monto) === '20000'), ps);
    const dif = v.filas.filter((f) => !f.fijo && num(f.tocaTxt) !== num(f.der));
    chk('«le toca» dice lo mismo que el monto de la derecha en los que no tienen fijo', dif.length === 0, dif);
    await foto(pg, 'jc_fijo_3');
    // Uno que se pasa: Tadeo a $200.000.
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv .jc-toca[data-n="Tadeo Ustariz"]');
    await pg.locator('#jcOv .jc-fijo-ed input').fill('200000');
    await tocar('#jcOv .jc-fijo-ed .jc-btn');
    const toast = await pg.evaluate(() => { const t = document.getElementById('toast') || document.querySelector('.toast'); return t ? t.textContent : ''; });
    chk('fijar más de lo que entra no se guarda y lo dice («' + toast.slice(0, 80) + '»)', (await pg.evaluate(() => window.__posts.length)) === 0 && /no alcanza|total/.test(toast), toast);
    await tocar('#jcOv .jc-fijo-no');
    // «Mandar la cuenta»: el texto.
    await pg.evaluate((k) => { if (typeof jcCerrar === 'function') jcCerrar(); window.comMandarCuenta(k[0], k[1]); }, k);
    await pg.waitForTimeout(800);
    const txt = await pg.evaluate(() => (window.__share && window.__share.text) || '');
    console.log('       texto:\n         ' + txt.replace(/\n/g, '\n         '));
    chk('«Mandar la cuenta» dice los tres fijos y el resto', /Son 7:/.test(txt) && (txt.match(/\$20\.000/g) || []).length >= 3 && /el resto, \$25\.801 cada uno/.test(txt), txt);
    // La cruz: Sofía vuelve a partes iguales.
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k); await pg.waitForTimeout(800);
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv .jc-fijo-x[data-n="Sofía"]');
    await pg.waitForTimeout(800);
    v = await leer();
    const ps2 = await pg.evaluate(() => window.__posts);
    chk('la cruz de Sofía manda monto vacío y quedan 2 fijos (' + v.r1 + ')', ps2.length === 1 && ps2[0].b.monto === '' && /2 con monto fijo/.test(v.r1) && v.filas.map((f) => num(f.toca)).reduce((a, x) => a + x, 0) === 163202, { ps2, r1: v.r1 });
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
