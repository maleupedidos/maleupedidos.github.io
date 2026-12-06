// Auditoría de paridad con Miro (6/12/2026): prueba en vivo los ítems automatizables de _tools/pruebas/miro-checklist.md
// contra flujos.html (o FLUJOS_HTML=<ruta> para auditar una versión congelada). Base simulada en memoria: nunca los datos
// de Tadeo. Clics, teclas y toques reales (iPad con CDP Input.dispatchTouchEvent).
//   node _tools/pruebas/auditar_miro.js            → imprime un JSON { item: { estado, nota } } (✅ / ❌ / ?)
//   FLUJOS_HTML=…/flujos_v1507.html node _tools/pruebas/auditar_miro.js
// El resultado razonado (con N/A y lo que se clasificó leyendo el código) vive en _tools/pruebas/miro-paridad.md.
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Auditoría Miro', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [
    { id: 'K', tipo: 'caja', pos: { x: 900, y: 520 }, w: 200, h: 120, titulo: 'Zona', color: 'crema' },
    { id: 'T', tipo: 'texto', pos: { x: 900, y: 100 }, w: 160, texto: 'Nota suelta' },
    { id: 'L', tipo: 'llave', pos: { x: 40, y: 100 }, w: 24, h: 200, ang: 0 },
    { id: 'F', tipo: 'flecha', de: { x: 100, y: 700 }, a: { x: 360, y: 700 }, forma: 'recta', linea: 'solida' }],
  pasos: [paso('c1', 'Uno', 260, 120, ['c2']), paso('c2', 'Dos', 260, 320), paso('c3', 'Tres', 620, 120), paso('c4', 'Cuatro', 620, 320)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>const BASE=' + JSON.stringify(JSON.stringify(FLOW)) + ';let f=JSON.parse(BASE);let mt=1;window.__guardados=[];window.__reset=()=>{f=JSON.parse(BASE);mt++;};'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(String(p.antes)!==String(mt))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt};f=p.datos;mt++;window.__guardados.push(1);return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
    + '</script></head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html; charset=utf-8' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html; charset=utf-8' });
    return r.abort();
  });
  await page.goto('http://flujos.test/#prueba');
  const A = { ctx, page, errs };
  await recargar(A);
  return A;
}
// Vuelve a la base de arranque: resetea la base simulada y recarga solo el iframe.
async function recargar(A) {
  const { page } = A;
  // Primero se descarga el iframe (al irse guarda lo pendiente), y recién después se resetea la base.
  await page.evaluate(() => { document.getElementById('flujosFrame').src = 'about:blank'; });
  await T(400);
  await page.evaluate(() => { window.__reset(); document.getElementById('flujosFrame').src = '/flujos.html?r=' + Math.random() + '#prueba'; });
  await T(300);
  await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
  await T(500);
  A.fr = page.frames().find(x => x.url().includes('flujos.html'));
  const n = await A.fr.evaluate(() => S.f.pasos.length + (S.f.anotaciones || []).length);
  if (n !== 8) throw Error('la base no arrancó limpia: ' + n + ' objetos');
  // Se audita con el zoom y el scroll de arranque (todo el flujo a la vista).
}
const T = ms => new Promise(r => setTimeout(r, ms));
const est = fr => fr.evaluate(() => {
  const L = document.getElementById('lienzo'), C = document.getElementById('cuerpo'), sb = document.getElementById('selbar');
  return {
    n: S.f.pasos.length, na: (S.f.anotaciones || []).length, sel: S.sel, anot: S.anot, flSel: S.flSel || null,
    multi: (typeof elegidas === 'function' ? elegidas() : []).slice().sort(), zoom: +S.zoom.toFixed(3),
    sx: L ? L.scrollLeft : 0, sy: C ? C.scrollTop : 0, nueva: !!S.nuevaFlecha,
    pos: Object.fromEntries(S.f.pasos.map(p => [p.id, p.pos ? [Math.round(p.pos.x), Math.round(p.pos.y)] : null]).concat((S.f.anotaciones || []).map(a => ['a:' + a.id, a.pos ? [Math.round(a.pos.x), Math.round(a.pos.y), a.w, a.h, a.ang || 0] : [a.de && a.de.x, a.de && a.de.y]]))),
    grupos: S.f.pasos.filter(p => p.grupo).length, foco: (document.activeElement || {}).tagName, focoId: (document.activeElement || {}).id || '',
    selbar: !!(sb && sb.getBoundingClientRect().width > 0 && getComputedStyle(sb).display !== 'none' && getComputedStyle(sb).visibility !== 'hidden'),
    orden: (S.f.anotaciones || []).map(a => a.id).join(','), hist: HIST.atras.length,
    editando: !!document.querySelector('#plano [contenteditable="true"], #plano textarea, #plano input')
  };
});
const bb = (A, sel) => A.page.frameLocator('#flujosFrame').locator(sel).first().boundingBox();
const centro = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
async function clic(A, sel, mods) {
  const c = centro(await bb(A, sel));
  for (const m of mods || []) await A.page.keyboard.down(m);
  await A.page.mouse.click(c.x, c.y);
  for (const m of mods || []) await A.page.keyboard.up(m);
  await T(300);
}
// Un lugar vacío del lienzo (en la página): a la derecha de c3 y arriba de K.
async function vacio(A) { const b = await bb(A, '[data-caja="c3"]'); return { x: b.x + b.width + 60, y: b.y + b.height + 30 }; }
async function arrastrar(A, a, b, opc = {}) {
  const { page } = A;
  for (const m of opc.mods || []) await page.keyboard.down(m);
  await page.mouse.move(a.x, a.y); await page.mouse.down({ button: opc.button || 'left' });
  if (opc.espera) await T(opc.espera);
  await page.mouse.move(b.x, b.y, { steps: 14 }); await T(80);
  await page.mouse.up({ button: opc.button || 'left' });
  for (const m of opc.mods || []) await page.keyboard.up(m);
  await T(400);
}
// El medio de la flecha c1 → c2 (vertical: su caja mide 0 de ancho y Playwright no la da por visible).
async function medioFlecha(A) { const a = await bb(A, '[data-caja="c1"]'), b = await bb(A, '[data-caja="c2"]'); return { x: a.x + a.width / 2, y: (a.y + a.height + b.y) / 2 }; }
async function tecla(A, k) { await A.page.keyboard.press(k); await T(350); }
const R = {};
const marcar = (id, estado, nota) => { R[id] = { estado, nota }; console.error((estado === '✅' ? 'ok ' : estado === '❌' ? 'NO ' : '?  ') + id + ' — ' + nota); };
const dif = (a, b) => Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

