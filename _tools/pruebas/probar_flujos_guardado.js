// Flujos: QUE NO SE PIERDA TRABAJO (tanda 9, 6/12/2026). Pedido del Organizador para el 7/12, el día que Tadeo trabaja
// sobre sus 13 flujos: cerrar la pestaña al toque, quedarse sin internet, el mismo flujo en la compu y el iPad, y volver a
// una versión anterior.
// La base es simulada y vive en Node (no en la página): sobrevive a recargar y la comparten dos equipos. Nunca los datos
// de Tadeo.
//   node _tools/pruebas/probar_flujos_guardado.js
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const T = ms => new Promise(r => setTimeout(r, ms));
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const J = x => JSON.parse(JSON.stringify(x));

/* La base simulada: el flujo, su sello (mtime), las versiones anteriores, y un interruptor de «sin internet». */
const BASE = { f: null, mt: 1, por: '', versiones: [], sinRed: false, guardados: 0 };
function reiniciarBase() {
  BASE.f = { id: 'prueba', titulo: 'Prueba de guardado', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
    pasos: [paso('c1', 'Uno', 260, 120, ['c2']), paso('c2', 'Dos', 260, 320, ['c3']), paso('c3', 'Tres', 260, 520)] };
  BASE.mt = 1; BASE.versiones = []; BASE.sinRed = false; BASE.guardados = 0;
}
function rpc(quien, fn, p) {
  if (BASE.sinRed) throw new Error('Failed to fetch');
  if (fn === 'flujos_pantalla') return [{ id: 'prueba', titulo: BASE.f.titulo, tema: 'Prueba', tipo: 'proceso', estado: BASE.f.estado || 'borrador', mtime: BASE.mt, actualizado_por: BASE.por, pasos: BASE.f.pasos.length }];
  if (fn === 'flujo_pantalla') return { ok: true, flujo: J(BASE.f), mtime: BASE.mt };
  if (fn === 'flujos_nombres_pantalla') return [];
  if (fn === 'flujo_guardar_directo') {
    if (String(p.antes) !== String(BASE.mt)) return { ok: false, conflicto: true, actualizado_por: BASE.por, mtime: BASE.mt };
    BASE.versiones.unshift({ n: BASE.versiones.length + 1, cuando: new Date().toISOString(), por: BASE.por, motivo: 'guardado', datos: J(BASE.f) });
    BASE.f = J(p.datos); BASE.mt++; BASE.por = quien; BASE.guardados++;
    return { ok: true, mtime: BASE.mt, actualizado: new Date().toISOString() };
  }
  if (fn === 'flujo_versiones_pantalla') return BASE.versiones.map(v => ({ n: v.n, cuando: v.cuando, por: v.por, motivo: v.motivo, cajas: v.datos.pasos.length, notas: 0, titulo: v.datos.titulo }));
  if (fn === 'flujo_version_pantalla') { const v = BASE.versiones.find(x => x.n === p.n); return v ? { ok: true, flujo: J(v.datos) } : { ok: false, error: 'no existe' }; }
  throw new Error('rpc desconocida: ' + fn);
}

async function equipo(br, quien, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles +
    '<script>window.cur="flujos";window._baseRpcCrudo=async(fn,{p})=>{const r=await window.__rpc(fn,p);if(r&&r.__error)throw new Error(r.__error);return r;};</script>' +
    '</head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  await ctx.exposeFunction('__rpc', (fn, p) => { try { return rpc(quien, fn, p); } catch (e) { return { __error: e.message }; } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html; charset=utf-8' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html; charset=utf-8' });
    return r.abort();
  });
  const e = { ctx, page, errs, quien };
  e.cargar = async (pg) => {
    pg = pg || e.page; e.page = pg;
    if (!pg.__conErr) { pg.on('pageerror', x => errs.push(x.message)); pg.__conErr = 1; }
    await pg.goto('http://flujos.test/#prueba');
    await pg.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
    await T(500);
    e.fr = pg.frames().find(x => x.url().includes('flujos.html'));
  };
  await e.cargar(page);
  return e;
}
const estado = e => e.fr.evaluate(() => ({ f: JSON.parse(JSON.stringify(S.f)), sucio: !!S.sucio, txt: (document.getElementById('guardado') || {}).textContent || '', avisos: [...document.querySelectorAll('.a-ayuda')].map(x => x.textContent) }));
const mover = (e, id, dx) => e.fr.evaluate(([id, dx]) => { const p = S.f.pasos.find(q => q.id === id); p.pos = { x: p.pos.x + dx, y: p.pos.y }; cambio(); }, [id, dx]);
const titular = (e, id, t) => e.fr.evaluate(([id, t]) => { S.f.pasos.find(q => q.id === id).titulo = t; cambio(); }, [id, t]);
const enBase = id => BASE.f.pasos.find(q => q.id === id);
async function esperar(cond, ms, que) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 8000)) { if (await cond()) return; await T(150); } throw new Error('no pasó a tiempo: ' + que); }
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };

