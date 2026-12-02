/* NINGUNA ETIQUETA CON LA CLAVE CRUDA DE UNA CUENTA (1/12/2026, 989 — encargo 4 del Organizador).
 *
 *   PW=<playwright-core> SES_ADMIN=<sesion_prueba.py crear …> [BASE=http://localhost:8165/app.html] [ANCHO=393|1350] [OUT=<dir>]
 *   node _tools/pruebas/escanear_claves_cuenta.js
 *
 * Con la sesión de admin (ve todas las tabs, también Cobranza, Equipo y Resultados, que el robot no), abre cada tab y cada
 * sub-tab de navegación (la misma lista blanca que recorrer_subtabs.js: nunca una acción) y busca en el texto VISIBLE una
 * clave de cuenta suelta («mp», «brubank», «galicia», «tarjeta_mp», «galicia_usd», «arq_usd»). Lo que está entre «» no
 * cuenta: son palabras de alguien citadas en una nota. Todo POST que no sea una lectura sale cortado; confirm/prompt: no.
 * Cuenta cuántas pantallas miró y cuántos caracteres leyó (0 pantallas = verde falso).
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 900 : 852;
const NAV = /^(estSwitch|ajGo|switchTab|stSwitchTab|vSwitchTab|abaSwitchTab|setMainTab|stVista|setRutaFiltro|segSwitchVista|goSubInicio|setPlataSub|mrShowSub|estRecSub|estCliVista|eerrSetModo|setCobrosFiltro|showViernesTab|redVista|mpGo|cobModoElegir|cjSub|cjVista|eqSub|resSub)\(/;
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.prompt=function(){return null;}; window.alert=function(){};
  window.__cortados=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$/.test(r[1]))){
      window.__cortados.push(r?r[1]:s); return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const LEER = () => {
  const pg = document.querySelector('.pg.on'); if (!pg) return { txt: '', n: 0 };
  const partes = [];
  (function rec(n) {
    if (n.nodeType === 3) { const s = String(n.nodeValue || '').trim(); if (s) partes.push(s); return; }
    if (n.nodeType !== 1) return; if (n.classList && n.classList.contains('nota-libre')) return; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return;
    for (let i = 0; i < n.childNodes.length; i++) rec(n.childNodes[i]);
  })(pg);
  return { txt: partes.join(' '), n: pg.querySelectorAll('*').length };
};
const CLAVE = /(^|[\s·(,:/])(mp|brubank|galicia|tarjeta_mp|galicia_usd|arq_usd)(?=$|[\s·),:./])/g;
const buscar = (txt) => { const sin = txt.replace(/«[^»]*»/g, ' '); const out = []; let m; CLAVE.lastIndex = 0;
  while ((m = CLAVE.exec(sin))) out.push(sin.slice(Math.max(0, m.index - 50), m.index + 60).replace(/\s+/g, ' ')); return out; };

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  let pantallas = 0, chars = 0, donde0 = '(arranque)'; const malas = [];
  const avisos = []; pg.on('console', (m) => { if (m.type() === 'warning' && /\[cuentas\]/.test(m.text())) avisos.push(donde0 + ': ' + m.text()); });
  const mirar = async (donde) => {
    await pg.waitForTimeout(1800);
    const r = await pg.evaluate(LEER); pantallas++; chars += r.txt.length;
    const b = buscar(r.txt); if (b.length) malas.push({ donde, b: b.slice(0, 4) });
    console.log('  ' + (b.length ? 'MAL ' : 'ok  ') + donde.padEnd(46) + String(r.txt.length).padStart(7) + ' car' + (b.length ? '  → ' + b[0] : ''));
  };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(3000);
    /* El caso, SOLO en la página: dos cobros de hoy en las cuentas dadas de baja (copias de un cobro real del libro, con
       otra cuenta y otro concepto). Sin esto, una semana sin cobros en «mp» o «brubank» da verde sin haber probado nada. */
    const INY = () => pg.evaluate(() => { const L = (window.D && D.movimientos) || []; const c = L.filter((m) => m && m.tipo === 'cobro' && m.met !== 'Efectivo').slice(-1)[0];
      if (!c) return 0; for (let j = L.length - 1; j >= 0; j--) if (L[j] && /^PRUEBA cuenta /.test(L[j].con || '')) L.splice(j, 1);   /* una sola vez cada uno */
      const hoy = new Date(); const dd = ('0' + hoy.getDate()).slice(-2) + '/' + ('0' + (hoy.getMonth() + 1)).slice(-2) + '/' + hoy.getFullYear();
      ['brubank', 'mp'].forEach((k, i) => { const m = JSON.parse(JSON.stringify(c)); m.cta = k; m.$ = 1111 * (i + 1); m.con = 'PRUEBA cuenta ' + (i + 1); m.f = dd; m.r = -900000 - i; m.ts = Date.now() - 60000 * (i + 1); L.push(m); });
      return L.filter((m) => m && /^PRUEBA cuenta /.test(m.con || '')).length; });
    const fx = await INY();
    console.log('  caso: ' + fx + ' cobros de hoy en cuentas dadas de baja (solo en la página)');
    if (!fx) malas.push({ donde: 'caso', b: ['no hay un cobro por transferencia para copiar: sin caso no se prueba nada'] });
    /* Cobranza y Pagos no tienen página propia (son Ruta y Compras en otro modo): van a mano. */
    const tabs = (await pg.evaluate(() => [].map.call(document.querySelectorAll('.pg[id^="p-"]'), (e) => e.id.slice(2)))).concat(['cobranza', 'pagos']);
    for (const t of tabs) {
      donde0 = t;
      const ok = await pg.evaluate((t) => { try { go(t); return true; } catch (e) { return false; } }, t);
      if (!ok) continue;
      if (t === 'caja' || t === 'cobranza') { await pg.waitForTimeout(2500); await INY(); }   /* entrar recarga el libro: el caso va después */
      if (t === 'caja') await pg.evaluate(() => { try { rCaja(); } catch (e) {} });
      if (t === 'cobranza') await pg.evaluate(() => { try { _cobRepintar(); } catch (e) {} });
      await mirar(t);
      if (t === 'caja' || t === 'cobranza') {
        const vis = await pg.evaluate(() => { const t = document.querySelector('.pg.on'); return t ? (t.innerText.match(/PRUEBA cuenta \d[^\n]*\n?[^\n]*/g) || []).concat((t.innerText.match(/Cobrado esta semana[^\n]*/) || [])).join(' | ').replace(/\s+/g, ' ').slice(0, 400) : ''; });
        console.log('       visto: ' + (vis || '(nada)'));
      }
      const subs = await pg.evaluate((src) => { const re = new RegExp(src); const pg = document.querySelector('.pg.on'); if (!pg) return [];
        const vis = (e) => e.offsetParent !== null; const seen = {};
        return [].filter.call(pg.querySelectorAll('[onclick]'), (b) => vis(b) && re.test(b.getAttribute('onclick'))).map((b) => b.getAttribute('onclick')).filter((o) => !seen[o] && (seen[o] = 1)); }, NAV.source);
      for (const o of subs.slice(0, 14)) {
        await pg.evaluate((o) => { try { (new Function(o))(); } catch (e) {} }, o);
        await mirar(t + ' › ' + o.slice(0, 36));
      }
    }
  } catch (e) { console.log('  se cortó: ' + e.message); malas.push({ donde: 'corte', b: [e.message] }); }
  await br.close();
  console.log('\n' + pantallas + ' pantallas · ' + chars + ' caracteres leídos · ' + malas.length + ' con clave cruda');
  if (avisos.length) console.log('avisos [cuentas]: ' + avisos.slice(0, 5).join(' | '));
  if (errs.length) console.log('errores de página: ' + errs.slice(0, 5).join(' | '));
  malas.forEach((m) => console.log('  ' + m.donde + ':\n    ' + m.b.join('\n    ')));
  process.exit(malas.length || pantallas < 10 ? 1 : 0);
})();