async function compu(br) {
  const A = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  const probar = async (id, fn) => { if (process.env.PROBAR && !new RegExp(process.env.PROBAR).test(id)) return; try { await recargar(A); await fn(); } catch (e) { marcar(id, '?', 'la prueba reventó: ' + e.message.split('\n')[0]); } };

  // ── 1. Herramientas de una tecla, con nada elegido: ¿cambia algo?
  for (const k of ['v', 'h', 't', 'n', 's', 'r', 'o', 'l', 'd', 'p', 'e', 'c', 'f', 'm', 'g', '1', '2']) {
    await probar('tecla ' + k.toUpperCase(), async () => {
      await A.page.mouse.click((await vacio(A)).x, (await vacio(A)).y); await T(200);
      const a = await est(A.fr); await tecla(A, k); const b = await est(A.fr);
      const d = dif(a, b).filter(x => !['foco', 'focoId', 'hist'].includes(x));
      marcar('tecla ' + k.toUpperCase(), d.length ? '?' : '❌', d.length ? 'cambió: ' + d.join(',') : 'no hace nada');
    });
  }
  // ── Generales
  await probar('Ctrl+Z / Ctrl+Shift+Z', async () => {
    const p0 = (await est(A.fr)).pos.c3, c = centro(await bb(A, '[data-caja="c3"]'));
    await arrastrar(A, c, { x: c.x + 120, y: c.y + 80 });
    const p1 = (await est(A.fr)).pos.c3; await tecla(A, 'Control+z'); const p2 = (await est(A.fr)).pos.c3;
    await tecla(A, 'Control+Shift+z'); const p3 = (await est(A.fr)).pos.c3; await tecla(A, 'Control+z'); await tecla(A, 'Control+y'); const p4 = (await est(A.fr)).pos.c3;
    const ok = JSON.stringify(p2) === JSON.stringify(p0) && JSON.stringify(p3) === JSON.stringify(p1) && JSON.stringify(p4) === JSON.stringify(p1);
    marcar('Ctrl+Z / Ctrl+Shift+Z', ok ? '✅' : '❌', 'mover c3, deshacer, rehacer (y Ctrl+Y): ' + JSON.stringify([p0, p1, p2, p3, p4]));
  });
  await probar('Ctrl+C / Ctrl+V', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Control+c'); await tecla(A, 'Control+v'); const b = await est(A.fr);
    marcar('Ctrl+C / Ctrl+V', b.n === a.n + 1 ? '✅' : '❌', 'paso elegido: ' + a.n + ' → ' + b.n);
  });
  await probar('Ctrl+C / Ctrl+V anotación', async () => {
    await clic(A, '#plano div[data-anot="T"]'); const a = await est(A.fr); await tecla(A, 'Control+c'); await tecla(A, 'Control+v'); const b = await est(A.fr);
    marcar('Ctrl+C / Ctrl+V anotación', b.na === a.na + 1 ? '✅' : '❌', 'texto elegido: ' + a.na + ' → ' + b.na);
  });
  await probar('Ctrl+C / Ctrl+V varios', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); const a = await est(A.fr);
    await tecla(A, 'Control+c'); await tecla(A, 'Control+v'); const b = await est(A.fr);
    marcar('Ctrl+C / Ctrl+V varios', b.n === a.n + 2 ? '✅' : '❌', 'dos elegidos (' + a.multi.join(' ') + '): ' + a.n + ' → ' + b.n);
  });
  await probar('Ctrl+X', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Control+x'); const b = await est(A.fr); await tecla(A, 'Control+v'); const c = await est(A.fr);
    marcar('Ctrl+X', b.n === a.n - 1 && c.n === a.n ? '✅' : '❌', 'cortar: ' + a.n + ' → ' + b.n + ', pegar → ' + c.n);
  });
  await probar('Ctrl+D', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Control+d'); const b = await est(A.fr);
    marcar('Ctrl+D', b.n === a.n + 1 ? '✅' : '❌', 'paso: ' + a.n + ' → ' + b.n);
  });
  await probar('Alt+arrastrar', async () => {
    const a = await est(A.fr), c = centro(await bb(A, '[data-caja="c3"]'));
    await arrastrar(A, c, { x: c.x + 200, y: c.y + 150 }, { mods: ['Alt'] }); const b = await est(A.fr);
    const ok = b.n === a.n + 1 && JSON.stringify(b.pos.c3) === JSON.stringify(a.pos.c3);
    marcar('Alt+arrastrar', ok ? '✅' : '❌', 'pasos ' + a.n + ' → ' + b.n + ', c3 ' + JSON.stringify(a.pos.c3) + ' → ' + JSON.stringify(b.pos.c3));
  });
  await probar('Alt+flechas', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Alt+ArrowRight'); const b = await est(A.fr);
    marcar('Alt+flechas', b.n === a.n + 1 ? '✅' : '❌', 'pasos ' + a.n + ' → ' + b.n);
  });
  await probar('Ctrl+clic suma', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Control']); await clic(A, '#plano div[data-anot="T"]', ['Control']); const b = await est(A.fr);
    marcar('Ctrl+clic suma', b.multi.length === 3 ? '✅' : '❌', 'elegidas: ' + b.multi.join(' '));
  });
  await probar('Shift+clic suma', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); const b = await est(A.fr);
    marcar('Shift+clic suma', b.multi.length === 2 ? '✅' : '❌', 'elegidas: ' + b.multi.join(' '));
  });
  await probar('Ctrl+A', async () => {
    await A.page.mouse.click((await vacio(A)).x, (await vacio(A)).y); await T(200); await tecla(A, 'Control+a'); const b = await est(A.fr);
    marcar('Ctrl+A', b.multi.length >= 8 ? '✅' : '❌', 'elegidas: ' + (b.multi.join(' ') || 'ninguna'));
  });
  await probar('Enter edita', async () => {
    await clic(A, '[data-caja="c3"]'); await tecla(A, 'Enter'); const b = await est(A.fr);
    marcar('Enter edita', /INPUT|TEXTAREA/.test(b.foco) || b.editando ? '✅' : '❌', 'paso elegido + Enter: foco en ' + b.foco + (b.focoId ? '#' + b.focoId : ''));
  });
  await probar('Enter edita anotación', async () => {
    await clic(A, '#plano div[data-anot="T"]'); await tecla(A, 'Enter'); const b = await est(A.fr);
    marcar('Enter edita anotación', /INPUT|TEXTAREA/.test(b.foco) || b.editando ? '✅' : '❌', 'texto elegido + Enter: foco en ' + b.foco);
  });
  await probar('Esc deselecciona', async () => {
    await clic(A, '[data-caja="c3"]'); await tecla(A, 'Escape'); const b = await est(A.fr);
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); await tecla(A, 'Escape'); const c = await est(A.fr);
    marcar('Esc deselecciona', !b.sel && !c.multi.length ? '✅' : '❌', 'uno: ' + b.sel + ' · varios: ' + c.multi.join(' '));
  });
  await probar('Backspace borra', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Backspace'); const b = await est(A.fr);
    await clic(A, '#plano div[data-anot="T"]'); await tecla(A, 'Backspace'); const c = await est(A.fr);
    marcar('Backspace borra', b.n === a.n - 1 && c.na === a.na - 1 ? '✅' : '❌', 'paso ' + a.n + ' → ' + b.n + ' · anotación ' + a.na + ' → ' + c.na);
  });
  await probar('Supr borra', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'Delete'); const b = await est(A.fr);
    await clic(A, '#plano div[data-anot="T"]'); await tecla(A, 'Delete'); const c = await est(A.fr);
    marcar('Supr borra', b.n === a.n - 1 && c.na === a.na - 1 ? '✅' : '❌', 'paso ' + a.n + ' → ' + b.n + ' (pide confirmar?) · anotación ' + a.na + ' → ' + c.na);
  });
  await probar('Ctrl+G / Ctrl+Shift+G', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); await tecla(A, 'Control+g'); const b = await est(A.fr);
    await tecla(A, 'Control+Shift+g'); const c = await est(A.fr);
    marcar('Ctrl+G / Ctrl+Shift+G', b.grupos === 2 && c.grupos === 0 ? '✅' : '❌', 'agrupados ' + b.grupos + ', después ' + c.grupos);
  });
  await probar('Ctrl+Shift+L', async () => {
    await clic(A, '[data-caja="c3"]'); await tecla(A, 'Control+Shift+l'); const c = centro(await bb(A, '[data-caja="c3"]')); const a = await est(A.fr);
    await arrastrar(A, c, { x: c.x + 100, y: c.y }); const b = await est(A.fr);
    marcar('Ctrl+Shift+L', JSON.stringify(a.pos.c3) === JSON.stringify(b.pos.c3) ? '✅' : '❌', 'después del atajo c3 se ' + (JSON.stringify(a.pos.c3) === JSON.stringify(b.pos.c3) ? 'quedó quieta' : 'movió igual'));
  });
  await probar('PgUp / PgDn', async () => {
    await clic(A, '#plano div[data-anot="T"]'); const a = await est(A.fr); await tecla(A, 'PageDown'); const b = await est(A.fr); await tecla(A, 'PageUp'); const c = await est(A.fr);
    marcar('PgUp / PgDn', a.orden !== b.orden || b.orden !== c.orden ? '✅' : '❌', 'orden de anotaciones: ' + a.orden + ' → ' + b.orden + ' → ' + c.orden);
  });
  await probar('Flechas mueven', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await tecla(A, 'ArrowRight'); const b = await est(A.fr); await tecla(A, 'Shift+ArrowDown'); const c = await est(A.fr);
    marcar('Flechas mueven', JSON.stringify(a.pos.c3) !== JSON.stringify(b.pos.c3) ? '✅' : '❌', 'c3 ' + JSON.stringify([a.pos.c3, b.pos.c3, c.pos.c3]) + ' · scroll ' + [a.sx, b.sx]);
  });
  await probar('Ctrl+± / Ctrl+0', async () => {
    const a = await est(A.fr); await tecla(A, 'Control+Equal'); const b = await est(A.fr); await tecla(A, 'Control+Minus'); await tecla(A, 'Control+Minus'); const c = await est(A.fr); await tecla(A, 'Control+0'); const d = await est(A.fr);
    marcar('Ctrl+± / Ctrl+0', b.zoom > a.zoom && c.zoom < b.zoom && d.zoom === 1 ? '✅' : '❌', 'zoom ' + [a.zoom, b.zoom, c.zoom, d.zoom].join(' → '));
  });
  await probar('Alt+1 / Alt+2', async () => {
    await tecla(A, 'Control+Equal'); await tecla(A, 'Control+Equal'); const a = await est(A.fr); await tecla(A, 'Alt+1'); const b = await est(A.fr); await clic(A, '[data-caja="c3"]'); await tecla(A, 'Alt+2'); const c = await est(A.fr);
    marcar('Alt+1 / Alt+2', b.zoom !== a.zoom && c.zoom !== b.zoom ? '✅' : '❌', 'zoom ' + [a.zoom, b.zoom, c.zoom].join(' → '));
  });
  await probar('Espacio+arrastrar', async () => {
    const v = await vacio(A); const a = await est(A.fr);
    await A.page.keyboard.down('Space'); await arrastrar(A, v, { x: v.x - 200, y: v.y - 150 }); await A.page.keyboard.up('Space'); const b = await est(A.fr);
    marcar('Espacio+arrastrar', (a.sx !== b.sx || a.sy !== b.sy) && JSON.stringify(a.pos) === JSON.stringify(b.pos) ? '✅' : '❌', 'scroll ' + [a.sx, a.sy] + ' → ' + [b.sx, b.sy]);
  });
  await probar('Ctrl+F', async () => {
    const a = await est(A.fr); await tecla(A, 'Control+f'); const b = await est(A.fr);
    marcar('Ctrl+F', /INPUT/.test(b.foco) && a.foco !== b.foco ? '?' : '❌', 'foco ' + b.foco + '#' + b.focoId + ' (el buscador de flujos de la izquierda no es buscar en el lienzo)');
  });
  await probar('Ctrl+Backspace', async () => {
    await clic(A, '#plano div[data-anot="T"]'); await tecla(A, 'Control+Backspace'); const t = await A.fr.evaluate(() => S.f.anotaciones.find(a => a.id === 'T').texto);
    marcar('Ctrl+Backspace', !t ? '✅' : '❌', 'texto después: «' + t + '»');
  });
  await probar('Tab recorre', async () => {
    await clic(A, '[data-caja="c1"]'); await tecla(A, 'Escape'); await tecla(A, 'Tab'); const b = await est(A.fr);
    marcar('Tab recorre', b.sel && b.sel !== 'c1' ? '✅' : '❌', 'después de Tab: elegido ' + b.sel + ', foco ' + b.foco);
  });
  await probar('Ctrl+Alt+C / V estilo', async () => {
    marcar('Ctrl+Alt+C / V estilo', '❌', 'no hay copiar estilo en el código (sin manejador)');
  });

  // ── 2. Seleccionar
  await probar('rectángulo toca', async () => {
    const b = await bb(A, '[data-caja="c3"]'), v = { x: b.x + b.width + 40, y: b.y - 30 };
    await arrastrar(A, v, { x: b.x + b.width / 2, y: b.y + b.height / 2 }); const e = await est(A.fr);
    const tocado = e.multi.includes('c:c3') || e.sel === 'c3';
    marcar('rectángulo toca', tocado ? '✅' : '❌', 'rectángulo sobre media caja: ' + (tocado ? 'la toma' : 'no la toma (pide cubrirla entera)'));
  });
  await probar('clic largo = precisa', async () => {
    const b = await bb(A, '[data-caja="c3"]'), v = { x: b.x + b.width + 40, y: b.y - 30 };
    await arrastrar(A, v, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, { espera: 700 }); const e = await est(A.fr);
    const tocado = e.multi.includes('c:c3') || e.sel === 'c3';
    marcar('clic largo = precisa', !tocado ? '✅' : '❌', 'mantener y arrastrar sobre media caja: ' + (tocado ? 'la toma igual' : 'no la toma'));
  });
  await probar('rectángulo anotaciones', async () => {
    const b = await bb(A, '#plano div[data-anot="T"]'), k = await bb(A, '[data-caja="c3"]');
    await arrastrar(A, { x: k.x - 20, y: Math.min(k.y, b.y) - 30 }, { x: b.x + b.width + 20, y: Math.max(k.y + k.height, b.y + b.height) + 20 }); const e = await est(A.fr);
    marcar('rectángulo anotaciones', e.multi.includes('a:T') && e.multi.includes('c:c3') ? '✅' : '❌', 'eligió: ' + e.multi.join(' '));
  });
  await probar('doble clic en grupo', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); await tecla(A, 'Control+g'); await tecla(A, 'Escape');
    const c = centro(await bb(A, '[data-caja="c4"]')); await A.page.mouse.dblclick(c.x, c.y); await T(400); const a = await est(A.fr);
    await A.page.keyboard.press('Escape'); await A.page.keyboard.press('Escape'); await T(200);
    const p0 = (await est(A.fr)).pos.c3; await A.page.mouse.dblclick(c.x, c.y); await T(300);
    await arrastrar(A, c, { x: c.x + 100, y: c.y + 60 }); const b = await est(A.fr);
    marcar('doble clic en grupo', a.sel === 'c4' && JSON.stringify(b.pos.c3) === JSON.stringify(p0) && JSON.stringify(b.pos.c4) !== JSON.stringify(a.pos.c4) ? '✅' : '❌', 'doble clic elige ' + a.sel + '; arrastrar después mueve c4 ' + JSON.stringify([a.pos.c4, b.pos.c4]) + ' c3 ' + JSON.stringify([p0, b.pos.c3]));
  });

  // ── 3/4. Mover y redimensionar
  await probar('varios se mueven juntos', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); await clic(A, '#plano div[data-anot="T"]', ['Shift']);
    const a = await est(A.fr), c = centro(await bb(A, '[data-caja="c3"]')); await arrastrar(A, c, { x: c.x + 80, y: c.y + 120 }); const b = await est(A.fr);
    const m = ['c3', 'c4', 'a:T'].every(k => JSON.stringify(a.pos[k]) !== JSON.stringify(b.pos[k]));
    marcar('varios se mueven juntos', m ? '✅' : '❌', 'c3, c4 y el texto: ' + (m ? 'se movieron los tres' : JSON.stringify([a.pos, b.pos])));
  });
  await probar('varios se redimensionan juntos', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']);
    const n = await A.fr.evaluate(() => [...document.querySelectorAll('#plano .c-tir')].filter(e => e.offsetParent).length);
    marcar('varios se redimensionan juntos', n ? '?' : '❌', 'con dos elegidas hay ' + n + ' tiradores visibles');
  });
  const tirar = async (sel, dir, dx, dy, mods) => {
    const h = centro(await bb(A, sel + ' > .c-tir[data-ctir="' + dir + '"]'));
    await arrastrar(A, h, { x: h.x + dx, y: h.y + dy }, { mods });
  };
  await probar('esquina estira', async () => {
    await clic(A, '#plano div[data-anot="K"]'); const a = await est(A.fr); await tirar('#plano div[data-anot="K"]', 'se', 80, 40); const b = await est(A.fr);
    marcar('esquina estira', b.pos['a:K'][2] > a.pos['a:K'][2] && b.pos['a:K'][3] > a.pos['a:K'][3] ? '✅' : '❌', 'K ' + JSON.stringify([a.pos['a:K'], b.pos['a:K']]));
  });
  await probar('Shift mantiene proporción', async () => {
    await clic(A, '#plano div[data-anot="K"]'); const a = await est(A.fr); await tirar('#plano div[data-anot="K"]', 'se', 100, 10, ['Shift']); const b = await est(A.fr);
    const r0 = a.pos['a:K'][2] / a.pos['a:K'][3], r1 = b.pos['a:K'][2] / b.pos['a:K'][3];
    marcar('Shift mantiene proporción', Math.abs(r0 - r1) < .05 ? '✅' : '❌', 'proporción ' + r0.toFixed(2) + ' → ' + r1.toFixed(2));
  });
  await probar('Alt desde el centro', async () => {
    await clic(A, '#plano div[data-anot="K"]'); const a = await est(A.fr); await tirar('#plano div[data-anot="K"]', 'se', 80, 40, ['Alt']); const b = await est(A.fr);
    const c0 = [a.pos['a:K'][0] + a.pos['a:K'][2] / 2, a.pos['a:K'][1] + a.pos['a:K'][3] / 2], c1 = [b.pos['a:K'][0] + b.pos['a:K'][2] / 2, b.pos['a:K'][1] + b.pos['a:K'][3] / 2];
    marcar('Alt desde el centro', Math.hypot(c0[0] - c1[0], c0[1] - c1[1]) < 2 && b.pos['a:K'][2] !== a.pos['a:K'][2] ? '✅' : '❌', 'centro ' + JSON.stringify([c0, c1]));
  });
  await probar('lado estira un eje', async () => {
    await clic(A, '[data-caja="c3"]'); const w0 = (await bb(A, '[data-caja="c3"]')).width; await tirar('[data-caja="c3"]', 'e', 80, 0);
    const w1 = (await bb(A, '[data-caja="c3"]')).width;
    marcar('lado estira un eje', w1 > w0 + 40 ? '✅' : '❌', 'ancho en pantalla ' + Math.round(w0) + ' → ' + Math.round(w1));
  });
  await probar('texto: bordes izq y der', async () => {
    await clic(A, '#plano div[data-anot="T"]');
    const t = await A.fr.evaluate(() => [...document.querySelectorAll('#plano div[data-anot="T"] [data-tirador],#plano div[data-anot="T"] .c-tir')].filter(e => e.offsetParent).map(e => e.dataset.tirador || e.dataset.ctir));
    marcar('texto: bordes izq y der', t.includes('e') && t.includes('w') ? '✅' : '❌', 'tiradores del texto: ' + t.join(','));
  });
  await probar('Ctrl apaga la grilla', async () => {
    const c = centro(await bb(A, '[data-caja="c3"]')), z = (await est(A.fr)).zoom;
    await arrastrar(A, c, { x: c.x + 33 * z, y: c.y + 7 * z }, { mods: ['Control'] }); const b = await est(A.fr);
    marcar('Ctrl apaga la grilla', b.pos.c3[0] % 20 !== 0 || b.pos.c3[1] % 20 !== 0 ? '✅' : '❌', 'c3 cayó en ' + JSON.stringify(b.pos.c3) + ' (múltiplo de 20 = la grilla sigue)');
  });
  await probar('guías: alinear', async () => {
    const c = centro(await bb(A, '[data-caja="c4"]')), z = (await est(A.fr)).zoom, a = await est(A.fr);
    await arrastrar(A, c, { x: c.x + (a.pos.c1[0] - a.pos.c4[0] + 5) * z, y: c.y + 140 * z }); const b = await est(A.fr);
    marcar('guías: alinear', b.pos.c4[0] === a.pos.c1[0] ? '✅' : '❌', 'c4 a 5 del borde de c1 → x ' + b.pos.c4[0] + ' (c1 ' + a.pos.c1[0] + ')');
  });
  await probar('Alinear del menú', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); await clic(A, '#plano div[data-anot="T"]', ['Shift']);
    const ok = await A.fr.evaluate(() => !!document.querySelector('#selbar [data-alin-menu]'));
    marcar('Alinear del menú', ok ? '✅' : '❌', 'botón Alinear ▾ en la barrita con 3 elegidos');
  });

  // ── 5. Rotar
  await probar('girar: dónde está', async () => {
    await clic(A, '#plano div[data-anot="K"]');
    const p = await A.fr.evaluate(() => { const k = document.querySelector('#plano div[data-anot="K"]').getBoundingClientRect(), g = document.querySelector('#plano div[data-anot="K"] > .a-giro').getBoundingClientRect(); return { abajoIzq: g.top > k.bottom - 30 && g.left < k.left + 30, arriba: g.bottom < k.top }; });
    marcar('girar: dónde está', p.abajoIzq ? '✅' : '❌', p.arriba ? 'el círculo de girar está arriba al medio (Miro: abajo a la izquierda)' : JSON.stringify(p));
  });
  await probar('girar: texto', async () => {
    await clic(A, '#plano div[data-anot="T"]');
    const n = await A.fr.evaluate(() => document.querySelectorAll('#plano div[data-anot="T"] .a-giro').length);
    marcar('girar: texto', n ? '✅' : '❌', n ? 'el texto tiene círculo de girar' : 'el texto no gira (solo llave y caja de anotación)');
  });

  // ── 7. Conectores
  await probar('flecha: arrastrar el punto a otro objeto', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr);
    const h = centro(await bb(A, '[data-caja="c3"] .caja-mas.abajo')), d = centro(await bb(A, '[data-caja="c4"]'));
    await arrastrar(A, h, d); const b = await est(A.fr);
    const sig = await A.fr.evaluate(() => S.f.pasos.find(p => p.id === 'c3').siguientes.map(s => s.a));
    marcar('flecha: arrastrar el punto a otro objeto', sig.includes('c4') && b.n === a.n ? '✅' : '❌', 'arrastrar el «+» de c3 hasta c4: siguientes ' + JSON.stringify(sig) + ', pasos ' + a.n + ' → ' + b.n);
  });
  await probar('flecha: clic en el punto crea conectado', async () => {
    await clic(A, '[data-caja="c3"]'); const a = await est(A.fr); await clic(A, '[data-caja="c3"] .caja-mas.abajo'); const b = await est(A.fr);
    const sig = await A.fr.evaluate(() => S.f.pasos.find(p => p.id === 'c3').siguientes.length);
    marcar('flecha: clic en el punto crea conectado', b.n === a.n + 1 && sig === 1 ? '✅' : '❌', 'clic en «+» de abajo: pasos ' + a.n + ' → ' + b.n + ', flechas de c3 ' + sig);
  });
  await probar('flecha: mover la punta', async () => {
    const m = await medioFlecha(A); await A.page.mouse.click(m.x, m.y); await T(300);
    const a = await est(A.fr), pa = await bb(A, '#plano .p-punto[data-extremo="a"]'), d = centro(await bb(A, '[data-caja="c4"]'));
    await arrastrar(A, centro(pa), d); const sig = await A.fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').siguientes.map(s => s.a));
    marcar('flecha: mover la punta', a.flSel && sig.includes('c4') ? '✅' : '❌', 'flecha c1→c2 elegida (' + a.flSel + '), punta llevada a c4: ' + JSON.stringify(sig));
  });
  await probar('flecha: Supr / Backspace', async () => {
    const m = await medioFlecha(A); await A.page.mouse.click(m.x, m.y); await T(300); await tecla(A, 'Backspace');
    const sig = await A.fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').siguientes.length);
    marcar('flecha: Supr / Backspace', sig === 0 ? '✅' : '❌', 'flechas de c1 después de Backspace: ' + sig);
  });
  await probar('flecha: doble clic escribe', async () => {
    const m = await medioFlecha(A); await A.page.mouse.dblclick(m.x, m.y); await T(400); const b = await est(A.fr);
    await A.page.keyboard.press('Escape'); await T(200); await A.page.mouse.click(m.x, m.y); await T(400); await A.page.mouse.dblclick(m.x, m.y); await T(400); const c = await est(A.fr);
    marcar('flecha: doble clic escribe', /INPUT|TEXTAREA/.test(b.foco) ? '✅' : '❌', 'doble clic sobre la flecha sin elegir: foco ' + b.foco + ' · ya elegida: foco ' + c.foco + (/INPUT/.test(c.foco) && !/INPUT/.test(b.foco) ? ' (el primer clic la redibuja y Chrome no dispara el dblclick: probable bug)' : ''));
  });
  await probar('flecha libre: Shift recta', async () => {
    marcar('flecha libre: Shift recta', '❌', 'nuevaFlechaClic (index.html ~2782) no mira shiftKey: dos clics, sin forzar horizontal/vertical');
  });

  // ── 9. Texto
  await probar('elegir y escribir reemplaza', async () => {
    await clic(A, '#plano div[data-anot="T"]'); await A.page.keyboard.type('Hola'); await T(300);
    const t = await A.fr.evaluate(() => S.f.anotaciones.find(a => a.id === 'T').texto);
    marcar('elegir y escribir reemplaza', /Hola/.test(t || '') ? '✅' : '❌', 'texto después de escribir: «' + t + '»');
  });
  await probar('elegir paso y escribir', async () => {
    await clic(A, '[data-caja="c3"]'); await A.page.keyboard.type('Hola'); await T(300);
    const t = await A.fr.evaluate(() => S.f.pasos.find(a => a.id === 'c3').titulo);
    marcar('elegir paso y escribir', /Hola/.test(t || '') ? '✅' : '❌', 'título después de escribir: «' + t + '»');
  });
  await probar('doble clic edita', async () => {
    const c2 = centro(await bb(A, '[data-caja="c3"]')); await A.page.mouse.dblclick(c2.x, c2.y); await T(500); const d = await est(A.fr);
    await recargar(A);
    const c = centro(await bb(A, '#plano div[data-anot="T"]')); await A.page.mouse.dblclick(c.x, c.y); await T(400); const b = await est(A.fr);
    marcar('doble clic edita', (b.editando || /INPUT|TEXTAREA/.test(b.foco)) && /INPUT|TEXTAREA/.test(d.foco) ? '✅' : '❌', 'texto: ' + b.foco + (b.editando ? ' (en el lugar)' : '') + ' · paso: ' + d.foco + '#' + d.focoId + ' (el paso se escribe en el panel, no en la caja)');
  });

  // ── 15. Deshacer
  await probar('botones de deshacer', async () => {
    const a = await A.fr.evaluate(() => [...document.querySelectorAll('[data-deshacer]')].map(b => b.disabled));
    marcar('botones de deshacer', a.length === 2 && a.every(Boolean) ? '✅' : '❌', 'al abrir, deshacer/rehacer apagados: ' + JSON.stringify(a));
  });

  // ── 16. Zoom y desplazamiento
  await probar('rueda = zoom', async () => {
    const v = await vacio(A), a = await est(A.fr); await A.page.mouse.move(v.x, v.y); await A.page.mouse.wheel(0, -300); await T(300); const b = await est(A.fr);
    marcar('rueda = zoom', b.zoom !== a.zoom ? '✅' : '❌', 'rueda sola: zoom ' + a.zoom + ' → ' + b.zoom + ', scroll ' + [a.sy, b.sy] + ' (la rueda sola no hace nada; Ctrl+rueda hace zoom)');
  });
  await probar('Ctrl+rueda = zoom', async () => {
    const v = await vacio(A), a = await est(A.fr); await A.page.mouse.move(v.x, v.y); await A.page.keyboard.down('Control'); await A.page.mouse.wheel(0, -200); await A.page.keyboard.up('Control'); await T(300); const b = await est(A.fr);
    marcar('Ctrl+rueda = zoom', b.zoom > a.zoom ? '✅' : '❌', 'zoom ' + a.zoom + ' → ' + b.zoom);
  });
  await probar('botón derecho panea', async () => {
    const v = await vacio(A), a = await est(A.fr); await arrastrar(A, v, { x: v.x - 200, y: v.y - 150 }, { button: 'right' }); const b = await est(A.fr);
    marcar('botón derecho panea', a.sx !== b.sx || a.sy !== b.sy ? '✅' : '❌', 'scroll ' + [a.sx, a.sy] + ' → ' + [b.sx, b.sy]);
  });
  await probar('clic en el %', async () => {
    const a = await est(A.fr); await clic(A, '#zoomPct'); const b = await est(A.fr);
    marcar('clic en el %', '❌', 'el % hace «Ajustar» directo (zoom ' + a.zoom + ' → ' + b.zoom + '); Miro abre un menú (pantalla completa, grilla, ajustar, ±)');
  });
  await probar('barrita con uno', async () => {
    await clic(A, '[data-caja="c3"]'); const b = await est(A.fr); await clic(A, '#plano div[data-anot="K"]'); const c = await est(A.fr);
    marcar('barrita con uno', b.selbar && c.selbar ? '✅' : '❌', 'barrita flotante con un paso: ' + b.selbar + ', con una anotación: ' + c.selbar + ' (con uno se usa el panel de la derecha)');
  });
  await probar('Shift oculta la barrita', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']); const a = await est(A.fr);
    await A.page.keyboard.down('Shift'); await T(300); const b = await est(A.fr); await A.page.keyboard.up('Shift');
    marcar('Shift oculta la barrita', a.selbar && !b.selbar ? '✅' : '❌', 'barrita ' + a.selbar + ' → con Shift apretado ' + b.selbar);
  });
  await probar('barrita: Filtrar / Bloquear', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']);
    const t = await A.fr.evaluate(() => [...document.querySelectorAll('#selbar button')].map(b => b.textContent.trim()).filter(Boolean));
    marcar('barrita: Filtrar / Bloquear', t.some(x => /Filtr/i.test(x)) && t.some(x => /Bloq/i.test(x)) ? '✅' : '❌', 'botones: ' + t.join(' · '));
  });
  await probar('barrita: arriba', async () => {
    await clic(A, '[data-caja="c3"]'); await clic(A, '[data-caja="c4"]', ['Shift']);
    const p = await A.fr.evaluate(() => { const s = document.getElementById('selbar').getBoundingClientRect(), c = document.querySelector('#plano [data-caja="c3"]').getBoundingClientRect(); return s.bottom <= c.top + 2; });
    marcar('barrita: arriba', p ? '✅' : '❌', 'la barrita queda ' + (p ? 'arriba' : 'no arriba') + ' de la selección');
  });
  await probar('clic derecho', async () => {
    const c = centro(await bb(A, '[data-caja="c3"]')); await A.page.mouse.click(c.x, c.y, { button: 'right' }); await T(300);
    const m = await A.fr.evaluate(() => !!document.querySelector('.menu-ctx,#menuCtx,[data-menu-ctx]'));
    marcar('clic derecho', m ? '✅' : '❌', m ? 'abre menú propio' : 'no hay menú propio (sale el del navegador)');
  });
  marcar('errores compu', A.errs.length ? '❌' : '✅', A.errs.length ? A.errs.slice(0, 3).join(' | ') : 'sin errores de JS en toda la pasada');
  await A.ctx.close();
}

