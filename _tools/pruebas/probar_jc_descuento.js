/* «MALEU LO PONE DE DESCUENTO» EN EL PAGO DE UNA JUNTADA (1/12/2026, 982). Tadeo 16:01, sobre el Asado (Home #2614): «no
 * tengo la opción de aceptar ese descuento por ese pago… es como que maleu pierda 3mil pesos y pico».
 *
 *   PW=<playwright-core> SES_ADMIN=<sesion.json> [BASE=http://localhost:8165/app.html] [ANCHO=393|1350] [OUT=<dir>]
 *   node _tools/pruebas/probar_jc_descuento.js
 *
 * La juntada real PED (Home #2614, el Asado: $103.202 sin cobrar) en Ruta › COBRANZA, sin escribir nada: la lista de
 * personas la contesta la prueba. Tadeo (pidió), Ana y Bea tienen fijo $25.000; Fede paga «el resto», $28.202. Las lecturas de la juntada y del cobro, y el cobrar_parcial_directo, los
 * contesta la prueba como la base con la 982.
 * Con el dedo, desde la ficha («Marcar pagó» → prompt):
 *   1. Fede pagó $25.000 → hoja con DOS opciones y ninguna elegida → Cancelar: no sale nada.
 *   2. Ana pagó $20.000 → «Queda debiendo $5.000» → cobro de $20.000 SIN descuento; Ana sigue con «Falta $5.000».
 *   3. Fede pagó $25.000 → «Maleu lo pone de descuento» → cobro de $25.000 con descuentoAceptado 3202.
 *      La base contesta (total del pedido $100.000 y el pago con descuento $3.202): Fede queda al día, «+ $3.202 de
 *      descuento de Maleu»; a Bea y Tadeo les sigue tocando $25.000; el total de la juntada sigue en $103.202 (no baja la
 *      parte de nadie); «Mandar la cuenta» lo dice.
 *   4. «Pagó» de Fede (deshacer): el aviso dice que el descuento también sale.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const PN = String(process.env.PED || 'Home:2614').split(':')[1];
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 768 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.__confirms=[]; window.confirm=function(t){ window.__confirms.push(String(t)); return false; };
  window.__prompt=null; window.__pv=[]; window.prompt=function(t,v){ window.__pv.push({t:String(t),v:String(v)}); return window.__prompt; };
  window.__posts=[]; window.__share=null;
  try{ navigator.canShare=function(){return true;}; navigator.share=function(d){ window.__share=d; return Promise.resolve(); }; }catch(e){}
  window.__JNT={ok:true,ck:'g:x',titulo:'',nota:'',pedidos:[],gastos:[],
    integrantes:[['Ana Prueba',25000],['Bea Prueba',25000],['Tadeo Ustariz',25000],['Fede Prueba',null]].map(function(a){return {nombre:a[0],tel:'',mas:0,pago:false,pagoPor:'',fijo:a[1]};})};
  window.__PCP={ok:true,total:103202,ef:0,tr:0,medio:'',propina:0,pagos:[]};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    var b={};try{b=JSON.parse(String(x&&x.body||'{}'));}catch(e){}
    var ok=function(d){return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));};
    if(r&&r[1]==='juntada_pantalla')return ok(window.__JNT);
    if(r&&r[1]==='pedido_cobro_pantalla'&&window.__pedK&&String((b.p||b).n)===window.__pedK)return ok(window.__PCP);
    if(r&&r[1]==='cobro_parcial_deshacer_directo'&&(b.p||b).action==='probar')return ok({ok:false,directo:true,motivo:'datos',existe:true});
    if(r&&r[1]==='cobrar_parcial_directo'){ var p=b.p||b; window.__posts.push({rpc:r[1],b:p});
      /* Como la 982: el pago entra; si trae descuento, el total del pedido baja y el pago dice su descuento. */
      var dac=Math.round(Number(p.descuentoAceptado)||0);
      window.__PCP.pagos.push({fecha:'01/12 17:00',monto:Number(p.monto),propina:0,forma:'Transferencia',cuenta:'galicia',cobro:'Tadeo Ustariz',nota:p.notas,descuento:dac});
      if(dac>0)window.__PCP.total-=dac;
      return ok({ok:true,directo:true,aceptada:true,repetida:false,total:window.__PCP.total,restante:0,cerrado:false,descuento:dac}); }
    /* (988) El descuento suelto, como la base: va a descSueltos a nombre de «para» y baja el total; sacarlo lo devuelve. */
    if(r&&r[1]==='jnt_descuento_directo'){ var q=b.p||b; window.__posts.push({rpc:r[1],b:q}); var L=window.__PCP.descSueltos||[];
      if(q.action==='jntDescuento'){ var dm=Math.round(Number(q.monto)||0); window.__PCP.descSueltos=L.concat([{m:dm,para:q.para,op:q.clientOpId,el:''}]); window.__PCP.total-=dm;
        return ok({ok:true,directo:true,descuento:dm,cerrado:false,op:q.clientOpId}); }
      if(q.action==='jntDescuentoQuitar'){ var zz=L.filter(function(y){return y.op===q.op;})[0]; window.__PCP.descSueltos=L.filter(function(y){return y.op!==q.op;}); if(zz)window.__PCP.total+=zz.m;
        return ok({ok:true,directo:true,descuentoQuitado:zz?zz.m:0}); } }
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
  const tocar = async (sel) => { const l = pg.locator(sel + ' >> visible=true').first(); await l.scrollIntoViewIfNeeded(); if (W < 800) await l.tap(); else await l.click(); await pg.waitForTimeout(500); };
  const CS = '.com-cob[data-com="Home|' + PN + '"]';
  const abrirCob = async () => { await pg.evaluate((cs) => { [].forEach.call(document.querySelectorAll(cs), (c) => { let e = c.parentElement; while (e && e !== document.body) { if (e.tagName === 'DETAILS' && !e.open) e.open = true; e = e.parentElement; } }); [].forEach.call(document.querySelectorAll(cs + ' details.com-desp'), (d) => { if (!d.open) { d.open = true; try { _COM.desp[d.getAttribute('data-id')] = 1; } catch (e) {} } }); const c = [].filter.call(document.querySelectorAll(cs), (x) => x.offsetParent)[0]; if (c) c.scrollIntoView({ block: 'start' }); window.__nCob = document.querySelectorAll(cs).length; }, CS); await pg.waitForTimeout(400); };
  const filasFicha = () => pg.evaluate((cs) => [].map.call(document.querySelectorAll(cs + ' .com-fila'), (f) => f.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /le toca/.test(t)), CS);   /* solo las personas (no «Cobros a cuenta») */
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.jcAbrir === 'function' && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    const k = await pg.evaluate((pn) => { const p = _comPed('Home', pn); if (!p) return null; p.$ = 103202; p.vn = true; p.pef = 0; p.ptr = 0; window._recargarPedidos = function () {};   /* SOLO en la página: el caso no depende de lo que tenga hoy el pedido real (ni de que una recarga lo traiga de vuelta) */
      window.__pedK = String(p.n); delete _FCB[_comK(p)]; return [p.h, String(p.n), Number(p.r) || 0]; }, PN);
    if (!k) throw new Error('no está el pedido Home #' + PN);
    await pg.evaluate(() => { go('ruta'); });
    await pg.waitForFunction(() => typeof switchTab === 'function', null, { timeout: 30000 });
    await pg.waitForTimeout(2000);
    await pg.evaluate(() => { switchTab('cobros'); });
    await pg.waitForFunction((k) => !!document.querySelector('.com-cob[data-com="' + k[0] + '|' + k[1] + '"]'), k, { timeout: 60000 });
    await abrirCob(k);
    await pg.waitForFunction((k) => document.querySelectorAll('.com-cob[data-com="' + k[0] + '|' + k[1] + '"]' + ' button.com-pagar').length >= 4, k, { timeout: 20000 });
    let F = await filasFicha();
    chk('arranca: 4 con «Marcar pagó»; Fede le toca $28.202', F.length === 4 && F.some((t) => /Fede Prueba/.test(t) && /\$28\.202/.test(t)), F);

    // 1. Cancelar: nada sale.
    await pg.evaluate(() => { window.__prompt = '25000'; });
    await tocar('' + CS + ' button.com-pagar[data-n="Fede Prueba"]');
    await pg.waitForSelector('#comDescOv .cd-op', { timeout: 5000 });
    // (8/12/2026, Tadeo 23:00: «tiene que venir precargado con lo que le toca») Sin fijo también arranca con su parte.
    const pvF = await pg.evaluate(() => window.__pv.slice(-1)[0] || null);
    chk('Fede, sin monto fijo: «¿Cuánto le pagó?» arranca con lo que le toca (28202)', !!pvF && /Cuánto le pagó Fede/.test(pvF.t) && pvF.v === '28202' && /Le toca \$28\.202/.test(pvF.t), pvF);
    const hoja = await pg.evaluate(() => { const o = document.getElementById('comDescOv'), r = o.querySelector('.cd-hoja').getBoundingClientRect();
      return { t: o.textContent.replace(/\s+/g, ' ').trim(), ops: [].map.call(o.querySelectorAll('.cd-op'), (b) => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), on: b.getAttribute('aria-pressed') === 'true' || b.classList.contains('on'), h: b.getBoundingClientRect().height })),
        dentro: r.left >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 }; });
    chk('la hoja dice cuánto pagó y cuánto falta: «' + hoja.t.slice(0, 70) + '…»', /Fede pagó \$25\.000/.test(hoja.t) && /Le faltan \$3\.202/.test(hoja.t), hoja.t);
    chk('dos opciones, ninguna elegida', hoja.ops.length === 2 && hoja.ops.every((o) => !o.on) && /Maleu lo pone de descuento/.test(hoja.ops[0].t) && /Queda debiendo \$3\.202/.test(hoja.ops[1].t), hoja.ops);
    chk('se tocan con el dedo (≥ 44 px) y la hoja entra en la pantalla', hoja.ops.every((o) => o.h >= 44) && hoja.dentro, hoja);
    await foto(pg, 'jc_desc_hoja');
    await tocar('#comDescOv [data-v="no"]');
    chk('Cancelar: se cierra y no sale ningún cobro', !(await pg.$('#comDescOv')) && (await pg.evaluate(() => window.__posts.length)) === 0, await pg.evaluate(() => window.__posts));

    // 2. Queda debiendo.
    await pg.evaluate(() => { window.__prompt = '20000'; });
    await tocar('' + CS + ' button.com-pagar[data-n="Ana Prueba"]');
    await pg.waitForSelector('#comDescOv .cd-op', { timeout: 5000 });
    await tocar('#comDescOv [data-v="debe"]'); await pg.waitForTimeout(1200); await abrirCob();
    await pg.waitForFunction(() => window.__posts.length >= 1, null, { timeout: 8000 }).catch(() => {});
    let ps = await pg.evaluate(() => window.__posts);
    chk('«Queda debiendo»: cobro de $20.000 a nombre de Ana, sin descuento', ps.length === 1 && ps[0].rpc === 'cobrar_parcial_directo' && Number(ps[0].b.monto) === 20000 && !('descuentoAceptado' in ps[0].b) && ps[0].b.pagador === 'Ana Prueba', ps);
    await pg.waitForFunction(() => [].some.call(document.querySelectorAll('.com-cob[data-com="Home|' + window.__pedK + '"] .com-fila'), (f) => /Ana Prueba/.test(f.textContent) && /Falta \$5\.000/.test(f.textContent)), null, { timeout: 10000 }).catch(() => {});
    F = await filasFicha();
    chk('Ana sigue con «Falta $5.000»', F.some((t) => /Ana Prueba/.test(t) && /Falta \$5\.000/.test(t)), F);
    // (988) El descuento suelto se ofrece SOLO a quien pagó algo y todavía debe (Ana), con su monto.
    const dscs = await pg.evaluate((cs) => [].map.call(document.querySelectorAll(cs + ' button.com-dsc'), (x) => ({ n: x.getAttribute('data-n'), t: x.textContent.trim(), h: x.getBoundingClientRect().height })), CS);
    chk('Cobranza: «Maleu lo pone de descuento ($5.000)» solo en Ana, y a 44 px', dscs.length === 1 && dscs[0].n === 'Ana Prueba' && /Maleu lo pone de descuento \(\$5\.000\)/.test(dscs[0].t) && dscs[0].h >= 44, dscs);

    // 3. Maleu lo pone de descuento.
    await pg.evaluate(() => { window.__prompt = '25000'; window.__posts = []; });
    await tocar('' + CS + ' button.com-pagar[data-n="Fede Prueba"]');
    await pg.waitForSelector('#comDescOv .cd-op', { timeout: 5000 });
    await tocar('#comDescOv [data-v="desc"]'); await pg.waitForTimeout(1200); await abrirCob();
    await pg.waitForFunction(() => window.__posts.length >= 1, null, { timeout: 8000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    chk('«Maleu lo pone de descuento»: cobro de $25.000 con descuentoAceptado $3.202', ps.length === 1 && Number(ps[0].b.monto) === 25000 && Number(ps[0].b.descuentoAceptado) === 3202 && ps[0].b.notas === 'Juntada: Fede Prueba', ps);
    const toast = await pg.evaluate(() => { const t = document.getElementById('toast') || document.querySelector('.toast'); return t ? t.textContent : ''; });
    chk('el aviso dice el descuento («' + toast.slice(0, 90) + '»)', /Maleu puso \$3\.202 de descuento/.test(toast), toast);
    await pg.waitForFunction(() => [].some.call(document.querySelectorAll('.com-cob[data-com="Home|' + window.__pedK + '"] .com-fila'), (f) => /Fede Prueba/.test(f.textContent) && /descuento de Maleu/.test(f.textContent)), null, { timeout: 10000 }).catch(() => {});
    F = await filasFicha();
    const fede = F.find((t) => /Fede Prueba/.test(t)) || '';
    chk('Cobranza: Fede «Pagó» y «pagó $25.000 + $3.202 de descuento de Maleu», sin «Falta»', /Pagó/.test(fede) && /pagó \$25\.000 \+ \$3\.202 de descuento de Maleu/.test(fede) && !/Falta/.test(fede), fede);
    chk('Cobranza: a Bea y Tadeo les sigue tocando $25.000 y les falta $25.000', ['Bea Prueba', 'Tadeo Ustariz'].every((n) => F.some((t) => t.indexOf(n) === 0 && /le toca \$25\.000/.test(t) && /Falta \$25\.000/.test(t))), F);
    await abrirCob();
    await foto(pg, 'jc_desc_cobranza');

    // La hoja «La cuenta de la juntada», con el pedido ya recargado (la base le bajó el total: $99.999,88).
    await pg.evaluate((k) => { const p = _comPed(k[0], k[1]); if (p) p.$ = 99999.88; jcAbrir(k[0], k[1]); }, k);
    await pg.waitForFunction(() => /persona/.test((document.querySelector('#jcOv .jc-r1') || {}).textContent || ''), null, { timeout: 20000 });
    await pg.waitForTimeout(800);
    const J = await pg.evaluate(() => ({ r1: (document.querySelector('#jcOv .jc-r1') || {}).textContent || '', r2: [].map.call(document.querySelectorAll('#jcOv .jc-r2'), (x) => x.textContent).join(' | '),
      filas: [].map.call(document.querySelectorAll('#jcOv .jc-f'), (f) => ({ n: (f.querySelector('.jc-n b') || {}).textContent, sub: (f.querySelector('.jc-n small') || {}).textContent || '', toca: (f.querySelector('.jc-toca') || { getAttribute: () => '' }).getAttribute('data-toca'), der: (f.querySelector('.jc-der') || {}).textContent || '' })) }));
    chk('hoja: el total sigue en $103.202 («' + J.r2 + '»)', /Total \$103\.202/.test(J.r2), J.r2);
    chk('hoja: «4 personas · 3 con monto fijo · el resto $28.202 cada uno»', /3 con monto fijo · el resto \$28\.202 cada uno/.test(J.r1), J.r1);
    const jf = J.filas.find((f) => f.n === 'Fede Prueba') || {};
    chk('hoja: Fede «al día» y «le pagó $25.000 a Maleu + $3.202 de descuento de Maleu»', /al día/.test(jf.der) && /le pagó \$25\.000 a Maleu \+ \$3\.202 de descuento de Maleu/.test(jf.sub) && num(jf.toca) === 28202, jf);
    const ja = J.filas.find((f) => f.n === 'Ana Prueba') || {};
    chk('hoja: Ana debe $5.000 (no le cambió la parte)', num(ja.toca) === 25000 && num(ja.der) === 5000, ja);
    await foto(pg, 'jc_desc_hoja_cuenta');

    // «Mandar la cuenta».
    await pg.evaluate((k) => { jcCerrar(); window.comMandarCuenta(k[0], k[1]); }, k);
    await pg.waitForTimeout(900);
    const txt = await pg.evaluate(() => (window.__share && window.__share.text) || '');
    console.log('       texto:\n         ' + txt.replace(/\n/g, '\n         '));
    chk('«Mandar la cuenta»: total $103.202 y Fede tachado con su descuento', /\*Total: \$103\.202\*/.test(txt) && /~Fede \(\+ \$3\.202 de descuento\) \$25\.000~/.test(txt), txt);

    // 5. (v1430, Tadeo 17:32) El «Pagó» de la HOJA también es un cobro: pregunta cuánto, y si es menos, las dos opciones.
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k);
    await pg.waitForFunction(() => document.querySelectorAll('#jcOv button.jc-pago').length >= 3, null, { timeout: 20000 }).catch(() => {});
    await pg.evaluate(() => { window.__posts = []; window.__prompts = []; window.__prompt = null; const f = window.prompt; window.prompt = function (t, v) { window.__prompts.push({ t: String(t), v: String(v) }); return window.__promptRta; }; });
    // Si borra el campo y acepta vacío, no se anota nada (desde el 8/12 el campo arranca con lo que le toca).
    await pg.evaluate(() => { window.__promptRta = ''; });
    await tocar('#jcOv button.jc-pago[data-n="Bea Prueba"]');
    await pg.waitForTimeout(1200);
    let pr = await pg.evaluate(() => window.__prompts.slice(-1)[0] || null);
    // (2/12/2026, Tadeo: «lo fijo lo acordó él, lo repartido no») Bea tiene FIJO $25.000: el campo arranca con eso.
    chk('hoja: «Pagó» de Bea (fijo) pregunta cuánto, con el campo en 25000 y «Es su monto fijo»', !!pr && /Cuánto le pagó Bea/.test(pr.t) && /Le toca \$25\.000/.test(pr.t) && pr.v === '25000' && /monto fijo/.test(pr.t), pr);
    chk('hoja: aceptar sin escribir no anota nada', (await pg.evaluate(() => window.__posts.length)) === 0, await pg.evaluate(() => window.__posts));
    await pg.evaluate(() => { window.__promptRta = '25000'; });
    await tocar('#jcOv button.jc-pago[data-n="Bea Prueba"]');
    await pg.waitForFunction(() => window.__posts.length >= 1, null, { timeout: 8000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    chk('hoja: pagó justo → cobro de $25.000 a nombre de Bea, sin hoja de opciones y sin la marca', ps.length === 1 && ps[0].rpc === 'cobrar_parcial_directo' && Number(ps[0].b.monto) === 25000 && ps[0].b.pagador === 'Bea Prueba' && !('descuentoAceptado' in ps[0].b) && !(await pg.$('#comDescOv')), ps);
    await pg.waitForTimeout(1200);
    await pg.evaluate(() => { window.__posts = []; window.__promptRta = '20000'; });
    await tocar('#jcOv button.jc-pago[data-n="Tadeo Ustariz"]');
    const hoja2 = await pg.waitForSelector('#comDescOv .cd-op', { timeout: 5000 }).then(() => true).catch(() => false);
    chk('hoja: Tadeo pagó $20.000 de $25.000 → abre las dos opciones', hoja2 && /Le faltan \$5\.000/.test(await pg.evaluate(() => (document.getElementById('comDescOv') || {}).textContent || '')));
    await foto(pg, 'jc_desc_desde_hoja');
    if (hoja2) await tocar('#comDescOv [data-v="desc"]');
    await pg.waitForFunction(() => window.__posts.length >= 1, null, { timeout: 8000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    chk('hoja: «Maleu lo pone de descuento» → cobro de $20.000 con $5.000 de descuento; ninguna marca', ps.length === 1 && ps[0].rpc === 'cobrar_parcial_directo' && Number(ps[0].b.monto) === 20000 && Number(ps[0].b.descuentoAceptado) === 5000, ps);
    await pg.waitForTimeout(1500);
    const filasH = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-f'), (f) => f.textContent.replace(/\s+/g, ' ').trim()));
    chk('hoja: Bea y Tadeo quedan «al día»', ['Bea Prueba', 'Tadeo Ustariz'].every((n) => filasH.some((t) => t.indexOf(n) === 0 && /al día/.test(t))), filasH);
    await pg.evaluate(() => jcCerrar());

    // 4. Deshacer: el aviso lo dice.
    await abrirCob();
    await pg.evaluate(() => { window.__confirms = []; });
    await tocar(CS + ' button.com-est.ok[data-n="Fede Prueba"]');
    await pg.waitForTimeout(800);
    const cf = await pg.evaluate(() => window.__confirms.slice(-1)[0] || '');
    chk('deshacer el pago de Fede avisa que el descuento también sale', /\$3\.202 de descuento de Maleu/.test(cf) && /el descuento también se saca/.test(cf), cf);
    // 6. (988) Lo que quedó «debiendo»: a descuento de un toque, y se puede sacar.
    await pg.evaluate(() => { window.__posts = []; window.__confirms = []; window.confirm = function (t) { window.__confirms.push(String(t)); return true; }; });
    await abrirCob();
    await pg.evaluate((cs) => { const b = document.querySelector(cs + ' button.com-dsc[data-n="Ana Prueba"]'); if (b) b.scrollIntoView({ block: 'center' }); }, CS);
    await foto(pg, 'jc_dsc_suelto_boton');
    await tocar(CS + ' button.com-dsc[data-n="Ana Prueba"]');
    await pg.waitForFunction(() => window.__posts.some((x) => x.rpc === 'jnt_descuento_directo'), null, { timeout: 8000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    const cfd = await pg.evaluate(() => window.__confirms.slice(-1)[0] || '');
    chk('pregunta antes: «Ana pagó $20.000 y le faltan $5.000 … Maleu pone esos $5.000 de descuento»', /Ana pagó \$20\.000 y le faltan \$5\.000/.test(cfd) && /Maleu pone esos \$5\.000 de descuento/.test(cfd), cfd);
    const otros6 = ps.filter((x) => x.rpc !== 'jnt_descuento_directo'); if (otros6.length) console.log('       (otros POST en el medio, cortados por la prueba: ' + otros6.map((x) => x.rpc).join(', ') + ')');
    ps = ps.filter((x) => x.rpc === 'jnt_descuento_directo');
    chk('manda jnt_descuento_directo: $5.000 a nombre de Ana, con su id', ps.length === 1 && ps[0].b.action === 'jntDescuento' && Number(ps[0].b.monto) === 5000 && ps[0].b.para === 'Ana Prueba' && /^jds-Home-/.test(ps[0].b.clientOpId), ps);
    await pg.waitForTimeout(1500); await abrirCob();
    await pg.waitForFunction(() => [].some.call(document.querySelectorAll('.com-cob[data-com="Home|' + window.__pedK + '"] .com-fila'), (f) => /Ana Prueba/.test(f.textContent) && /Sacar el descuento/.test(f.textContent)), null, { timeout: 10000 }).catch(() => {});
    F = await filasFicha();
    const ana = F.find((t) => /Ana Prueba/.test(t)) || '';
    chk('Ana queda «Pagó», «pagó $20.000 + $5.000 de descuento de Maleu», sin «Falta» y con «Sacar el descuento de $5.000»', /Pagó/.test(ana) && /pagó \$20\.000 \+ \$5\.000 de descuento de Maleu/.test(ana) && !/Falta/.test(ana) && /Sacar el descuento de \$5\.000/.test(ana), ana);
    chk('ya nadie tiene «Maleu lo pone de descuento»', (await pg.evaluate((cs) => document.querySelectorAll(cs + ' button.com-dsc').length, CS)) === 0);
    const infoAna = await pg.evaluate((cs) => { const b = document.querySelector(cs + ' button.com-est.ok[data-n="Ana Prueba"]'); return b ? b.getAttribute('data-d') : null; }, CS);
    chk('el «Pagó» de Ana no se lleva el descuento suelto (deshacer el pago no lo saca)', infoAna === '0', infoAna);
    await foto(pg, 'jc_dsc_suelto_cobranza');
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k);
    await pg.waitForFunction(() => /persona/.test((document.querySelector('#jcOv .jc-r1') || {}).textContent || ''), null, { timeout: 20000 });
    await pg.waitForTimeout(800);
    const J2 = await pg.evaluate(() => ({ r2: [].map.call(document.querySelectorAll('#jcOv .jc-r2'), (x) => x.textContent).join(' | '), ana: ([].filter.call(document.querySelectorAll('#jcOv .jc-f'), (f) => /Ana Prueba/.test(f.textContent))[0] || {}).textContent || '' }));
    chk('hoja: el total sigue en $103.202 y Ana «al día» con su descuento', /Total \$103\.202/.test(J2.r2) && /al día/.test(J2.ana) && /\+ \$5\.000 de descuento de Maleu/.test(J2.ana) && /Sacar el descuento/.test(J2.ana), J2);
    await foto(pg, 'jc_dsc_suelto_hoja');
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv button.com-dscx[data-n="Ana Prueba"]');
    await pg.waitForFunction(() => window.__posts.length >= 1, null, { timeout: 8000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    ps = ps.filter((x) => x.rpc === 'jnt_descuento_directo');
    chk('«Sacar el descuento» manda jntDescuentoQuitar con el id de ese descuento', ps.length === 1 && ps[0].b.action === 'jntDescuentoQuitar' && /^jds-Home-/.test(ps[0].b.op), ps);
    await pg.waitForTimeout(1500);
    const ana2 = await pg.evaluate(() => ([].filter.call(document.querySelectorAll('#jcOv .jc-f'), (f) => /Ana Prueba/.test(f.textContent))[0] || {}).textContent || '');
    chk('hoja: Ana vuelve a deber $5.000 y vuelve el botón del descuento', /\$5\.000/.test(ana2) && /Maleu lo pone de descuento \(\$5\.000\)/.test(ana2) && !/Sacar el descuento/.test(ana2), ana2.replace(/\s+/g, ' '));
    await pg.evaluate(() => jcCerrar());
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