(async () => {
  const br = await pw.chromium.launch();
  reiniciarBase();
  const pc = await equipo(br, 'compu', { viewport: { width: 1366, height: 900 } });

  // 1. Cerrar la pestaña enseguida de un cambio: antes de que pasen los 700 ms del guardado.
  const x0 = enBase('c1').pos.x;
  await mover(pc, 'c1', 40);
  await pc.page.close({ runBeforeUnload: false });
  await T(300);
  const enSeguida = enBase('c1').pos.x === x0 + 40;
  const pg2 = await pc.ctx.newPage(); await pc.cargar(pg2);
  await esperar(() => enBase('c1').pos.x === x0 + 40, 6000, 'el cambio no llegó a la base después de cerrar');
  const s1 = await estado(pc);
  assert(!s1.sucio && s1.f.pasos[0].pos.x === x0 + 40, 'cerrar: ' + JSON.stringify(s1.txt));
  pasa('cerrar la pestaña a los 0 s de mover una caja no pierde el cambio (' + (enSeguida ? 'se guardó al cerrar' : 'se recuperó al volver a abrir') + ')');

  // 2. Sin internet: avisa que quedó en el equipo, y al volver la conexión se sube solo.
  BASE.sinRed = true;
  await titular(pc, 'c2', 'Escrito sin internet');
  await T(1200);
  const s2 = await estado(pc);
  assert(/quedó en este equipo/.test(s2.txt) && enBase('c2').titulo === 'Dos', 'sin red: ' + s2.txt);
  BASE.sinRed = false;
  await pc.fr.evaluate(() => window.dispatchEvent(new Event('online')));
  await esperar(() => enBase('c2').titulo === 'Escrito sin internet', 6000, 'no se subió al volver la conexión');
  await esperar(async () => /Guardado/.test((await estado(pc)).txt), 4000, 'el cartel no volvió a «Guardado»');
  pasa('sin internet avisa «' + s2.txt + '» y al volver la conexión se sube solo');

  // 2b. Sin internet y además se cierra: al volver a abrir (con internet), se recupera y se sube.
  BASE.sinRed = true;
  await titular(pc, 'c3', 'Sin internet y cerrado');
  await T(1000);
  await pc.page.close({ runBeforeUnload: false });
  BASE.sinRed = false;
  const pg3 = await pc.ctx.newPage(); await pc.cargar(pg3);
  await esperar(() => enBase('c3').titulo === 'Sin internet y cerrado', 6000, 'no se recuperó lo escrito sin internet');
  pasa('sin internet y cerrando la pestaña: al volver a abrir se recupera y se sube');

  // 3. La compu y el iPad con el mismo flujo abierto.
  const ipad = await equipo(br, 'ipad', { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await mover(ipad, 'c2', 60);
  await esperar(() => enBase('c2').pos.x === 320, 5000, 'el iPad no guardó');
  await pc.fr.evaluate(() => window.dispatchEvent(new Event('focus')));
  await esperar(async () => (await estado(pc)).f.pasos[1].pos.x === 320, 5000, 'la compu no se enteró del cambio del iPad');
  const s3 = await estado(pc);
  assert(s3.avisos.some(a => /otro equipo/.test(a)), 'sin aviso: ' + JSON.stringify(s3.avisos));
  pasa('lo que mueve el iPad aparece en la compu sola, con el aviso «' + s3.avisos.find(a => /otro equipo/.test(a)) + '»');

  // 3b. Los dos editando a la vez, cosas distintas: no se pisan.
  await titular(pc, 'c1', 'Lo escribió la compu');
  await titular(ipad, 'c3', 'Lo escribió el iPad');
  await esperar(() => enBase('c1').titulo === 'Lo escribió la compu' && enBase('c3').titulo === 'Lo escribió el iPad', 8000, 'uno pisó al otro: ' + enBase('c1').titulo + ' / ' + enBase('c3').titulo);
  await T(800);
  await ipad.fr.evaluate(() => window.dispatchEvent(new Event('focus')));
  await esperar(async () => (await estado(ipad)).f.pasos[0].titulo === 'Lo escribió la compu', 5000, 'el iPad no trajo lo de la compu');
  pasa('compu e iPad escribiendo a la vez en cajas distintas: quedan las dos cosas, en la base y en las dos pantallas');

  // 4. Historial: ver las versiones y volver a una.
  const antes = J(BASE.f), nVers = BASE.versiones.length;
  await pc.fr.locator('#guardado').click(); await T(1500);
  await pc.fr.locator('#historial .hist-v').first().waitFor({ timeout: 4000 });
  const filas = await pc.fr.locator('#historial .hist-v').count();
  if (process.env.FOTO) await pc.page.screenshot({ path: process.env.FOTO });
  const primera = BASE.versiones[BASE.versiones.length - 1];   // la más vieja: los títulos de entrada
  const btn = pc.fr.locator('[data-volver-version="' + primera.n + '"]');
  await btn.click(); await btn.click();
  await esperar(() => enBase('c1').titulo === primera.datos.pasos[0].titulo && enBase('c3').titulo === primera.datos.pasos[2].titulo, 5000, 'no volvió a la versión');
  assert(BASE.versiones.length > nVers && JSON.stringify(BASE.versiones[0].datos.pasos) === JSON.stringify(antes.pasos), 'la versión de antes de volver no quedó en el historial');
  await pc.fr.evaluate(() => document.activeElement && document.activeElement.blur());
  await pc.page.keyboard.press('Control+z');
  await esperar(() => enBase('c1').titulo === 'Lo escribió la compu', 5000, 'Ctrl+Z no deshizo la vuelta');
  pasa('Historial: ' + filas + ' versiones; «Volver a esta» trae la vieja, la de antes queda en la lista y Ctrl+Z la deshace');

  const errs = pc.errs.concat(ipad.errs).filter(m => !/Failed to fetch/.test(m));
  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 6 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
