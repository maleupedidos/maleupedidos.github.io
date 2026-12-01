/* UNA JUNTADA NUNCA CAE EN LA TARJETA DEL CLIENTE (1/12/2026). Tadeo, en el iPhone: Cobranza › Clientes › «Hasta 7 días»,
 * la tarjeta de Lucas Moresco sumaba su Pilar #2607 ($23.000, suyo) con el #2634 ($109.696, juntada «Sí») y ofrecía «Cobrar
 * los 2 juntos · $132.696». Datos reales, sesión temporal de admin, toda escritura cortada.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8165/app.html] [ANCHO=393] [WEBKIT=1] [OUT=<dir>]
 *   node _tools/pruebas/probar_cobranza_juntada_aparte.js
 *
 * Mira, con la pantalla de verdad:
 *   · ningún pedido marcado juntada sin cobrar (los lee de la base) aparece en una tarjeta de Clientes;
 *   · cada uno está en Juntadas;
 *   · la tarjeta de Lucas dice #2607 y no ofrece «Cobrar los 2 juntos» (si #2607 sigue sin cobrar).
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 768 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  ['cli','cli-a7','cli-a30','cli-m30','jnt'].forEach(function(k){localStorage.setItem('maleu_cob_sec_'+k,'1');});
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$/.test(r[1]))){
      window.__posts.push(r?r[1]:s); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const hdr = { apikey: PUB, Authorization: 'Bearer ' + ses.access_token };
  // Las juntadas sin cobrar, de la base (lo que la pantalla tiene que mostrar en Juntadas).
  const jn = await fetch(SB + '/rest/v1/sales_order?select=channel,order_number,customer_name&deleted_at=is.null&group_label=not.is.null&group_label=neq.&payment_state=neq.Cobrado&order_state=neq.Cancelado', { headers: hdr }).then((r) => r.json()).catch((e) => ({ err: String(e) }));
  /* Si la lectura directa no anda con este token (403 por filtrar deleted_at), JUNTADAS="Pilar|2634,Home|2595" de la base (MCP). */
  const lista = process.env.JUNTADAS ? process.env.JUNTADAS.split(',').map((x) => ({ channel: x.split('|')[0], order_number: x.split('|')[1] }))
    : (Array.isArray(jn) ? jn.filter((x) => x.order_number) : []);
  chk('la base lista las juntadas sin cobrar (' + lista.map((x) => x.channel + ' #' + x.order_number).join(', ') + ')', lista.length > 0, jn);
  const br = process.env.WEBKIT ? await pw.webkit.launch() : await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: W < 800 && !process.env.WEBKIT ? true : undefined, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => go('cobranza'));
    await pg.waitForFunction(() => !!document.querySelector('#cobrosContent [data-c="cli"] .cobro-card') && !!document.querySelector('#cobrosContent [data-c="jnt"]'), null, { timeout: 90000 });
    await pg.waitForTimeout(1500);
    const v = await pg.evaluate(() => {
      const cartas = (sel) => [].map.call(document.querySelectorAll('#cobrosContent ' + sel), (c) => c.innerText.replace(/\s+/g, ' '));
      return { cli: cartas('[data-c="cli"] .cobro-card'), jnt: ((document.querySelector('#cobrosContent [data-c="jnt"]') || {}).textContent || '').replace(/\s+/g, ' ') };   /* textContent: las juntadas vienen plegadas */
    });
    const enCli = lista.filter((x) => v.cli.some((t) => new RegExp('#' + x.order_number + '\\b').test(t)));
    chk('ninguna juntada en una tarjeta de Clientes (' + v.cli.length + ' tarjetas miradas)', v.cli.length > 0 && enCli.length === 0, enCli);
    const noJnt = lista.filter((x) => !new RegExp('#' + x.order_number + '\\b').test(v.jnt));
    chk('cada juntada está en Juntadas', noJnt.length === 0, { noJnt, jnt: v.jnt.slice(0, 300) });
    const lu = v.cli.filter((t) => /Lucas Moresco/.test(t));
    const p2607 = v.cli.some((t) => /#2607\b/.test(t));
    if (p2607) chk('Lucas: su tarjeta tiene #2607 y no «Cobrar los 2 juntos»', lu.length >= 1 && lu.every((t) => !/#2634\b/.test(t) && !/Cobrar los 2 juntos/.test(t)), lu);
    else console.log('       (#2607 ya no está sin cobrar: no se mira la tarjeta de Lucas)');
    const f = path.join(OUT, 'cobranza_jnt_aparte_' + W + '.png');
    await pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#cobrosContent [data-c="cli"] .cobro-card'), (x) => /Lucas Moresco/.test(x.textContent)); if (c) c.scrollIntoView({ block: 'center' }); });
    await pg.waitForTimeout(400); await pg.screenshot({ path: f }); console.log('       ' + f);
    chk('no salió ninguna escritura', (await pg.evaluate(() => window.__posts.filter((x) => !/^tienda_cuentas$/.test(x)))).length === 0, await pg.evaluate(() => window.__posts));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
