// Flujos: ENSAYO DEL DÍA DE TADEO (6/12/2026, para el 7/12: trabaja todo el día sobre sus 13 flujos). Encargo del Organizador.
// Como usuario, de punta a punta, en la compu (1366 de ancho, con el cajón del ERP abierto) y en el iPad (con el dedo):
//   armar un flujo de 15 cajas (pasos, preguntas con Sí/No, notas, un documento, una persona suelta), una llave acostada,
//   dos textos «ó» · alinear y distribuir · flechas con texto · mover medio flujo con el rectángulo · deshacer 10 y
//   rehacer 10 · contestar una pregunta, cargar un arreglo y pasar a «Aprobado» · recargar y comparar caja por caja.
// La base es simulada y vive en Node (sobrevive a la recarga). Nunca los flujos de Tadeo.
//   node _tools/pruebas/probar_flujos_ensayo.js [carpeta-de-fotos]
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const FOTOS = process.argv[2] || null;
const T = ms => new Promise(r => setTimeout(r, ms));
const J = x => JSON.parse(JSON.stringify(x));
const BASE = { f: null, mt: 1, versiones: [] };
function reiniciarBase() {
  BASE.f = { id: 'ensayo', titulo: 'Ensayo: un pedido de punta a punta', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
    pasos: [{ id: 'c1', titulo: 'Llega el pedido', quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x: 120, y: 80 }, siguientes: [] }] };
  BASE.mt = 1; BASE.versiones = [];
}
function rpc(fn, p) {
  if (fn === 'flujos_pantalla') return [{ id: 'ensayo', titulo: BASE.f.titulo, tema: 'Prueba', tipo: 'proceso', estado: BASE.f.estado || 'borrador', mtime: BASE.mt, actualizado_por: '', pasos: BASE.f.pasos.length }];
  if (fn === 'flujo_pantalla') return { ok: true, flujo: J(BASE.f), mtime: BASE.mt };
  if (fn === 'flujos_nombres_pantalla') return [];
  if (fn === 'flujo_guardar_directo') {
    if (String(p.antes) !== String(BASE.mt)) return { ok: false, conflicto: true, mtime: BASE.mt };
    BASE.versiones.unshift({ n: BASE.versiones.length + 1, datos: J(BASE.f) }); BASE.f = J(p.datos); BASE.mt++;
    return { ok: true, mtime: BASE.mt, actualizado: new Date().toISOString() };
  }
  if (fn === 'flujo_versiones_pantalla') return [];
  throw new Error('rpc desconocida: ' + fn);
}
async function equipo(br, opc, cajon) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  // El cajón lateral del ERP abierto: el contenido se corre 208 px (así lo usa Tadeo).
  const corre = cajon ? '<style>#p-flujos{margin-left:208px!important;width:calc(100% - 208px)!important}</style>' : '';
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + corre +
    '<script>window.cur="flujos";window._esDueno=()=>true;window.SESSION={nombre:"Tadeo"};window._baseRpcCrudo=async(fn,{p})=>{const r=await window.__rpc(fn,p);if(r&&r.__error)throw new Error(r.__error);return r;};</script>' +
    '</head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#ensayo"></iframe></div><div class="statusbar">Estado</div></body></html>';
  await ctx.exposeFunction('__rpc', (fn, p) => { try { return rpc(fn, p); } catch (e) { return { __error: e.message }; } });
  const errs = [];
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html; charset=utf-8' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html; charset=utf-8' });
    return r.abort();
  });
  page.on('pageerror', x => errs.push(x.message));
  const e = { ctx, page, errs };
  e.cargar = async () => {
    await e.page.goto('http://flujos.test/#ensayo');
    await e.page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
    await T(600);
    e.fr = e.page.frames().find(x => x.url().includes('flujos.html'));
  };
  await e.cargar();
  return e;
}
async function esperar(cond, ms, que) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 8000)) { if (await cond()) return; await T(150); } throw new Error('no pasó a tiempo: ' + que); }
const limpio = f => { f = J(f); delete f.actualizado; return f; };

