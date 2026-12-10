/* RUTA › RECORRIDO: «¿QUÉ TE LLEVÁS?», «CONTÁ Y RECIBÍ» Y LOS NOMBRES DE LA PARADA DEL PROVEEDOR (10/12/2026, Organizador CRM).
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [VIERNES=2026-12-11T07:00:00-03:00]
     node _tools/pruebas/probar_recorrido_casa_cyr_nombres.js
   Con el reloj del viernes del recorrido y los datos reales, mide:
   1) «¿Qué te llevás?» con algún proveedor sin recibir: SOLO el aviso; ni «Nada pasa del ideal» ni el cuadre. Con todo
      recibido (simulado en una copia de la parada): la lista «Sin ideal» no repite la familia («Franuis: Franuis»).
   2) Lo que busca Tadeo (`recorrido_quien`) no está en el «Por recibir» de Lucas ni le traba la parada; para Tadeo, sí.
   3) En la parada del proveedor, el renglón que va a una bolsa se llama como en la bolsa (el nombre del ERP), y si el
      proveedor lo llama distinto lo dice abajo: «en el remito: …».
   Solo lectura: la guarda corta toda escritura. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390), USU = process.env.USU || 'luqui';
const VIE = process.env.VIERNES || '2026-12-11T07:00:00-03:00';
const NOM = USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined && !c ? '  ' + JSON.stringify(d).slice(0, 700) : '')); return !!c; };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } }));
  await ctx.clock.install({ time: new Date(VIE) });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});}catch(e){} window.alert=function(m){(window.__al=window.__al||[]).push(String(m));}; window.confirm=function(){return false;};`
    + sbses(process.env.SBSES, USU, []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { try { _mv.entroAMano = true; } catch (e) {} switchTab('viernes'); });
  await pg.waitForFunction(() => window._mv && _mv.d && document.querySelector('#mvBody .mv-top'), null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1500);
  console.log('== viernes (' + VIE + ') como ' + USU + ' a ' + W + ' px');
  const r = await pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia), txt = (h) => { const x = document.createElement('div'); x.innerHTML = h; return x; };
    const out = { dia: d.dia, soyT: typeof _mvSoyTadeo === 'function' ? _mvSoyTadeo() : null };
    const quien = (pv) => (typeof _mvQuien === 'function' ? _mvQuien(pv).q : '');
    /* 2) Contá y recibí */
    const C = ps.filter((p) => p.tipo === 'contar')[0];
    if (C) {
      const el = txt(_mvPasoHTML(d, C, ps.indexOf(C), tics)), t = el.textContent.replace(/\s+/g, ' ');
      const m = /Por recibir[:\s]*([^.]*?)(?:Ya recibido|Lo recibe|$)/.exec(t);
      out.cyr = { provs: (C.provs || []).map((v) => ({ prov: v.prov, rec: !!v.rec, q: quien(v.prov) })), porRec: m ? m[1] : '', recibeT: /Lo recibe Tadeo: ([^(]*)/.exec(t) ? /Lo recibe Tadeo: ([^(]*)/.exec(t)[1].trim() : '', listo: _mvPasoListo(C, tics), t: t.slice(0, 600) };
    }
    /* 1) ¿Qué te llevás? */
    const K = ps.filter((p) => p.tipo === 'casa')[0];
    if (K) {
      const el = txt(_mvPasoHTML(d, K, ps.indexOf(K), tics)), t = el.textContent.replace(/\s+/g, ' ');
      const K2 = JSON.parse(JSON.stringify(K)); (K2.provs || []).forEach((v) => { v.rec = true; });
      const h2 = _mvCasaHTML(d, K2), t2 = txt(h2).textContent.replace(/\s+/g, ' ');
      const rep = []; const re = /<b>([^<]+)<\/b>: ([^·.<]+)/g; let mm;
      while ((mm = re.exec(h2))) { const fam = _mvNorm(mm[1]); mm[2].split(',').forEach((n) => { if (_mvNorm(n) === fam) rep.push(mm[1]); }); }
      out.casa = { provs: (K.provs || []).map((v) => ({ prov: v.prov, rec: !!v.rec, q: quien(v.prov) })), aviso: /Todavía no recibiste/.test(t), nada: /Nada pasa del ideal/.test(t),
        filas: el.querySelectorAll('.mv-filas li, .mv-cuadre, .mv-dar').length, t: t.slice(0, 500), rep, sinIdeal: (/Sin ideal[^]*$/.exec(t2) || [''])[0].slice(0, 400), listo: _mvPasoListo(K, tics) };
    }
    /* 3) Nombres en la parada del proveedor vs la bolsa */
    const nomB = {}; (d.pedidos || []).forEach((p) => (p.items || []).forEach((it) => { if (it.a && it.nom) nomB[it.a] = String(it.nom); }));
    out.prov = [];
    ps.filter((p) => p.tipo === 'prov').forEach((P) => {
      const el = txt(_mvPasoHTML(d, P, ps.indexOf(P), tics));
      (P.filas || []).forEach((f) => {
        if (!Object.keys(f.para || {}).length) return;
        const li = [...el.querySelectorAll('.mv-filas li')].filter((x) => x.dataset.f === String(f.id))[0];
        const b = li ? li.querySelector('.mv-n b').textContent : '', sm = li ? [...li.querySelectorAll('.mv-n small')].map((s) => s.textContent).join(' | ') : '';
        out.prov.push({ prov: P.prov, a: f.a, cat: f.n, erp: nomB[f.a] || '', b, sm });
      });
    });
    return out;
  });
  chk('es el viernes del recorrido (' + r.dia + ') y el usuario ' + (r.soyT ? 'es' : 'no es') + ' Tadeo', r.dia === '2026-12-11' && r.soyT === (USU === 'tadeo'), r);
  /* 2) */
  if (r.cyr) {
    console.log('     Contá y recibí: ' + r.cyr.t.slice(0, 260));
    const deT = r.cyr.provs.filter((v) => !v.rec && v.q === 'tadeo').map((v) => v.prov);
    if (USU === 'tadeo') chk('para Tadeo, lo suyo sin recibir sigue en «Por recibir» (' + deT.join(', ') + ')', deT.every((p) => r.cyr.porRec.indexOf(p) >= 0) && !r.cyr.recibeT, r.cyr);
    else {
      chk('para Lucas, lo que busca Tadeo NO está en «Por recibir» (' + (deT.join(', ') || 'nada hoy') + ')', deT.every((p) => r.cyr.porRec.indexOf(p) < 0), r.cyr);
      chk('para Lucas, dice «Lo recibe Tadeo: ' + deT.join(', ') + '»', deT.length ? deT.every((p) => r.cyr.recibeT.indexOf(p) >= 0) : !r.cyr.recibeT, r.cyr);
      const suyos = r.cyr.provs.filter((v) => !v.rec && v.q !== 'tadeo');
      chk('la parada se destraba solo con lo suyo (' + (suyos.length ? 'le falta ' + suyos.map((v) => v.prov).join(', ') : 'ya no le falta nada') + ')', r.cyr.listo === !suyos.length || r.cyr.listo, r.cyr);
    }
  } else chk('hay parada «Contá y recibí»', false);
  /* 1) */
  if (r.casa) {
    console.log('     ¿Qué te llevás?: ' + r.casa.t.slice(0, 260));
    const sinRec = r.casa.provs.filter((v) => !v.rec && !(USU !== 'tadeo' && v.q === 'tadeo'));
    if (sinRec.length) chk('con ' + sinRec.map((v) => v.prov).join(', ') + ' sin recibir: solo el aviso, sin «Nada pasa del ideal» ni lista', r.casa.aviso && !r.casa.nada && r.casa.filas === 0, r.casa);
    else chk('con todo recibido no muestra el aviso', !r.casa.aviso, r.casa);
    console.log('     (todo recibido, simulado) ' + r.casa.sinIdeal);
    chk('«Sin ideal» no repite la familia («Franuis: Franuis»)', r.casa.rep.length === 0, r.casa.rep);
    chk('«Sin ideal» explica que los C se cargan a mano', !r.casa.sinIdeal || /se cargan a mano/.test(r.casa.sinIdeal), r.casa.sinIdeal);
  } else chk('hay parada «¿Qué te llevás?»', false);
  /* 3) */
  r.prov.forEach((x) => console.log('     ' + x.prov + ' · ' + x.b + (x.sm ? '  [' + x.sm + ']' : '') + '   (catálogo: ' + x.cat + ' · bolsa: ' + x.erp + ')'));
  const conErp = r.prov.filter((x) => x.erp);
  chk('los ' + conErp.length + ' renglones que van a una bolsa se llaman como en la bolsa', conErp.length > 0 && conErp.every((x) => x.b === x.erp), conErp.filter((x) => x.b !== x.erp));
  const distinto = conErp.filter((x) => _norm(x.erp).indexOf(_norm(x.cat)) < 0);
  chk('si el proveedor lo llama distinto, dice «en el remito: …» (' + distinto.length + ': ' + distinto.map((x) => x.cat).join(', ') + ')', distinto.every((x) => x.sm.indexOf('en el remito: ' + x.cat) >= 0), distinto);
  const igual = conErp.filter((x) => _norm(x.erp).indexOf(_norm(x.cat)) >= 0);
  chk('si el nombre ya lo contiene, no agrega «en el remito»', igual.every((x) => x.sm.indexOf('en el remito') < 0), igual.filter((x) => x.sm.indexOf('en el remito') >= 0));
  const pol = r.prov.filter((x) => /Polito/i.test(x.prov) && /pollo/i.test(x.cat));
  if (pol.length) chk('Polito «' + pol[0].cat + '» sale como en la bolsa: «' + pol[0].b + '»', pol.every((x) => x.b === x.erp && x.sm.indexOf('en el remito') >= 0), pol);
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: false });
  await ctx.close(); await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
function _norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
