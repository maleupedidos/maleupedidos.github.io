/* Encargo 5: la pastilla «le toca $X · Cambiar» en la juntada desplegada de COBRANZA.
   MOTOR=webkit (393, toque) | chromium (1350). Sesión de admin de prueba, todo POST que escribe sale cortado.
   Mide por cada pastilla visible: tamaño de letra (12,5), que el texto no desborde, que quepa en el renglón, que «fijo»
   no quede pegado, y que debajo del dedo esté la pastilla (elementFromPoint). Cuenta cuántas midió (0 = verde falso). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW);
const REPO = path.join(__dirname, '..', '..');
const src = fs.readFileSync(path.join(REPO, '_tools/pruebas/escanear_claves_cuenta.js'), 'utf8');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const INIT = eval(src.slice(src.indexOf('const INIT = ') + 'const INIT = '.length, src.indexOf('const LEER')).trim().replace(/;$/, ''));
const BASE = process.env.BASE || 'http://localhost:8165/app.html', MOTOR = process.env.MOTOR || 'webkit';
const W = MOTOR === 'webkit' ? 393 : 1350;
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw[MOTOR].launch();
  const ctx = await br.newContext(MOTOR === 'webkit' ? { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1350, height: 900 } });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function', null, { timeout: 120000 });
  await pg.waitForTimeout(3000);
  await pg.evaluate(() => go('cobranza')); await pg.waitForTimeout(3000);
  /* Primero la juntada plegada de Cobranza (details.cobz-jnt-d), después su cuenta adentro (details.com-desp). */
  await pg.evaluate(() => [].forEach.call(document.querySelectorAll('#pg-ruta details.cobz-jnt-d'), (d) => { d.open = true; d.dispatchEvent(new Event('toggle')); }));
  await pg.waitForTimeout(1500);
  const nj = await pg.evaluate(() => { const ds = [].filter.call(document.querySelectorAll('.pg.on details.com-desp, #pg-ruta details.com-desp'), (d) => d.offsetParent); ds.forEach((d) => { d.open = true; d.dispatchEvent(new Event('toggle')); }); return ds.length; });
  await pg.waitForFunction(() => [].some.call(document.querySelectorAll('.jc-toca'), (b) => b.offsetParent), null, { timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(2000);
  const r = await pg.evaluate(() => [].filter.call(document.querySelectorAll('.jc-toca'), (b) => b.offsetParent).map((b) => {
    b.scrollIntoView({ block: 'center' });
    const cs = getComputedStyle(b), rb = b.getBoundingClientRect(), fila = b.closest('.com-fila'), rf = fila.getBoundingClientRect();
    const camb = b.querySelector('.jc-cambiar'), rc = camb && camb.getBoundingClientRect();
    const fijo = b.parentElement.querySelector('.jc-fijo-s'), rj = fijo && fijo.getBoundingClientRect();
    const hit = document.elementFromPoint(rb.left + rb.width / 2, rb.top + rb.height / 2);
    return { n: b.getAttribute('data-n'), t: b.textContent.replace(/\s+/g, ' ').trim(), fs: cs.fontSize, h: Math.round(rb.height), w: Math.round(rb.width),
      desborda: b.scrollWidth > b.clientWidth + 1, fuera: rb.right > rf.right + 0.5 || rb.left < rf.left - 0.5,
      cambDentro: !!rc && rc.right <= rb.right + 0.5 && rc.top >= rb.top - 0.5 && rc.bottom <= rb.bottom + 0.5,
      fijoGap: rj ? Math.round(rj.left - rb.right) : null, toque: !!hit && (hit === b || b.contains(hit)), hit: hit ? (hit.tagName + "." + String(hit.className && hit.className.baseVal != null ? hit.className.baseVal : hit.className).slice(0, 40) + " y=" + Math.round(rb.top)) : null };
  }));
  /* El toque, uno por uno (2/12: abrir solo el details de adentro deja la pastilla fuera del alto de la página: la
     juntada de Cobranza va plegada en details.cobz-jnt-d, que se abre primero, como el dedo). */
  const L = pg.locator('.jc-toca:visible');
  for (let i = 0; i < r.length; i++) {
    /* trial: Playwright hace el scroll y comprueba que el punto del toque caiga en la pastilla (si otra cosa la tapa,
       «intercepts pointer events» y falla), sin tocar. */
    const el = L.nth(i);
    try { if (MOTOR === 'webkit') await el.tap({ trial: true, timeout: 5000 }); else await el.click({ trial: true, timeout: 5000 }); r[i].toque = true; r[i].hit = undefined; }
    catch (e) { r[i].toque = false; r[i].hit = String(e.message).replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter((l) => !/waiting for element|is visible, enabled/.test(l)).slice(-5).join(' / ').slice(0, 400); }
  }
  if (r[0]) { await L.nth(0).scrollIntoViewIfNeeded(); await pg.waitForTimeout(300); }
  let mal = 0;
  r.forEach((x) => { const ok = x.fs === '12.5px' && !x.desborda && !x.fuera && x.cambDentro && x.h >= 36 && x.toque && (x.fijoGap == null || x.fijoGap >= 6);
    if (!ok) mal++; console.log('  ' + (ok ? 'ok ' : 'MAL') + ' ' + JSON.stringify(x)); });
  await pg.screenshot({ path: path.join(process.env.OUT || require('os').tmpdir(), 'pastilla_' + MOTOR + '_' + (BASE.includes('localhost') ? 'nuevo' : 'publicado') + '.png') });
  console.log(MOTOR + ' ' + W + ' · ' + nj + ' juntadas desplegadas · ' + r.length + ' pastillas medidas · ' + mal + ' MAL' + (errs.length ? ' · errores: ' + errs.join(' | ') : ''));
  await br.close(); process.exit(mal || !r.length ? 1 : 0);
})();
