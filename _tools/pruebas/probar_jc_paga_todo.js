/* «PAGA TODO» Y «VOLVER A PARTES IGUALES» EN LA JUNTADA (8/12/2026). Hecha sobre probar_jc_monto_fijo.js (969).
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=…/app.html] [ANCHO=390] node _tools/pruebas/probar_jc_paga_todo.js
 * Mismo caso armado solo en la página (7 personas, Maleu $103.202 + $60.000 de verduras de Tati). Con el dedo: Simon «Paga
 * todo» → le toca el total, los otros seis $0 con «fijo», Tati «le deben $60.000»; «Volver a partes iguales» → $23.315 cada uno.
 * ---- lo de abajo es la cabecera original de la 969 ---- */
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
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 768 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(m){(window.__conf=window.__conf||[]).push(m);return true;}; window.__posts=[]; window.__share=null;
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
    chk('arranca en partes iguales, sin «Volver a partes iguales»: «' + v.r1 + '»', /^7 personas · \$23\.315 cada uno$/.test(v.r1.trim()) && !(await pg.$('#jcOv .jc-iguales')), v.r1);
    await tocar('#jcOv .jc-toca[data-n="Simon Zappella"]');
    await pg.waitForSelector('#jcOv .jc-fijo-ed', { timeout: 5000 });
    const btns = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-fijo-q button'), (b) => { const r = b.getBoundingClientRect(); return { t: b.textContent, w: r.width, h: r.height, x: r.x, r: r.right }; }));
    chk('los tres atajos a la vista: ' + btns.map((b) => b.t).join(' · '), btns.map((b) => b.t).join('|') === 'No paga|Pone lo que falta|Paga todo', btns);
    chk('caben en ' + W + ' px y se tocan (≥40 px de alto)', btns.every((b) => b.h >= 40 && b.r <= W && b.x >= 0), btns);
    await foto(pg, 'jc_paga_todo_0');
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv .jc-fijo-q button:nth-child(3)');
    await pg.waitForFunction(() => /6 con monto fijo/.test((document.querySelector('#jcOv .jc-r1') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    v = await leer();
    const simon = v.filas.find((f) => f.n === 'Simon Zappella'), otros = v.filas.filter((f) => f.n !== 'Simon Zappella');
    chk('Simon paga todo: le toca $163.202 y queda sin «fijo» (' + (simon && simon.tocaTxt) + ')', simon && num(simon.toca) === 163202 && !simon.fijo, simon);
    chk('los otros seis: $0 con «fijo»', otros.length === 6 && otros.every((f) => num(f.toca) === 0 && f.fijo), otros.map((f) => [f.n, f.toca, f.fijo]));
    const tati = v.filas.find((f) => f.n === 'Tati');
    chk('Tati puso las verduras: le deben $60.000', tati && /le deben \$60\.000/.test(tati.der), tati);
    chk('«' + v.r1 + '»', /^7 personas · 6 con monto fijo · el resto, \$163\.202, lo pone Simon$/.test(v.r1.trim()), v.r1);
    const ps = await pg.evaluate(() => window.__posts.filter((x) => x.rpc === 'juntada_persona_directo'));
    chk('6 fijos a $0 guardados en la base, ninguno para Simon', ps.length === 6 && ps.every((x) => x.b.op === 'fijo' && String(x.b.monto) === '0' && x.b.nombre !== 'Simon Zappella'), ps.map((x) => x.b));
    const ig = await pg.$('#jcOv .jc-iguales');
    chk('aparece «Volver a partes iguales»', !!ig);
    await foto(pg, 'jc_paga_todo_1');
    await pg.evaluate((k) => { if (typeof jcCerrar === 'function') jcCerrar(); window.__share = null; window.comMandarCuenta(k[0], k[1]); }, k);
    await pg.waitForTimeout(800);
    const txt = await pg.evaluate(() => (window.__share && window.__share.text) || '');
    console.log('       texto:\n         ' + txt.replace(/\n/g, '\n         '));
    chk('«Mandar la cuenta»: seis «no paga» y «Simon, el resto: $163.202»', (txt.match(/ no paga/g) || []).length === 6 && /Simon[^\n]*, el resto: \$163\.202/.test(txt) && !/cada uno/.test(txt), txt);
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k); await pg.waitForTimeout(800);
    // Paga todo con alguien que ya tenía fijo: Simon de nuevo no manda nada.
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv .jc-iguales');
    await pg.waitForFunction(() => /\$23\.315 cada uno$/.test(((document.querySelector('#jcOv .jc-r1') || {}).textContent || '').trim()), null, { timeout: 10000 }).catch(() => {});
    v = await leer();
    const ps2 = await pg.evaluate(() => window.__posts.filter((x) => x.rpc === 'juntada_persona_directo'));
    chk('«Volver a partes iguales»: 6 montos vacíos y vuelve a «' + v.r1 + '»', ps2.length === 6 && ps2.every((x) => x.b.monto === '') && /^7 personas · \$23\.315 cada uno$/.test(v.r1.trim()) && v.filas.every((f) => !f.fijo), { ps2: ps2.length, r1: v.r1 });
    chk('y el botón se va', !(await pg.$('#jcOv .jc-iguales')));
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
