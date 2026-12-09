/* LA CUENTA DE LA JUNTADA POR RENGLÓN (9/12/2026, 1113/1114). El caso: el asado de Iñaki (Home|2709, dom 6/12), armado SOLO
 * en la página — nada a la base: la 2709 está cobrada y no se toca.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8163/app.html] [ANCHO=390] node _tools/pruebas/probar_jc_reparto.js
 *
 * 7 personas, Maleu $111.650 (cuatro renglones: entraña, lomo, picaña y la torta de La Bo) + verduras $47.068 de Tomás.
 * Con el dedo: Mateo afuera de las tres carnes y de las verduras → Mateo $2.606 (solo torta), los otros seis ~$26.019, con su
 * detalle «carne · verduras · torta»; el pase de Bauti a Tomás por $22.900; «Mandar la cuenta» dice lo de cada uno; y «Alguien
 * pagó por otros»: Tadeo transfiere por él, Nico y Simón → tres cobros con `pagador` Tadeo y la nota de cada uno.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8163/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 800 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(m){(window.__conf=window.__conf||[]).push(m);return true;}; window.__posts=[]; window.__share=null;
  try{ navigator.canShare=function(){return true;}; navigator.share=function(d){ window.__share=d; return Promise.resolve(); }; }catch(e){}
  window.__JNT={ok:true,ck:'g:x',titulo:'',nota:'',pedidos:[],reparto:{},gastos:[{id:'gv1',quien:'Tomas Baca Castex',que:'Verduras',monto:47068,ts:'2026-12-07 16:37'}],
    integrantes:['Tadeo Ustariz','Tomas Baca Castex','Nicolas Peña','Simon Pefaure','Bautista Bullrich','Mateo Fernandez'].map(function(n){return {nombre:n,tel:'',mas:0,pago:false,pagoPor:'',fijo:null};})};
  var _nrm=function(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim(); };
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    var b={};try{b=JSON.parse(String(x&&x.body||'{}'));}catch(e){}
    var ok=function(d){return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));};
    if(r&&r[1]==='juntada_pantalla')return ok(window.__JNT);
    if(r&&r[1]==='juntada_reparto_directo'){ var p=b.p||b; window.__posts.push({rpc:r[1],b:p});
      var fu=(p.fuera||[]).map(_nrm); if(fu.length)window.__JNT.reparto[p.ref]=fu; else delete window.__JNT.reparto[p.ref]; return ok(window.__JNT); }
    if(r&&r[1]==='juntada_gasto_directo'){ var g=b.p||b; window.__posts.push({rpc:r[1],b:g});
      if(g.quitar)window.__JNT.gastos=window.__JNT.gastos.filter(function(z){ return z.id!==g.id; });
      else window.__JNT.gastos.push({id:'gp'+window.__JNT.gastos.length,quien:g.quien,que:g.que,monto:Math.round(Number(g.monto)||0),ts:''});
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
  const tocar = async (sel) => { for (let i = 0; ; i++) { try { await pg.waitForTimeout(250); const l = pg.locator(sel).first(); await l.scrollIntoViewIfNeeded({ timeout: 4000 }); if (W < 800) await l.tap({ timeout: 4000 }); else await l.click({ timeout: 4000 }); break; } catch (e) { if (i >= 3) throw e; } } await pg.waitForTimeout(450); };   /* la hoja se repinta al guardar: si el botón se reemplazó, se busca de nuevo */
  const leer = () => pg.evaluate(() => {
    const r1 = (document.querySelector('#jcOv .jc-r1') || {}).textContent || '';
    const filas = [].map.call(document.querySelectorAll('#jcOv .jc-f'), (f) => ({ n: (f.querySelector('.jc-n b') || {}).textContent, toca: ((f.querySelector('.jc-toca') || { getAttribute: () => '' }).getAttribute('data-toca')) || '',
      sub: (f.querySelector('.jc-n small') || {}).textContent || '', der: (f.querySelector('.jc-der') || {}).textContent || '' }));
    const ren = [].map.call(document.querySelectorAll('#jcOv .jc-ren'), (r) => ({ t: (r.querySelector('.jc-ren-t b') || {}).textContent, s: (r.querySelector('.jc-ren-t small') || {}).textContent, m: (r.querySelector('.jc-ren-m') || {}).textContent, parte: r.classList.contains('parte') }));
    return { r1, filas, ren };
  });
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.jcAbrir === 'function' && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    const k = await pg.evaluate(() => { const p = D.pedidos.filter((x) => x.h === 'Home' && x.ep !== 'Cobrado' && x.es !== 'Cancelado' && !/prueba/i.test(x.c || '')).slice(-1)[0];
      p.grp = 'Sí'; p.c = 'Iñaki Ustariz'; p.$ = 111650; p.vn = true; p.pef = 0; p.ptr = 0; p.p = [{ a: 'CEn', q: 0.793 }, { a: 'CLo', q: 1.698 }, { a: 'CPi', q: 0.848 }, { a: 'TLB', q: 1 }];   /* SOLO en la página */
      window.__JNT.pedidos = [{ k: p.h + '|' + p.n, h: p.h, n: String(p.n), c: p.c, p: [{ a: 'CEn', q: 0.793, m: 24595 }, { a: 'CLo', q: 1.698, m: 51115 }, { a: 'CPi', q: 0.848, m: 17695 }, { a: 'TLB', q: 1, m: 18244 }], total: 111650 }];
      /* Los pagos del pedido leídos (sin ninguno todavía): así la cuenta sabe que a Maleu le falta todo. */
      _FCB[_comK(p)] = { pagos: [], total: 111650, t: Date.now() };
      return [p.h, String(p.n)]; });
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k);
    await pg.waitForFunction(() => /persona/.test((document.querySelector('#jcOv .jc-r1') || {}).textContent || ''), null, { timeout: 20000 });
    await pg.waitForSelector('#jcOv .jc-ren', { timeout: 10000 });
    let v = await leer();
    chk('arranca parejo: «' + v.r1.trim() + '»', /^7 personas · \$22\.674 cada uno$/.test(v.r1.trim()), v.r1);
    chk('«Qué se reparte»: los 4 renglones del pedido + las verduras, entre todos (' + v.ren.map((r) => r.t + ' ' + r.m).join(' · ') + ')',
      v.ren.length === 5 && v.ren.every((r) => /entre todos/.test(r.s)) && v.ren.reduce((s, r) => s + num(r.m), 0) === 158718, v.ren);
    // Mateo afuera de las tres carnes y de las verduras.
    const refs = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-ren-h'), (b) => ({ ref: b.getAttribute('data-ref'), t: (b.querySelector('b') || {}).textContent })));
    if (await pg.$('#jcOv .jc-ren.ab')) await tocar('#jcOv .jc-ren.ab .jc-ren-h');
    await pg.evaluate(() => { window.__posts = []; });
    let primera = true;
    for (const r of refs) {
      if (/:TLB$/.test(r.ref)) continue;
      await tocar('#jcOv .jc-ren-h[data-ref="' + r.ref + '"]');
      const chips = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-ren.ab .jc-chip'), (c) => { const b = c.getBoundingClientRect(); return { t: c.textContent, on: c.classList.contains('on'), h: b.height, r: b.right }; }));
      if (primera) { chk('al tocar un renglón aparecen los 7, todos prendidos y tocables (' + chips.map((c) => c.t).join(', ') + ')', chips.length === 7 && chips.every((c) => c.on && c.h >= 44 && c.r <= W), chips); await foto(pg, 'jc_ren_0'); primera = false; }
      await tocar('#jcOv .jc-ren.ab .jc-chip[data-n="Mateo Fernandez"]');
      await tocar('#jcOv .jc-ren-h[data-ref="' + r.ref + '"]');   /* lo cierra */
    }
    const pr = await pg.evaluate(() => window.__posts.filter((x) => x.rpc === 'juntada_reparto_directo').map((x) => x.b));
    chk('4 renglones guardados con Mateo afuera (' + pr.map((b) => b.ref).join(', ') + ')', pr.length === 4 && pr.every((b) => b.fuera.length === 1 && b.fuera[0] === 'mateo fernandez' && b.grp), pr);
    await pg.waitForTimeout(400);
    v = await leer();
    const mateo = v.filas.find((f) => /Mateo/.test(f.n)), otros = v.filas.filter((f) => !/Mateo/.test(f.n));
    const suma = v.filas.reduce((s, f) => s + num(f.toca), 0);
    chk('«' + v.r1.trim() + '»', /^7 personas · cada uno paga lo que comparte$/.test(v.r1.trim()), v.r1);
    chk('Mateo paga solo la torta: $2.606 (' + (mateo && mateo.toca) + ')', mateo && Math.abs(num(mateo.toca) - 2606) <= 1, mateo);
    chk('los otros seis ~$26.019 (' + otros.map((f) => f.toca).join(', ') + ')', otros.length === 6 && otros.every((f) => Math.abs(num(f.toca) - 26019) <= 1), otros);
    chk('suma exacta: $158.718 (' + suma + ')', suma === 158718, suma);
    const nico = otros.find((f) => /Nicolas/.test(f.n));
    chk('el detalle de cada uno: «' + (nico && nico.sub) + '»', nico && /carne \$[\d.]+ · torta \$2\.606 · verduras \$[\d.]+/.test(nico.sub), nico);
    chk('los renglones dicen «sin Mateo»', v.ren.filter((r) => r.parte).length === 4 && v.ren.filter((r) => r.parte).every((r) => /entre 6 · sin Mateo/.test(r.s)), v.ren);
    const tomas = v.filas.find((f) => /Tomas/.test(f.n));
    chk('Tomás puso las verduras: le deben (' + (tomas && tomas.der) + ')', tomas && /le deben \$21\.049/.test(tomas.der), tomas);
    await foto(pg, 'jc_ren_1');
    // El pase de Bauti a Tomás.
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#jcOv .jc-mas[onclick^="jcPaseAbrir"]');
    await pg.selectOption('#jcOv select[id$="-pde"]', 'Bautista Bullrich'); await pg.waitForTimeout(300);
    await pg.selectOption('#jcOv select[id$="-pa"]', 'Tomas Baca Castex'); await pg.waitForTimeout(300);
    await pg.fill('#jcOv input[id$="-pm"]', '22900');
    await foto(pg, 'jc_pase_0');
    await tocar('#jcOv .jc-pf .jc-btn');
    await pg.waitForTimeout(500);
    const pg2 = await pg.evaluate(() => window.__posts.filter((x) => x.rpc === 'juntada_gasto_directo').map((x) => x.b));
    chk('el pase se guarda como «Le pasó a: Tomas Baca Castex» $22.900', pg2.length === 1 && pg2[0].quien === 'Bautista Bullrich' && pg2[0].que === 'Le pasó a: Tomas Baca Castex' && Number(pg2[0].monto) === 22900, pg2);
    v = await leer();
    const bauti = v.filas.find((f) => /Bautista/.test(f.n)), tom2 = v.filas.find((f) => /Tomas/.test(f.n));
    chk('Bauti: «le pasó $22.900 a Tomás» y le deben (' + (bauti && bauti.der) + ')', bauti && /le pasó \$22\.900 a Tom/.test(bauti.sub) && /\$3\.11[89]/.test(bauti.der), bauti);
    chk('Tomás: «recibió $22.900 de Bautista»', tom2 && /recibió \$22\.900 de Baut/.test(tom2.sub), tom2);
    chk('en la lista de pases, con Deshacer', await pg.evaluate(() => [].some.call(document.querySelectorAll('#jcOv .jc-g'), (g) => /le pasó \$22\.900/.test(g.textContent) && /Deshacer/.test(g.textContent))));
    await foto(pg, 'jc_pase_1');
    // Mandar la cuenta.
    await pg.evaluate((k) => { if (typeof jcCerrar === 'function') jcCerrar(); window.__share = null; window.comMandarCuenta(k[0], k[1]); }, k);
    await pg.waitForTimeout(900);
    const txt = await pg.evaluate(() => (window.__share && window.__share.text) || '');
    console.log('       texto:\n         ' + txt.replace(/\n/g, '\n         '));
    chk('«Mandar la cuenta»: «cada uno lo suyo», Mateo $2.606 y el detalle', /Son 7, cada uno lo suyo:/.test(txt) && /• Mateo \$2\.606/.test(txt) && /carne \$[\d.]+ · torta \$2\.606 · verduras/.test(txt) && !/cada uno \$/.test(txt), txt);
    // Alguien pagó por otros: Tadeo transfiere lo suyo, lo de Nico y lo de Simón.
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k); await pg.waitForTimeout(900);
    await pg.evaluate(() => { window.__cob = []; window._ordenPost = function (b) { window.__cob.push(b); return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }; });
    await tocar('#jcOv .jc-mas[onclick^="jcCubrirAbrir"]');
    await pg.waitForSelector('#jcCubOv .jc-cub', { timeout: 5000 });
    await pg.selectOption('#jcCubOv select[data-c="de"]', 'Tadeo Ustariz'); await pg.waitForTimeout(300);
    await tocar('#jcCubOv .jc-cub-o[data-t="Nicolas Peña"]');
    await tocar('#jcCubOv .jc-cub-o[data-t="Simon Pefaure"]');
    const cub = await pg.evaluate(() => ({ m: (document.querySelector('#jcCubOv input[data-c="m"]') || {}).value, r: (document.querySelector('#jcCubOv .jc-cub-r') || {}).textContent || '',
      on: [].filter.call(document.querySelectorAll('#jcCubOv .jc-cub-o'), (o) => o.classList.contains('on')).map((o) => o.getAttribute('data-t')),
      cabe: (() => { const b = document.querySelector('#jcCubOv .cd-hoja').getBoundingClientRect(); return b.right <= innerWidth && b.left >= 0 && b.bottom <= innerHeight + 1; })() }));
    chk('la hoja suma lo de Tadeo, Nico y Simón: $' + cub.m + ' · ' + cub.r, cub.on.length === 3 && Math.abs(num(cub.m) - 3 * 26019) <= 3 && /queda al día/.test(cub.r), cub);
    chk('la hoja entra en la pantalla', cub.cabe, cub);
    await foto(pg, 'jc_cub_0');
    await tocar('#jcCubOv [data-v="ok"]');
    await pg.waitForTimeout(1200);
    const cobs = await pg.evaluate(() => window.__cob);
    chk('tres cobros, uno a nombre de cada uno, todos con pagador Tadeo (' + cobs.map((c) => c.notas + ' ' + c.monto).join(' · ') + ')',
      cobs.length === 3 && cobs.every((c) => c.action === 'cobrarParcial' && c.pagador === 'Tadeo Ustariz' && /^Juntada: /.test(c.notas) && c.clientOpId && /^jcub-/.test(c.opCobro)) &&
      cobs.map((c) => c.notas).sort().join('|') === 'Juntada: Nicolas Peña|Juntada: Simon Pefaure|Juntada: Tadeo Ustariz' && Math.abs(cobs.reduce((s, c) => s + c.monto, 0) - 3 * 26019) <= 3, cobs);
    chk('mismo opCobro para los tres (una sola transferencia)', new Set(cobs.map((c) => c.opCobro)).size === 1, cobs.map((c) => c.opCobro));
    chk('la hoja se cerró', !(await pg.$('#jcCubOv')));
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
