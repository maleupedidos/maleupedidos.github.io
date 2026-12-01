/* EMPRESA › ENTREGAS (30/11/2026, 966). Chromium, sesión temporal de admin (dueño), solo lectura.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8163/app.html] [ANCHO=390] [OUT=<carpeta>]
 *   node _tools/pruebas/probar_entregas_por_persona.js
 *
 * Como Tadeo, con el dedo: Empresa › «Entregas» → una tarjeta por persona con entregas, fuera de horario y sin hora; la línea
 * de cómo se cuenta; tocar la de Tadeo despliega los meses. Los números de la pantalla son los de la base
 * (`entregas_por_persona_pantalla`, pedida aparte con el mismo token) y la suma de los meses da el total. Sin scroll de costado.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8163/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('maleu_org_vista','org');
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_vendedores$/.test(r[1]))){
      window.__posts.push(r?r[1]:s); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const foto = async (pg, nom) => { await pg.waitForTimeout(350); const f = path.join(OUT, nom + '_' + W + '.png'); await pg.screenshot({ path: f, fullPage: false }); console.log('       ' + f); };

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  // Lo que dice la base, con el mismo token.
  const base = await fetch(SB + '/rest/v1/rpc/entregas_por_persona_pantalla', { method: 'POST', headers: { apikey: PUB, Authorization: 'Bearer ' + ses.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: {} }) }).then((r) => r.json());
  chk('la base contesta con personas', base && base.ok && base.personas && base.personas.length > 2, base);
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: W < 800, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (loc) => { if (W < 800) await loc.tap(); else await loc.click(); };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function' && typeof window.orgVista === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2000);
    await pg.evaluate(() => go('empresa'));
    await pg.waitForSelector('#orgBody .ped-seg button', { timeout: 30000 });
    await tocar(pg.locator('#orgBody .ped-seg button', { hasText: 'Entregas' }));
    await pg.waitForSelector('#orgBody .entp-p', { timeout: 30000 });
    const v = await pg.evaluate(() => ({
      tarjetas: [].map.call(document.querySelectorAll('#orgBody .entp-p'), (d) => ({ p: d.dataset.p, n: d.querySelector('.entp-n').textContent, r: d.querySelector('.entp-r').textContent })),
      como: (document.querySelector('#orgBody .entp-como') || {}).textContent || '',
      boton: (document.querySelector('#orgBody .ped-seg button.on') || {}).textContent,
      ancho: document.documentElement.scrollWidth, vw: innerWidth,
    }));
    chk('el botón «Entregas» queda prendido', v.boton === 'Entregas', v.boton);
    chk('una tarjeta por persona (' + v.tarjetas.length + ', la base dice ' + base.personas.length + ')', v.tarjetas.length === base.personas.length, v.tarjetas.map((t) => t.p));
    chk('la línea de cómo se cuenta «fuera de horario»', /Fuera de horario: la hora real de entrega cae fuera de la franja/.test(v.como), v.como);
    const fmt = (n) => Number(n).toLocaleString('es-AR');
    const malas = base.personas.filter((b, i) => { const t = v.tarjetas[i]; return !t || t.p !== b.persona || t.r.indexOf(fmt(b.n) + ' entrega') < 0 || t.r.indexOf(fmt(b.fuera) + ' fuera de horario') < 0 || (b.sinhora && t.r.indexOf(fmt(b.sinhora) + ' sin hora') < 0); });
    chk('cada tarjeta dice lo mismo que la base (entregas, fuera, sin hora)', malas.length === 0, { malas, tarjetas: v.tarjetas.slice(0, 3) });
    const sumas = base.personas.filter((b) => b.meses.reduce((a, m) => a + m.n, 0) !== b.n || b.meses.reduce((a, m) => a + m.fuera, 0) !== b.fuera);
    chk('los meses suman el total de cada uno', sumas.length === 0, sumas.map((s) => s.persona));
    chk('sin scroll de costado (' + v.ancho + ' en ' + v.vw + ')', v.ancho <= v.vw, v);
    await foto(pg, 'entregas_lista');
    // Tocar la de Tadeo: los meses.
    const tad = base.personas.find((b) => b.persona === 'Tadeo Ustariz');
    await tocar(pg.locator('#orgBody .entp-p[data-p="Tadeo Ustariz"] > summary'));
    await pg.waitForTimeout(400);
    const filas = await pg.evaluate(() => [].map.call(document.querySelectorAll('#orgBody .entp-p[data-p="Tadeo Ustariz"][open] .entp-tb tbody tr'), (tr) => [].map.call(tr.cells, (c) => c.textContent)));
    chk('al tocar Tadeo se abren sus ' + (tad ? tad.meses.length : '?') + ' meses', tad && filas.length === tad.meses.length, filas);
    chk('mayo dice lo de la base', tad && filas.length && filas[0][0] === 'Mayo' && filas[0][1] === fmt(tad.meses[0].n) && filas[0][2] === fmt(tad.meses[0].fuera), { f: filas[0], b: tad && tad.meses[0] });
    const anchoT = await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    chk('abierta tampoco scrollea de costado', anchoT);
    await pg.evaluate(() => document.querySelector('#orgBody .entp-p[data-p="Tadeo Ustariz"]').scrollIntoView({ block: 'start' }));
    await foto(pg, 'entregas_tadeo');
    // La vista se recuerda.
    chk('la vista queda guardada', (await pg.evaluate(() => localStorage.getItem('maleu_org_vista'))) === 'entregas');
    // Las firmas de las fotos del equipo y tienda_cuentas son lecturas del arranque por POST: el corte las anota igual.
    const esc = (await pg.evaluate(() => window.__posts)).filter((x) => !/storage\/v1\/object\/sign|^tienda_cuentas$/.test(x));
    chk('no salió ninguna escritura', esc.length === 0, esc);
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
