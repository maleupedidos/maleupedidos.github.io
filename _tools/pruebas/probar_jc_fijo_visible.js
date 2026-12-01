/* COBRANZA › JUNTADAS: LA NOTA EN SU RENGLÓN Y EL MONTO FIJO QUE SE ENCUENTRA (1/12/2026). Tadeo, 09:35 a ~1126 px: «En lo de
 * Tati - Aitanax · lomo 1,3 kg · entraña 1,1 kg · picañ…» se cortaba, y «no veo para cambiarle el monto a una persona».
 * Datos reales (la juntada #2614 «Asado de Tadeo»), sesión temporal de admin, TODA escritura cortada.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses> [BASE=http://localhost:8165/app.html] [ANCHO=393|1126|1350] [WEBKIT=1] [OUT=<dir>]
 *   node _tools/pruebas/probar_jc_fijo_visible.js
 *
 *   · la tarjeta: la nota en un renglón y los productos en el de abajo, cada uno adentro de la tarjeta;
 *   · desplegada: cada persona tiene el monto como botón con «Cambiar» (y el lápiz), de 36 px o más;
 *   · tocarlo (dedo a 393, mouse en la compu) abre «La cuenta de la juntada» con el campo de esa persona listo;
 *   · la hoja dice «Tocá el monto de alguien para fijarlo; el resto se reparte entre los demás.»
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 768 : 852, TOQUE = W < 800;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  ['jnt'].forEach(function(k){localStorage.setItem('maleu_cob_sec_'+k,'1');}); localStorage.setItem('maleu_sb_open','0');
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$|^facturas_de_pedido$/.test(r[1]))){
      window.__posts.push(r?r[1]:s); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const foto = async (pg, nom) => { await pg.waitForTimeout(400); const f = path.join(OUT, nom + '_' + W + '.png'); await pg.screenshot({ path: f }); console.log('       ' + f); };

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = process.env.WEBKIT ? await pw.webkit.launch() : await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: TOQUE });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (loc) => { await loc.scrollIntoViewIfNeeded(); await pg.waitForTimeout(250); if (TOQUE) await loc.tap(); else await loc.click(); await pg.waitForTimeout(600); };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function' && typeof window.jcAbrir === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => go('cobranza'));
    await pg.waitForFunction(() => [].some.call(document.querySelectorAll('#cobrosContent .cobz-jnt'), (j) => /#2614\b|Asado de Tadeo/.test(j.textContent) && j.querySelector('.cobz-jnt-descw .cobz-jnt-desc')), null, { timeout: 90000 });
    await pg.waitForTimeout(1500);
    // 1. La nota y los productos.
    const d = await pg.evaluate(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt'), (x) => /Asado de Tadeo/.test(x.textContent));
      const w = j.querySelector('.cobz-jnt-descw'), ls = [].slice.call(w.querySelectorAll('.cobz-jnt-desc')), jr = j.getBoundingClientRect();
      return { lineas: ls.map((l) => ({ t: l.textContent, nota: l.classList.contains('cobz-jnt-nota'), top: Math.round(l.getBoundingClientRect().top), der: Math.round(l.getBoundingClientRect().right), corta: l.scrollWidth > l.clientWidth + 1 })), jDer: Math.round(jr.right) }; });
    chk('la tarjeta: la nota en un renglón y los productos en el de abajo (' + d.lineas.map((l) => '«' + l.t + '»').join(' / ') + ')',
      d.lineas.length === 2 && d.lineas[0].nota && !d.lineas[1].nota && d.lineas[1].top > d.lineas[0].top && !/ · lomo/.test(d.lineas[0].t), d);
    chk('cada renglón adentro de la tarjeta', d.lineas.every((l) => l.der <= d.jDer), d);
    if (W >= 1100) chk('a ' + W + ' px la nota entra entera', !d.lineas[0].corta, d.lineas[0]);
    await foto(pg, 'jnt_tarjeta');
    // 2. Desplegada: el monto se toca.
    const sum = pg.locator('#cobrosContent .cobz-jnt-d', { hasText: 'Asado de Tadeo' }).locator(':scope > summary');
    if (!(await pg.evaluate(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt-d'), (x) => /Asado de Tadeo/.test(x.textContent)); return j && j.open; }))) await tocar(sum.first());
    /* Adentro, la lista va en el renglón plegado «Juntada · faltan N…»: se abre tocándolo, como una persona. */
    const jd = pg.locator('#cobrosContent .cobz-jnt-d', { hasText: 'Asado de Tadeo' }).locator('details.com-desp');
    await pg.waitForFunction(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt-d'), (x) => /Asado de Tadeo/.test(x.textContent)); return j && j.querySelector('details.com-desp'); }, null, { timeout: 30000 }).catch(() => {});
    if (await jd.count() && !(await jd.first().evaluate((d) => d.open))) await tocar(jd.first().locator(':scope > summary'));
    const pistaC = await pg.evaluate(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt-d'), (x) => /Asado de Tadeo/.test(x.textContent)); const p = j && j.querySelector('details.com-desp[open] .jc-pista'); return p ? p.textContent : ''; });
    chk('desplegada: la pista arriba de la lista', /^Tocá el monto de alguien para fijarlo/.test(pistaC), pistaC);
    const bs = await pg.evaluate(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt-d'), (x) => /Asado de Tadeo/.test(x.textContent));
      return [].map.call(j.querySelectorAll('.jc-toca'), (b) => { const r = b.getBoundingClientRect(); return { n: b.getAttribute('data-n'), t: b.textContent.replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lapiz: !!b.querySelector('svg.jc-lapiz'), vis: r.width > 0 }; }); });
    chk('desplegada: cada persona con su monto como botón «Cambiar» con lápiz (' + bs.length + ')', bs.length >= 7 && bs.every((b) => b.vis && /Cambiar/.test(b.t) && b.lapiz && /\$\d/.test(b.t)), bs.slice(0, 3));
    chk('el botón mide 36 px o más de alto', bs.every((b) => b.h >= 36), bs.map((b) => b.h));
    await pg.evaluate(() => { const j = [].find.call(document.querySelectorAll('#cobrosContent .cobz-jnt-d'), (x) => /Asado de Tadeo/.test(x.textContent)); const b = j && j.querySelector('.jc-toca[data-n="Tati"]'); if (b) b.scrollIntoView({ block: 'center' }); });
    await foto(pg, 'jnt_desplegada');
    await tocar(pg.locator('#cobrosContent .cobz-jnt-d', { hasText: 'Asado de Tadeo' }).locator('.jc-toca[data-n="Tati"]').first());
    await pg.waitForSelector('#jcOv .jc-fijo-ed input', { timeout: 10000 }).catch(() => {});
    const h = await pg.evaluate(() => ({ campo: !!document.querySelector('#jcOv .jc-fijo-ed input'), foco: document.activeElement && document.activeElement.closest && !!document.activeElement.closest('.jc-fijo-ed'),
      quien: ((document.querySelector('#jcOv .jc-fijo-ed') || {}).closest ? (document.querySelector('#jcOv .jc-fijo-ed').closest('.jc-f').querySelector('.jc-n b') || {}).textContent : ''),
      pista: (document.querySelector('#jcOv .jc-pista') || {}).textContent || '' }));
    chk('tocarlo abre la cuenta con el campo de Tati listo', h.campo && h.quien === 'Tati', h);
    chk('la hoja dice «Tocá el monto de alguien para fijarlo; el resto se reparte entre los demás.»', h.pista === 'Tocá el monto de alguien para fijarlo; el resto se reparte entre los demás.', h.pista);
    await foto(pg, 'jnt_hoja_campo');
    await tocar(pg.locator('#jcOv .jc-fijo-no').first());
    const hb = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-toca'), (b) => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height) })));
    chk('en la hoja también: cada monto con «Cambiar», de 36 px o más', hb.length >= 7 && hb.every((b) => /Cambiar/.test(b.t) && b.h >= 36), hb.slice(0, 3));
    await foto(pg, 'jnt_hoja');
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('no salió ninguna escritura', (await pg.evaluate(() => window.__posts.filter((x) => !/^tienda_cuentas$/.test(x)))).length === 0, await pg.evaluate(() => window.__posts));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