async function ipad(br) {
  const A = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false });
  const cdp = await A.ctx.newCDPSession(A.page);
  const toque = (tipo, pts) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: pts });
  const dedo = async (a, b, opc = {}) => {
    await toque('touchStart', [{ x: a.x, y: a.y }]); if (opc.espera) await T(opc.espera);
    for (let i = 1; i <= 14; i++) { await toque('touchMove', [{ x: a.x + (b.x - a.x) * i / 14, y: a.y + (b.y - a.y) * i / 14 }]); await T(16); }
    await toque('touchEnd', []); await T(500);
  };
  const dos = async (a1, a2, b1, b2) => {
    await toque('touchStart', [{ x: a1.x, y: a1.y, id: 1 }, { x: a2.x, y: a2.y, id: 2 }]);
    for (let i = 1; i <= 14; i++) { const t = i / 14; await toque('touchMove', [{ x: a1.x + (b1.x - a1.x) * t, y: a1.y + (b1.y - a1.y) * t, id: 1 }, { x: a2.x + (b2.x - a2.x) * t, y: a2.y + (b2.y - a2.y) * t, id: 2 }]); await T(16); }
    await toque('touchEnd', []); await T(500);
  };
  const tap = async p => { await toque('touchStart', [{ x: p.x, y: p.y }]); await T(60); await toque('touchEnd', []); await T(450); };
  const probar = async (id, fn) => { if (process.env.PROBAR && !new RegExp(process.env.PROBAR).test(id)) return; try { await recargar(A); await fn(); } catch (e) { marcar(id, '?', 'la prueba reventó: ' + e.message.split('\n')[0]); } };

  await probar('iPad: un toque elige', async () => {
    await tap(centro(await bb(A, '[data-caja="c3"]'))); const a = await est(A.fr);
    await tap(centro(await bb(A, '#plano div[data-anot="T"]'))); const b = await est(A.fr);
    marcar('iPad: un toque elige', a.sel === 'c3' && b.anot === 'T' ? '✅' : '❌', 'paso ' + a.sel + ' · anotación ' + b.anot);
  });
  await probar('iPad: apretar y mover (paso, sin esperar)', async () => {
    const c = centro(await bb(A, '[data-caja="c3"]')), a = await est(A.fr); await dedo(c, { x: c.x + 120, y: c.y + 90 }); const b = await est(A.fr);
    marcar('iPad: apretar y mover (paso, sin esperar)', JSON.stringify(a.pos.c3) !== JSON.stringify(b.pos.c3) ? '✅' : '❌', 'c3 ' + JSON.stringify([a.pos.c3, b.pos.c3]) + ' · scroll ' + [a.sy, b.sy] + ' (hoy hay que dejar apretado 350 ms; si no, scrollea)');
  });
  await probar('iPad: apretar, esperar y mover (paso)', async () => {
    const c = centro(await bb(A, '[data-caja="c3"]')), a = await est(A.fr); await dedo(c, { x: c.x + 120, y: c.y + 90 }, { espera: 450 }); const b = await est(A.fr);
    marcar('iPad: apretar, esperar y mover (paso)', JSON.stringify(a.pos.c3) !== JSON.stringify(b.pos.c3) ? '✅' : '❌', 'c3 ' + JSON.stringify([a.pos.c3, b.pos.c3]));
  });
  await probar('iPad: mover anotación', async () => {
    const c = centro(await bb(A, '#plano div[data-anot="K"]')), a = await est(A.fr); await dedo(c, { x: c.x - 120, y: c.y - 90 }, { espera: 450 }); const b = await est(A.fr);
    marcar('iPad: mover anotación', JSON.stringify(a.pos['a:K']) !== JSON.stringify(b.pos['a:K']) ? '✅' : '❌', 'K ' + JSON.stringify([a.pos['a:K'], b.pos['a:K']]) + ' (las anotaciones solo se arrastran con mouse)');
  });
  await probar('iPad: un dedo en el vacío desplaza', async () => {
    const v = await vacio(A), a = await est(A.fr); await dedo(v, { x: v.x - 150, y: v.y - 200 }); const b = await est(A.fr);
    marcar('iPad: un dedo en el vacío desplaza', a.sx !== b.sx || a.sy !== b.sy ? '✅' : '❌', 'scroll ' + [a.sx, a.sy] + ' → ' + [b.sx, b.sy]);
  });
  await probar('iPad: dos dedos desplazan', async () => {
    const v = await vacio(A), a = await est(A.fr); await dos(v, { x: v.x + 60, y: v.y }, { x: v.x - 150, y: v.y - 200 }, { x: v.x - 90, y: v.y - 200 }); const b = await est(A.fr);
    marcar('iPad: dos dedos desplazan', a.sx !== b.sx || a.sy !== b.sy ? '✅' : '❌', 'scroll ' + [a.sx, a.sy] + ' → ' + [b.sx, b.sy]);
  });
  await probar('iPad: mantener y arrastrar = rectángulo', async () => {
    const b3 = await bb(A, '[data-caja="c3"]'), b4 = await bb(A, '[data-caja="c4"]');
    await dedo({ x: b3.x - 30, y: b3.y - 25 }, { x: b4.x + b4.width + 25, y: b4.y + b4.height + 25 }, { espera: 600 }); const e = await est(A.fr);
    marcar('iPad: mantener y arrastrar = rectángulo', e.multi.includes('c:c3') && e.multi.includes('c:c4') ? '✅' : '❌', 'eligió: ' + e.multi.join(' '));
  });
  await probar('iPad: tiradores de 44 px', async () => {
    await tap(centro(await bb(A, '#plano div[data-anot="K"]')));
    const ok = await A.fr.evaluate(() => { const n = document.querySelector('#plano div[data-anot="K"] > .c-tir[data-ctir="se"]'); if (!n) return false; const r = n.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; return [[20, 0], [0, 20], [-20, 0]].every(([dx, dy]) => document.elementFromPoint(cx + dx, cy + dy) === n); });
    marcar('iPad: tiradores de 44 px', ok ? '✅' : '❌', 'a 20 px del centro del tirador sigue siendo el tirador');
  });
  await probar('iPad: estirar con el dedo', async () => {
    await tap(centro(await bb(A, '#plano div[data-anot="K"]'))); const a = await est(A.fr);
    const h = centro(await bb(A, '#plano div[data-anot="K"] > .c-tir[data-ctir="se"]')); await dedo(h, { x: h.x + 80, y: h.y + 50 }); const b = await est(A.fr);
    marcar('iPad: estirar con el dedo', b.pos['a:K'][2] > a.pos['a:K'][2] ? '✅' : '❌', 'K ' + JSON.stringify([a.pos['a:K'], b.pos['a:K']]));
  });
  await probar('iPad: doble toque en la línea', async () => {
    const m = await medioFlecha(A); await tap(m); await T(80); await tap(m); const b = await est(A.fr);
    marcar('iPad: doble toque en la línea', '?', 'doble toque: flecha elegida ' + b.flSel + ', foco ' + b.foco + ' (Miro resetea los quiebres; acá no hay quiebres que resetear salvo el codo)');
  });
  // Al final: si el pellizco escala la página entera, deja todo lo que sigue corrido.
  await probar('iPad: pellizcar = zoom', async () => {
    const v = await vacio(A), a = await est(A.fr); await dos({ x: v.x - 30, y: v.y }, { x: v.x + 30, y: v.y }, { x: v.x - 160, y: v.y }, { x: v.x + 160, y: v.y }); const b = await est(A.fr);
    const vv = await A.page.evaluate(() => window.visualViewport ? visualViewport.scale : 1);
    marcar('iPad: pellizcar = zoom', b.zoom !== a.zoom ? '✅' : '❌', 'zoom del lienzo ' + a.zoom + ' → ' + b.zoom + ' (escala de la página ' + vv + ')');
  });
  marcar('errores iPad', A.errs.length ? '❌' : '✅', A.errs.length ? A.errs.slice(0, 3).join(' | ') : 'sin errores de JS en toda la pasada');
  await A.ctx.close();
}

(async () => {
  const br = await pw.chromium.launch();
  if (process.env.SOLO !== 'ipad') await compu(br);
  if (process.env.SOLO !== 'compu') await ipad(br);
  await br.close();
  console.log(JSON.stringify(R, null, 1));
  process.exit(0);
})().catch(e => { console.error('FALLA:', e.stack); console.log(JSON.stringify(R, null, 1)); process.exit(1); });
