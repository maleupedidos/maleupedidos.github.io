/* RUTA › RECORRIDO › BOLSA: «PARA DARLA TE FALTA» SUMADO POR PRODUCTO Y PARADA (10/12/2026, Organizador CRM 19:16).
   Antes: un renglón por pedido («Pack Cebolla y Queso 2, 1, 1, 1» en la bolsa de Lourdes del 11/12). Ahora: uno por
   producto en cada parada («5 Pack Cebolla y Queso x2 · 4 pedidos»), con el detalle por pedido plegado.
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [REP=lourdes]
     node _tools/pruebas/probar_bolsa_falta_sumada.js
   Mide en la pantalla de verdad, contra la base, sin tildar ni escribir nada:
   - en cada parada de la caja, ningún producto aparece dos veces;
   - cada número = la suma de lo que `_mvBolsaFalta` dice que falta de ese producto en esa parada (no se pierde nada);
   - el producto de varios pedidos trae el detalle plegado, con un renglón por pedido que suma lo mismo, y se abre al tocar. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390), USU = process.env.USU || 'luqui';
const REP = process.env.REP || 'lourdes';
const NOM = USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 500) : '')); };
const num = (t) => Number(String(t).replace(/\./g, '').replace(',', '.'));
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' }, W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } }));
  /* Desde v1592 la noche anterior es vista previa (sin bolsas abiertas): se mira con el reloj del día del recorrido. */
  await ctx.clock.install({ time: new Date(process.env.VIERNES || '2026-12-11T07:00:00-03:00') });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});}catch(e){} window.alert=function(m){(window.__al=window.__al||[]).push(String(m));}; window.confirm=function(m){(window.__al=window.__al||[]).push('CONFIRM '+String(m));return false;};`
    + sbses(process.env.SBSES, USU, []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.click('.tab[data-tab="viernes"]');
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1500);
  const info = await pg.evaluate((rep) => {
    const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => p.tipo === 'bolsa' && new RegExp(rep, 'i').test(p.rep || ''));
    if (j < 0) return { j, reps: ps.filter((p) => p.tipo === 'bolsa').map((p) => p.rep) };
    const F = _mvBolsaFalta(ps, ps[j], _mvTics(_mv.d.dia));
    /* Lo esperado, sumado acá aparte: {parada|producto: {q, n}}. */
    const esp = {};
    F.sacar.forEach((x) => { const k = x.que.toLowerCase() + '|' + x.nom + (x.kg ? ' kg' : ''); const e = esp[k] = esp[k] || { q: 0, n: 0 }; e.q += Number(x.q) || 0; e.n++; });
    return { j, dia: _mv.d.dia, rep: ps[j].rep, peds: ps[j].peds.length, sacar: F.sacar.length, esp };
  }, REP);
  console.log('     ' + JSON.stringify({ dia: info.dia, rep: info.rep, peds: info.peds, renglonesDeFalta: info.sacar }));
  chk('hay bolsa de ' + REP + ' con algo que falta sacar', info.j >= 0 && info.sacar > 0, info);
  if (info.j < 0 || !info.sacar) { await br.close(); console.log('\n' + ok + ' ok · ' + mal + ' MAL'); process.exit(1); }
  await pg.evaluate((j) => mvIr(j), info.j);
  await pg.waitForTimeout(700);
  const v = await pg.evaluate(() => {
    const box = document.querySelector('#mvBody .mv-falta-box'); if (!box) return null;
    return [...box.querySelectorAll(':scope > ul > li')].map((li) => {
      const cab = (li.querySelector(':scope > b') || {}).textContent || '';
      const its = [...li.querySelectorAll(':scope > .mv-falta-it')].map((it) => {
        const det = it.tagName === 'DETAILS', s = det ? it.querySelector('summary') : it;
        return { t: s.textContent.replace(/\s+/g, ' ').trim(), det, peds: det ? [...it.querySelectorAll('.mv-falta-ped')].map((x) => x.textContent.trim()) : [] };
      });
      return { cab, its };
    });
  });
  chk('la caja «Para darla te falta» está y tiene paradas', !!v && v.length > 0, v);
  if (!v) { await br.close(); console.log('\n' + ok + ' ok · ' + mal + ' MAL'); process.exit(1); }
  v.forEach((g) => console.log('     ' + g.cab + ' ' + g.its.map((i) => i.t + (i.det ? ' [' + i.peds.join(' / ') + ']' : '')).join(' | ')));
  /* Por parada: nombres repetidos, número contra lo esperado, detalle. */
  const rep = [], dif = [], detMal = [], vistos = {};
  v.forEach((g) => {
    const parada = g.cab.replace(/:$/, '').replace(/ \(todavía no se le pidió\)/, '').replace(/ · (parada \d+|del .*)$/, '').toLowerCase();
    const noms = {};
    g.its.forEach((i) => {
      const m = /^([\d.,]+(?: kg)?) (.+?)(?: · \d+ pedidos)?$/.exec(i.t); if (!m) { dif.push({ no: i.t }); return; }
      const kg = / kg$/.test(m[1]), nom = m[2], q = num(m[1].replace(' kg', '')), k = parada + '|' + nom + (kg ? ' kg' : '');
      if (noms[nom]) rep.push(g.cab + ' ' + nom); noms[nom] = 1; vistos[k] = 1;
      const e = info.esp[k];
      if (!e || Math.abs(e.q - q) > 1e-6) dif.push({ k, pantalla: q, esperado: e && e.q });
      if (e && e.n > 1) {
        const s = i.peds.reduce((a, t) => a + num((/^([\d.,]+)/.exec(t) || [0, 0])[1]), 0);
        if (!i.det || i.peds.length !== e.n || Math.abs(s - q) > 1e-6 || i.peds.some((t) => !/#/.test(t))) detMal.push({ k, det: i.det, peds: i.peds, n: e.n });
      } else if (i.det) detMal.push({ k, sobra: 'plegable con un solo pedido' });
    });
  });
  const faltan = Object.keys(info.esp).filter((k) => !vistos[k]);
  chk('ningún producto aparece dos veces en la misma parada', rep.length === 0, rep);
  chk('cada número es la suma de lo que falta de ese producto en esa parada (' + Object.keys(info.esp).length + ' productos)', dif.length === 0 && faltan.length === 0, { dif, faltan });
  const multi = Object.keys(info.esp).filter((k) => info.esp[k].n > 1).length;
  chk('los ' + multi + ' productos de varios pedidos traen el detalle plegado, uno por pedido, que suma lo mismo', multi > 0 && detMal.length === 0, detMal);
  /* Abrir el primer plegable con un toque. */
  const d = await pg.$('#mvBody .mv-falta-det > summary');
  if (d) {
    await d.scrollIntoViewIfNeeded(); if (W < 800) await d.tap(); else await d.click(); await pg.waitForTimeout(300);
    const ab = await pg.evaluate(() => { const x = document.querySelector('#mvBody .mv-falta-det'); const r = x.querySelector('summary').getBoundingClientRect(); return { open: x.open, alto: Math.round(r.height), ped: x.querySelector('.mv-falta-ped').getBoundingClientRect().height > 0 }; });
    chk('al tocarlo se abre y muestra los pedidos (summary de 44 px)', ab.open && ab.ped && ab.alto >= 44, ab);
  }
  const anchos = await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  chk('sin scroll horizontal a ' + W + ' px', anchos);
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) { await pg.$eval('#mvBody .mv-falta-box', (b) => b.scrollIntoView()); await pg.screenshot({ path: process.env.SHOT, fullPage: false }); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