async function ensayo(br, nombre, opc, tactil) {
  reiniciarBase();
  const e = await equipo(br, opc, !tactil), page = e.page;
  const fr = () => e.fr;
  const cdp = tactil ? await e.ctx.newCDPSession(page) : null;
  const res = [], paso = m => { res.push(m); console.log('PASS [' + nombre + '] ' + m); };
  const toca = async sel => { process.env.DBG && console.log('toca', sel); const l = fr().locator(sel).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); try { if (tactil) await l.tap({ timeout: 8000 }); else await l.click({ timeout: 8000 }); } catch (er) { await page.screenshot({ path: path.join(require('os').tmpdir(), 'ensayo_falla.png') }); console.log('FALLA TOCAR', sel, await fr().evaluate(() => [S.sel, document.body.className]), await fr().evaluate(s => { const R = e => { const q = e && e.getBoundingClientRect(); return q && [Math.round(q.left), Math.round(q.right), Math.round(q.top), Math.round(q.bottom)]; }; const l = document.getElementById('lienzo'); return JSON.stringify({ lienzo: R(l), cuerpo: R(document.getElementById('cuerpo')), editor: R(document.getElementById('editor')), caja: R(document.querySelector(s)), sl: l.scrollLeft, max: l.scrollWidth - l.clientWidth, plano: R(document.getElementById('plano')) }); }, sel)); throw er; } await T(250); };
  const sf = () => fr().evaluate(() => JSON.parse(JSON.stringify(S.f)));
  const ifr = async () => page.locator('#flujosFrame').boundingBox();
  const centroDe = async sel => { const b = await ifr(), r = await fr().evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, l: q.left, t: q.top, w: q.width, h: q.height }; }, sel); return { x: r.x + b.x, y: r.y + b.y, l: r.l + b.x, t: r.t + b.y, w: r.w, h: r.h }; };
  async function arrastre(a, b, esperarAntes) {
    if (!tactil) { await page.mouse.move(a.x, a.y); await page.mouse.down(); if (esperarAntes) await T(esperarAntes); await page.mouse.move(b.x, b.y, { steps: 14 }); await page.mouse.up(); await T(500); return; }
    const t = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y, id: 1 }] : [] });
    await t('touchStart', a); if (esperarAntes) await T(esperarAntes);
    for (let i = 1; i <= 14; i++) { await t('touchMove', { x: a.x + (b.x - a.x) * i / 14, y: a.y + (b.y - a.y) * i / 14 }); await T(16); }
    await t('touchEnd'); await T(500);
  }
  const nueva = async forma => { await toca('[data-paleta]'); await toca('[data-nueva-forma="' + forma + '"]'); };
  const nombrar = async t => { const i = fr().locator('#e_titulo:visible, #e_texto:visible').first(); await i.fill(t); await T(150); };

  // 1. Armar el flujo: 15 cajas.
  await toca('[data-caja="c1"]');
  for (const t of ['Lo anota Lucas', 'Se arma la bolsa', 'Sale el reparto', 'Se cobra']) { await nueva('paso'); await nombrar(t); }
  for (const t of ['¿Pagó por transferencia?', '¿Lo entregamos hoy?']) { await nueva('decision'); await nombrar(t); await toca('[data-si-no]'); }
  for (const t of ['Ojo: los sábados no hay reparto', 'Esto lo revisa Tadeo']) { await nueva('nota'); await nombrar(t); }
  await nueva('documento'); await nombrar('Factura C');
  await page.keyboard.press('Escape'); await toca('[data-paleta]'); await toca('[data-nueva-forma="persona"]'); await nombrar('Proveedor (suelta)');
  let f = await sf();
  const persona = f.pasos.find(p => p.titulo === 'Proveedor (suelta)');
  const llegan = f.pasos.some(p => (p.siguientes || []).some(s => s.a === persona.id));
  assert(f.pasos.length === 15 && persona && !persona.siguientes.length && !llegan, 'cajas: ' + f.pasos.length + ' ' + JSON.stringify(f.pasos.map(p => p.titulo)));
  const dec = f.pasos.filter(p => p.forma === 'decision');
  assert(dec.length === 2 && dec.every(d => d.siguientes.length === 2 && d.siguientes.map(s => s.si).sort().join() === 'No,Sí'), 'Sí/No: ' + JSON.stringify(dec.map(d => d.siguientes)));
  paso('15 cajas: 5 pasos, 2 preguntas con su Sí y su No, 2 notas, un documento y una persona suelta (sin flechas)');

  // Anotaciones: la llave acostada (R) y dos textos «ó».
  await page.keyboard.press('Escape'); await T(200);
  await toca('[data-paleta]'); await toca('[data-nueva-anot="llave"]');
  await fr().evaluate(() => document.activeElement && document.activeElement.blur());
  if (tactil) { const id = await fr().evaluate(() => S.anot); await fr().locator('#a_ang').fill('90'); await fr().locator('#a_ang').dispatchEvent('change'); await T(300); }
  else { await page.keyboard.press('r'); await T(300); }
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Escape'); await T(150);
    await toca('[data-paleta]'); await toca('[data-nueva-anot="texto"]'); await T(200);
    const ed = fr().locator('#plano .a-edit');
    if (await ed.count()) { await ed.fill('ó'); await ed.press('Control+Enter').catch(() => {}); }
    else { await fr().locator('#a_texto').fill('ó'); }
    await T(300);
  }
  f = await sf();
  const llave = (f.anotaciones || []).find(a => a.tipo === 'llave'), textos = (f.anotaciones || []).filter(a => a.tipo === 'texto');
  assert(llave && llave.ang % 180 === 90 && textos.length === 2 && textos.every(t => t.texto === 'ó'), 'anotaciones: ' + JSON.stringify(f.anotaciones));
  paso('la llave acostada (' + llave.ang + '°) y dos textos «ó»' + (tactil ? ' (giro desde el panel)' : ' (giro con la R)'));
  if (FOTOS) await page.screenshot({ path: path.join(FOTOS, 'ensayo_' + nombre + '_armado.png') });

  // 2. Alinear y distribuir: las dos notas y el documento, a la izquierda y repartidas en vertical.
  await page.keyboard.press('Escape'); await T(200);
  const tres = f.pasos.filter(p => p.forma === 'nota' || p.forma === 'documento').map(p => 'c:' + p.id);
  // (7/12) La barra se esconde si lo elegido quedó todo fuera de la vista: se las trae a la vista, como quien las eligió mirándolas.
  await fr().evaluate(ks => { setMulti(ks); llevarAVista(ks[1].slice(2)); }, tres); await T(400);
  await toca('#selbar [data-alin-menu]'); await toca('#selbar [data-alin="izq"]');
  await toca('#selbar [data-alin-menu]'); await toca('#selbar [data-alin="dv"]');
  f = await sf();
  const tp = tres.map(k => f.pasos.find(p => 'c:' + p.id === k)).sort((a, b) => a.pos.y - b.pos.y);
  const alto = await fr().evaluate(ids => ids.map(i => document.querySelector('#plano [data-caja="' + i + '"]').offsetHeight), tp.map(p => p.id));
  const h1 = tp[1].pos.y - tp[0].pos.y - alto[0], h2 = tp[2].pos.y - tp[1].pos.y - alto[1];
  assert(new Set(tp.map(p => p.pos.x)).size === 1 && Math.abs(h1 - h2) <= 1, 'alinear: ' + JSON.stringify({ x: tp.map(p => p.pos.x), h1, h2 }));
  paso('alinear a la izquierda y distribuir en vertical (mismo x, huecos de ' + h1 + ' px)');

  // 3. Flechas con texto: «Se cobra» → «Factura C», con el texto «con factura».
  await page.keyboard.press('Escape'); await T(200);
  const cobra = f.pasos.find(p => p.titulo === 'Se cobra'), fact = f.pasos.find(p => p.titulo === 'Factura C');
  await toca('[data-caja="' + cobra.id + '"]');
  await fr().locator('[data-agregar-flecha]').selectOption(fact.id); await T(400);
  const j = (await sf()).pasos.find(p => p.id === cobra.id).siguientes.findIndex(s => s.a === fact.id);
  assert(j >= 0, 'no se creó la flecha');
  await page.keyboard.press('Escape'); await T(200);
  const fl = await fr().evaluate(c => { const pts = S.pflCamino[c]; const q = puntoEn(pts, .5); return q; }, cobra.id + ':' + j);
  // Como haría Tadeo: correr la pantalla hasta ver la flecha (la caja de destino quedó lejos, a la derecha).
  const pfl = await fr().evaluate(q => {
    const l = document.getElementById('lienzo'), c = document.getElementById('cuerpo'), L = l.getBoundingClientRect();
    let r = document.getElementById('plano').getBoundingClientRect();
    l.scrollLeft += r.left + q.x * S.zoom - (L.left + L.width / 2); c.scrollTop += r.top + q.y * S.zoom - (L.top + L.height / 2);
    r = document.getElementById('plano').getBoundingClientRect();
    return { x: r.left + q.x * S.zoom, y: r.top + q.y * S.zoom };
  }, fl);
  await T(300);
  const b0 = await ifr();
  await page.mouse.dblclick(pfl.x + b0.x, pfl.y + b0.y); await T(400);
  const ie = fr().locator('#plano .etq-edit').first();
  await ie.fill('con factura'); await ie.press('Enter'); await T(500);
  f = await sf();
  assert(f.pasos.find(p => p.id === cobra.id).siguientes[j].si === 'con factura', 'texto de la flecha: ' + JSON.stringify(f.pasos.find(p => p.id === cobra.id).siguientes));
  paso('flecha nueva desde el panel y su texto escrito con doble ' + (tactil ? 'toque' : 'clic') + ' («con factura»)');

  // 4. Mover medio flujo con el rectángulo: todo lo que está a la derecha de la primera columna, 120 px abajo.
  await page.keyboard.press('Escape'); await T(200);
  const antesMover = await sf();
  if (await fr().locator('#editor [data-cerrar]:visible').count()) await toca('#editor [data-cerrar]');   // como Tadeo: «Listo» para tener lugar
  if (tactil) await fr().evaluate(() => { S.zoomAuto = true; S.zoomAplicado = null; aplicarZoom(); }); else await page.keyboard.press('Alt+1');
  await T(600);
  const zona = await fr().evaluate(() => {
    const L = document.getElementById('lienzo').getBoundingClientRect(), r = document.getElementById('plano').getBoundingClientRect();
    const xs = S.f.pasos.map(p => p.pos.x).sort((a, b) => a - b), mx = xs[Math.floor(xs.length / 2)];
    const x1 = Math.min(L.right, r.right) - 6;
    return { x0: Math.max(L.left + 10, (Math.max(L.left, r.left) + x1) / 2), y0: Math.max(L.top, r.top) + 6, x1, y1: Math.min(L.bottom, r.bottom) - 6 };
  });
  const bb = await ifr();
  await arrastre({ x: zona.x0 + bb.x, y: zona.y0 + bb.y }, { x: zona.x1 + bb.x, y: zona.y1 + bb.y }, tactil ? 650 : 0);
  const elegidasN = await fr().evaluate(() => elegidas().length);
  assert(elegidasN >= 3, 'el rectángulo eligió ' + elegidasN);
  // Se agarra una caja elegida que se vea entera (no tapada por la barrita ni fuera de la pantalla).
  const una = await fr().evaluate(() => { const L = document.getElementById('lienzo').getBoundingClientRect();
    return (elegidas().filter(k => k[0] === 'c').map(k => k.slice(2)).find(id => { const q = document.querySelector('#plano [data-caja="' + id + '"]').getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      const e = document.elementFromPoint(x, y); return x > L.left && x < L.right && y > L.top && y < L.bottom - 70 && e && e.closest('[data-caja="' + id + '"]'); }) || null); });
  assert(una, 'ninguna caja elegida quedó a la vista para agarrarla');
  const c0 = await centroDe('#plano [data-caja="' + una + '"]'), z = await fr().evaluate(() => S.zoom);
  await arrastre({ x: c0.x, y: c0.y }, { x: c0.x, y: c0.y + 120 * z }, 0);
  f = await sf();
  const dys = f.pasos.map(p => { const a = antesMover.pasos.find(q => q.id === p.id); return a ? Math.round(p.pos.y - a.pos.y) : 0; }).filter(d => d), movidas = dys.length;
  assert(new Set(dys).size === 1 && dys[0] > 40, 'no se movieron juntas: ' + JSON.stringify(dys));
  const quietas = f.pasos.filter(p => { const a = antesMover.pasos.find(q => q.id === p.id); return a && p.pos.y === a.pos.y; }).length;
  assert(movidas >= 3 && quietas >= 3, 'mover medio flujo: ' + movidas + ' movidas, ' + quietas + ' quietas');
  paso('rectángulo sobre medio flujo (' + elegidasN + ' elegidas) y se mueven juntas (' + movidas + ' cajas bajaron, ' + quietas + ' quedaron)');

  // 5. Deshacer 10 y rehacer 10.
  await page.keyboard.press('Escape'); await T(200);
  const fin = limpio(await sf());
  for (let i = 0; i < 10; i++) await toca('[data-deshacer="0"]');
  const atras = limpio(await sf());
  for (let i = 0; i < 10; i++) await toca('[data-deshacer="1"]');
  const otraVez = limpio(await sf());
  const difs = []; const cmp = (a, b, k) => { if (JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { new Set([...Object.keys(a), ...Object.keys(b)]).forEach(x => cmp(a[x], b[x], k + '.' + x)); } else difs.push(k + ': ' + JSON.stringify(a) + ' → ' + JSON.stringify(b)); };
  cmp(fin, otraVez, 'f');
  assert(JSON.stringify(atras) !== JSON.stringify(fin) && !difs.length, 'deshacer/rehacer no volvió al mismo lugar: ' + difs.slice(0, 6).join(' | '));
  paso('deshacer 10 veces y rehacer 10: vuelve exactamente a donde estaba');

  // 6. Contestar una pregunta, cargar un arreglo hecho, poner todo en verde y aprobar.
  await toca('#tabs [data-vista="preguntas"]');
  await toca('[data-q-nueva]');
  await fr().locator('[data-k="texto"]').last().fill('Contame cómo sabés que pagó');
  await fr().locator('[data-k="respuesta"]').last().fill('Lo veo en Galicia');
  await toca('[data-k="respondida"]');
  await toca('#tabs [data-vista="arreglos"]');
  await toca('[data-a-nuevo]');
  await fr().locator('[data-a][data-k="texto"]').last().fill('Avisar por Telegram cuando entra la transferencia').catch(() => {});
  await fr().locator('select[data-a][data-k="estado"]').last().selectOption('hecho'); await T(300);
  await toca('#tabs [data-vista="diagrama"]');
  const pasosIds = (await sf()).pasos.filter(p => !p.forma || p.forma === 'paso').map(p => p.id);
  for (const id of pasosIds) {
    await page.keyboard.press('Escape'); await fr().evaluate(id => llevarAVista(id), id); await T(450);   // como Tadeo: correr la pantalla hasta la caja
    // Se toca la parte que se ve de la caja (otra puede haber quedado encima al mover medio flujo).
    const pv = await fr().evaluate(id => { const el = document.querySelector('#plano [data-caja="' + id + '"]'), q = el.getBoundingClientRect();
      for (const fy of [.5, .25, .75]) for (const fx of [.5, .2, .8, .1, .9]) { const x = q.left + q.width * fx, y = q.top + q.height * fy, e = document.elementFromPoint(x, y); if (e && e.closest('[data-caja]') === el) return { x, y }; }
      return null; }, id);
    assert(pv, 'la caja ' + id + ' quedó tapada entera');
    const bq = await ifr();
    if (tactil) await page.touchscreen.tap(pv.x + bq.x, pv.y + bq.y); else await page.mouse.click(pv.x + bq.x, pv.y + bq.y);
    await T(300);
    // (tanda C) «Listo» cierra el panel: como Tadeo, lo abre con la franja de la derecha para cambiar el estado
    if (await fr().evaluate(() => document.body.classList.contains('der-cerrada'))) await toca('#editor [data-plegar]');
    await toca('[data-estado="ok"]');
  }
  await page.keyboard.press('Escape'); await T(200);
  await toca('#btnDatos');
  await fr().locator('#d_estado').selectOption('aprobado'); await T(400);
  await toca('[data-aprobar]'); await T(1200);
  await esperar(() => BASE.f.estado === 'aprobado', 6000, 'no quedó aprobado en la base');
  f = await sf();
  assert(f.preguntas.length === 1 && f.preguntas[0].respondida && f.arreglos.length === 1 && f.arreglos[0].estado === 'hecho', 'preguntas/arreglos: ' + JSON.stringify([f.preguntas, f.arreglos]));
  paso('pregunta contestada, arreglo hecho, ' + pasosIds.length + ' pasos en «Coincide» y el flujo pasó a «Aprobado» (con quién: ' + ((BASE.f.aprobaciones || []).slice(-1)[0] || {}).por + ')');

  // 7. Recargar y comparar caja por caja con lo que había en pantalla.
  await esperar(async () => !(await fr().evaluate(() => S.sucio || S.guardando)), 5000, 'quedó algo sin guardar');
  const antes = limpio(await sf());
  await e.cargar();
  const despues = limpio(await sf());
  const dif = [];
  antes.pasos.forEach(p => { const q = despues.pasos.find(x => x.id === p.id); if (JSON.stringify(p) !== JSON.stringify(q)) dif.push(p.id); });
  (antes.anotaciones || []).forEach(a => { const q = (despues.anotaciones || []).find(x => x.id === a.id); if (JSON.stringify(a) !== JSON.stringify(q)) dif.push(a.id); });
  assert(!dif.length && JSON.stringify(antes) === JSON.stringify(despues), 'después de recargar cambió: ' + dif.join());
  paso('recargado: ' + antes.pasos.length + ' cajas y ' + (antes.anotaciones || []).length + ' anotaciones idénticas, una por una');
  if (FOTOS) await page.screenshot({ path: path.join(FOTOS, 'ensayo_' + nombre + '_final.png') });
  // Aprobado: el historial se puede mirar (sin «Volver a esta») y la barrita de abajo no deja rayitas sueltas.
  await toca('#btnDatos');
  const apr = await fr().evaluate(() => ({ hist: !!(document.querySelector('#editor [data-historial]') || {}).offsetParent,
    rayas: [...document.querySelectorAll('.flota-sep')].filter(e => e.offsetParent).length }));
  assert(apr.hist && !apr.rayas, 'aprobado: ' + JSON.stringify(apr));
  paso('aprobado: el «Historial de versiones» sigue a mano y la barra de abajo queda limpia');

  const errs = e.errs;
  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await e.ctx.close();
  return res.length;
}

(async () => {
  const br = await pw.chromium.launch();
  const a = await ensayo(br, 'compu', { viewport: { width: 1366, height: 900 } }, false);
  const b = await ensayo(br, 'ipad', { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
  await br.close();
  console.log((a + b) + ' de 18 bien');
})().catch(e => { console.error('FAIL', e.message.split(String.fromCharCode(10))[0], 'línea', (e.stack.match(/probar_flujos_ensayo.js:(\d+)/) || [])[1]); process.exit(1); });
