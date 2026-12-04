'use strict';
// Actividad (1065, v1480): la pantalla con la sesión de prueba del dueño, contra la base de verdad (solo lectura).
const pw = require(process.env.PW);
const sbses = require('C:/Tadeo Ustariz/Trabajo/Grupo Matriz/Maleu/maleupedidos.github.io/_tools/pruebas/sbses_guarda.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const D = process.env.FOTOS || __dirname;   // las capturas, afuera del repo: FOTOS=<scratchpad>
let ok = 0, mal = 0;
const chk = (c, m) => { if (c) { ok++; console.log('  ok  ' + m); } else { mal++; console.log('  MAL ' + m); } };
(async () => {
  const br = await pw.chromium.launch({ executablePath: process.env.CHROME });
  for (const W of [390, 1440]) {
    console.log('== ' + W + ' px');
    const movil = W < 800;
    const ctx = await br.newContext({ viewport: { width: W, height: movil ? 844 : 900 }, isMobile: movil, hasTouch: movil, timezoneId: 'America/Argentina/Buenos_Aires' });
    await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',nombre:'Tadeo Ustariz',ts:Date.now()}));localStorage.removeItem('mc_actividad');}catch(e){}
      window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SBSES, 'tadeo', []));
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
    await pg.goto('http://localhost:8187/app.html?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function' && typeof window.actPintar === 'function', null, { timeout: 120000 });
    await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.dueno, null, { timeout: 60000 }).catch(() => {});
    await T(1500);
    const menu = await pg.evaluate(() => { const b = document.querySelector('.bn[data-p="actividad"]'); return b ? !b.classList.contains('role-hidden') : null; });
    chk(menu === true, 'el dueño ve «Actividad» en el menú');
    await pg.evaluate(() => go('actividad'));
    await pg.waitForSelector('#p-actividad .act-lista, #p-actividad .act-vacio:not(:empty)', { timeout: 60000 });
    await pg.waitForFunction(() => !!document.querySelector('#p-actividad .act-lista'), null, { timeout: 60000 }).catch(() => {});
    const r0 = await pg.evaluate(() => ({
      on: document.getElementById('p-actividad').classList.contains('on') || getComputedStyle(document.getElementById('p-actividad')).display !== 'none',
      lab: (document.querySelector('#p-actividad .k-per-l') || {}).textContent,
      n: document.querySelectorAll('#p-actividad .act-l').length,
      lineas: [...document.querySelectorAll('#p-actividad .act-l')].slice(0, 6).map((l) => l.innerText.replace(/\s+/g, ' ').trim()),
      chips: [...document.querySelectorAll('#p-actividad .act-chips .pf-chip')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
      numeros: /\b(Home|Red|Pilar|Clubes)\|\d+|#\d{4}\b|N° ?\d/.test(document.getElementById('actBody').innerText),
      ancho: document.scrollingElement.scrollWidth <= window.innerWidth + 1,
      titulo: (document.querySelector('.mod-t, #modTitle, .hdr-t') || {}).textContent,
    }));
    console.log('  ' + r0.lab + ' · ' + r0.n + ' líneas · chips: ' + r0.chips.join(' | '));
    r0.lineas.forEach((t) => console.log('     ' + t));
    chk(/^Hoy/.test(r0.lab || ''), 'arranca en Hoy');
    chk(r0.n > 5, 'hay líneas (' + r0.n + ')');
    chk(r0.chips[0] === 'Todos' && r0.chips.length >= 3, 'chips: Todos + quien hizo algo');
    chk(!r0.numeros, 'ningún número de pedido en pantalla');
    chk(r0.ancho, 'no se desborda a lo ancho');
    await pg.screenshot({ path: D + '/act_' + W + '_hoy.png', fullPage: false });
    // Filtrar por Lucas
    const r1 = await pg.evaluate(() => {
      const b = [...document.querySelectorAll('#p-actividad .act-chips .pf-chip')].find((c) => /^Lucas/.test(c.innerText)); if (!b) return null;
      b.click();
      const ls = [...document.querySelectorAll('#p-actividad .act-l b')].map((x) => x.textContent);
      return { n: ls.length, todos: ls.every((t) => t === 'Lucas'), on: b.classList.contains('on') || !!document.querySelector('#p-actividad .act-chips .pf-chip.on[data-k="luqui"]') };
    });
    chk(r1 && r1.n > 0 && r1.todos, 'el chip Lucas deja solo lo de Lucas (' + (r1 && r1.n) + ')');
    // Ver el detalle (el conteo de 20)
    const r2 = await pg.evaluate(() => {
      const b = document.querySelector('#p-actividad .act-mas'); if (!b) return null;
      const txt = b.closest('.act-l').innerText; b.click();
      const l = [...document.querySelectorAll('#p-actividad .act-l')].find((x) => x.querySelector('.act-det'));
      return { antes: txt.replace(/\s+/g, ' ').slice(0, 90), det: l ? l.querySelectorAll('.act-det li').length : 0, primero: l ? l.querySelector('.act-det li').textContent : '' };
    });
    chk(r2 && r2.det > 1, 'el detalle se abre (' + (r2 && r2.det) + ' renglones: ' + (r2 && r2.primero) + ')');
    await pg.screenshot({ path: D + '/act_' + W + '_detalle.png', fullPage: false });
    // Todos de nuevo, y el interruptor de la tienda y el sistema (ayer: hubo tienda)
    await pg.evaluate(() => actQuien(''));
    await pg.evaluate(() => actMover(-1));
    await pg.waitForFunction(() => /^Ayer/.test((document.querySelector('#p-actividad .k-per-l') || {}).textContent) && !!document.querySelector('#p-actividad .act-lista'), null, { timeout: 60000 });
    const r3 = await pg.evaluate(() => {
      const n0 = document.querySelectorAll('#p-actividad .act-l').length, cb = document.querySelector('#p-actividad .act-sis input');
      if (cb) cb.click();
      const n1 = document.querySelectorAll('#p-actividad .act-l').length;
      const tienda = [...document.querySelectorAll('#p-actividad .act-l')].map((l) => l.innerText).filter((t) => /La tienda|El CRM/.test(t)).length;
      return { n0, n1, hay: !!cb, tienda, adelante: !document.querySelector('#p-actividad .k-per-b[aria-label="Siguiente"]').disabled };
    });
    chk(r3.hay && r3.n1 > r3.n0 && r3.tienda > 0, 'ayer: el interruptor suma la tienda y el CRM (' + r3.n0 + ' → ' + r3.n1 + ')');
    chk(r3.adelante, 'en Ayer se puede ir para adelante');
    await pg.screenshot({ path: D + '/act_' + W + '_ayer.png', fullPage: false });
    await pg.evaluate(() => actMover(1));
    const r4 = await pg.evaluate(() => ({ lab: document.querySelector('#p-actividad .k-per-l').textContent, adelante: !document.querySelector('#p-actividad .k-per-b[aria-label="Siguiente"]').disabled }));
    chk(/^Hoy/.test(r4.lab) && !r4.adelante, 'vuelve a Hoy y no deja ir al futuro');
    chk(!errs.length, 'sin errores de JS' + (errs.length ? ': ' + errs.slice(0, 2).join(' / ') : ''));
    await ctx.close();
  }
  await br.close();
  console.log(ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
