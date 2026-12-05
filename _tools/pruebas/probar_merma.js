/* LA MERMA CON SU TIPO (5/12/2026, 1073). Recorre con toques de verdad, como Lucas y con los datos reales (SOLO LECTURA):
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8157/app.html [ANCHOS=390,1440] [OUT=<dir>]
       node _tools/pruebas/probar_merma.js
   · Productos: el nombre del producto se toca (Lucas y Tadeo), abre la ficha con lo que hay por depósito y «Merma».
   · El formulario: «Guardar» apagado hasta elegir el tipo, motivo obligatorio, depósitos con lo que hay, reclamo.
   · `merma_directo` lo SIRVE la prueba (nunca llega a la base): se verifica lo que se mandó y que la tabla baje YA.
   · La pieza de carne: la ✕ abre el mismo formulario con la pieza; la ficha de la pieza también.
   · Un rol sin merma (equipo) no ve el nombre tocable ni el botón de la pieza.
   · Proveedores › «Mermas para reclamar» muestra lo que va por unidad (el Franui real del 4/12, de Claudia Benedetti).
   Cada toque comprueba que debajo del dedo esté el botón (elementFromPoint). Cero errores de consola. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8157/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number), OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 700))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));

async function tocar(pg, sel, i) {
  const r = await pg.evaluate(([s, i]) => {
    const els = [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
    const e = els[i || 0]; if (!e) return { ok: false, motivo: 'no está ' + s, n: els.length };
    e.scrollIntoView({ block: 'center' });
    const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, top = document.elementFromPoint(x, y);
    return { ok: !!top && (top === e || e.contains(top)), x, y, alto: Math.round(b.height), arriba: top ? (top.id || top.className || top.tagName) : null };
  }, [sel, i || 0]);
  if (r.ok) await pg.mouse.click(r.x, r.y);
  return r;
}

(async () => {
  const br = await pw.chromium.launch();
  for (const ancho of ANCHOS) {
    const movil = ancho < 500;
    console.log('\n=== Merma · ' + ancho + 'px ===');
    const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
      movil ? { viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
    const mandado = [];
    /* merma_directo la contesta la prueba (como la base): nunca sale. */
    await ctx.route(/\/rest\/v1\/rpc\/merma_directo/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}').p || {}; } catch (e) {}
      mandado.push(b);
      const pz = !!b.pieza;
      const body = pz ? { ok: true, id: 99, tipo: b.tipo, costo: 1000, abbr: 'X', pieza: b.pieza, deposito: 'ustariz', kg: 1, texto: 'Listo: la pieza ' + b.pieza + ' sale como merma (PRUEBA).' }
        : { ok: true, id: 98, tipo: b.tipo, costo: 5750, abbr: b.abbr, deposito: b.deposito, cantidad: Number(b.cantidad), antes: 10, ahora: 9, total: 9, texto: 'Listo: ' + b.cantidad + ' sale como merma (PRUEBA).' };
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
      window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,160));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};` + sbses(process.env.SBSES, 'luqui', ['merma_directo']));
    const pg = await ctx.newPage();
    const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
    pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
    await T(2000);
    await pg.evaluate(() => go('stock'));
    await pg.waitForFunction(() => typeof D === 'object' && D && Array.isArray(D.stock) && D.stock.length && document.querySelector('#sList .si'), null, { timeout: 90000 }).catch(() => {});
    await T(1500);
    const n = await pg.evaluate(() => ({ tap: document.querySelectorAll('#sList .st-nom-tap').length, filas: document.querySelectorAll('#sList .si').length }));
    chk('Productos: los nombres se tocan (' + n.tap + ' de ' + n.filas + ' filas)', n.tap > 10 && n.tap >= n.filas - 2, n);
    /* El Franui (F), por unidad */
    const iF = await pg.evaluate(() => [...document.querySelectorAll('#sList .st-nom-tap')].filter((e) => e.offsetParent !== null).findIndex((e) => /^Franui Leche/.test(e.textContent)));
    const antes = await pg.evaluate(() => { const s = D.stock.filter((x) => x.a === 'F')[0]; return s ? Object.assign({}, s.pd) : null; });
    let t = await tocar(pg, '#sList .st-nom-tap', iF);
    chk('toco «Franui Leche» (bajo el dedo)', t.ok, t);
    await T(400);
    const fic = await pg.evaluate(() => { const o = document.getElementById('stProdOv'); return o && !o.hidden ? o.textContent : null; });
    if (OUT) await pg.screenshot({ path: OUT + '/merma_ficha_' + ancho + '.png' });
    chk('abre la ficha con lo que hay por depósito', fic && /Franui Leche/.test(fic) && /En /.test(fic) && /Merma/.test(fic), fic);
    t = await tocar(pg, '#stProdOv .stmerma-b.merma');
    chk('toco «Merma» en la ficha', t.ok, t);
    await pg.waitForFunction(() => { const o = document.getElementById('merOv'); return o && !o.hidden && document.querySelector('#merOv .mer-dep') && _MER && !_MER.cargando; }, null, { timeout: 30000 }).catch(() => {});
    const f0 = await pg.evaluate(() => ({ deps: [...document.querySelectorAll('#merOv .mer-dep')].map((b) => b.textContent), on: (document.querySelector('#merOv .mer-dep.on') || {}).textContent || '',
      guardarOff: document.querySelector('#merOv .mer-ok').disabled, prov: (document.querySelector('#merOv .mer-rec') || {}).textContent || '', cant: (document.getElementById('merCant') || {}).value }));
    chk('el formulario: depósitos con lo que hay, uno elegido, cantidad 1 y «Guardar» apagado sin tipo', f0.deps.length >= 1 && /hay/.test(f0.deps[0]) && f0.on && f0.cant === '1' && f0.guardarOff, f0);
    chk('el reclamo trae el proveedor de la última recepción', /Reclamar al proveedor \(.+\)/.test(f0.prov), f0.prov);
    t = await tocar(pg, '#merOv .mer-tipo.cons');
    chk('toco «Se puede comer»', t.ok, t);
    await T(150);
    t = await tocar(pg, '#merOv .mer-ok');
    await T(300);
    const sinMot = await pg.evaluate(() => ({ err: (document.querySelector('#merOv .stmerma-av') || {}).textContent || '', abierto: !document.getElementById('merOv').hidden }));
    chk('sin motivo no guarda y lo dice', sinMot.abierto && /qué pasó/i.test(sinMot.err) && mandado.length === 0, sinMot);
    await pg.fill('#merMot', 'pote roto (PRUEBA)');
    if (OUT) await pg.screenshot({ path: OUT + '/merma_form_' + ancho + '.png' });
    t = await tocar(pg, '#merOv .mer-rec input');
    chk('marco «Reclamar al proveedor»', t.ok, t);
    /* Espía: lo que el ERP aplica a la tabla (el refresco real lo pisaría con lo de la base, porque acá la merma es simulada). */
    await pg.evaluate(() => { window.__apl = []; const o = window._stAplicarLocal; window._stAplicarLocal = function (a, c) { window.__apl.push([a, c]); return o.apply(this, arguments); }; });
    t = await tocar(pg, '#merOv .mer-ok');
    chk('toco «Guardar la merma»', t.ok, t);
    await T(800);
    const m1 = mandado[0] || {};
    chk('manda el tipo, la cantidad, el depósito, el motivo, el reclamo y un id', m1.tipo === 'consumible' && m1.cantidad === '1' && m1.abbr === 'F' && m1.deposito && m1.motivo === 'pote roto (PRUEBA)' && m1.reclamar === true && /^mer_/.test(m1.clientOpId || '') && m1.origen === 'producto', m1);
    const desp = await pg.evaluate(() => ({ apl: window.__apl, cerrado: document.getElementById('merOv') ? document.getElementById('merOv').hidden : true }));
    chk('se cierra y la tabla recibe lo de ahora YA (' + JSON.stringify(antes) + ' → ' + JSON.stringify(desp.apl) + ')', desp.cerrado && desp.apl.length === 1 && desp.apl[0][0] === 'F' && desp.apl[0][1].dep === m1.deposito && desp.apl[0][1].ahora === 9, desp);

    /* La pieza de carne: la ✕ (stCarneBaja) abre el mismo formulario con la pieza. */
    const pz = await pg.evaluate(() => new Promise((res) => { try { stCarnePedir(true); } catch (e) {} let k = 0; const it = setInterval(() => {
      const pc = (CARNE_DATA && CARNE_DATA.porCorte) || {}; let id = null; Object.keys(pc).some((a) => (pc[a].piezas || []).some((p) => { if (/disponible/i.test(p.estado || '')) { id = p.id; return true; } return false; }));
      if (id || ++k > 60) { clearInterval(it); res(id); } }, 500); }));
    if (chk('hay una pieza disponible para probar (' + pz + ')', !!pz)) {
      await pg.evaluate((id) => stCarneBaja(id), pz); await T(300);
      t = await tocar(pg, '#stMermaOv .stmerma-b.merma');
      chk('la ✕ de la pieza: toco «Merma — no se puede vender»', t.ok, t);
      await T(300);
      const fp = await pg.evaluate(() => ({ abierto: !document.getElementById('merOv').hidden, txt: document.querySelector('#merOv .mer-nota') ? document.querySelector('#merOv .mer-nota').textContent : '', dep: document.querySelectorAll('#merOv .mer-dep').length, cant: !!document.getElementById('merCant') }));
      chk('el formulario de la pieza: dice la pieza y el peso, sin cantidad ni depósito', fp.abierto && /La pieza P-/.test(fp.txt) && /kg/.test(fp.txt) && !fp.dep && !fp.cant, fp);
      t = await tocar(pg, '#merOv .mer-tipo.perd'); chk('toco «Se tira»', t.ok, t);
      await pg.fill('#merMot', 'olor raro (PRUEBA)');
      await pg.evaluate(() => { window.__pedir = 0; window.stCarnePedir = function () { window.__pedir++; }; });   /* sin el refresco real, que la traería de vuelta */
      t = await tocar(pg, '#merOv .mer-ok'); chk('guardo la merma de la pieza', t.ok, t);
      await T(800);
      const m2 = mandado[1] || {};
      chk('manda la pieza con «perdida» y sin cantidad', m2.pieza === pz && m2.tipo === 'perdida' && !m2.cantidad && m2.origen === 'pieza', m2);
      const fuera = await pg.evaluate((id) => !_carnePieza(id), pz);
      chk('la pieza sale de la lista YA y se pide el refresco', fuera && await pg.evaluate(() => window.__pedir > 0));
      /* La ficha de la pieza: «Merma» abre el formulario */
      const pz2 = await pg.evaluate(() => { try { delete window.stCarnePedir; } catch (e) {} const pc = (CARNE_DATA && CARNE_DATA.porCorte) || {}; let id = null; Object.keys(pc).some((a) => (pc[a].piezas || []).some((p) => { if (/disponible/i.test(p.estado || '')) { id = p.id; return true; } return false; })); return id; });
      if (pz2) {
        await pg.evaluate((id) => stCarneFicha(id), pz2);
        await pg.waitForFunction(() => document.querySelector('#stFichaOv .stmerma-b.merma'), null, { timeout: 20000 }).catch(() => {});
        t = await tocar(pg, '#stFichaOv .stmerma-b.merma'); chk('la ficha de la pieza: toco «Merma»', t.ok, t);
        await T(300);
        chk('abre el formulario con esa pieza', await pg.evaluate((id) => !document.getElementById('merOv').hidden && _MER && _MER.pieza === id, pz2));
        await pg.evaluate(() => stMermaCerrar());
      }
    }
    /* Un rol sin merma */
    const eq = await pg.evaluate(() => { const r0 = SESSION.rol; SESSION.rol = 'equipo'; go('stock'); try { rStock(); } catch (e) {} const n = document.querySelectorAll('#sList .st-nom-tap').length;
      let pz = null; const pc = (CARNE_DATA && CARNE_DATA.porCorte) || {}; Object.keys(pc).some((a) => (pc[a].piezas || []).some((p) => { pz = p.id; return true; }));
      let btn = null; if (pz) { stCarneBaja(pz); btn = !!document.querySelector('#stMermaOv .stmerma-b.merma'); document.getElementById('stMermaOv').hidden = true; }
      stMermaAbrir({ abbr: 'F' }); const abre = !document.getElementById('merOv') || !document.getElementById('merOv').hidden ? (document.getElementById('merOv') && !document.getElementById('merOv').hidden) : false;
      SESSION.rol = r0; try { rStock(); } catch (e) {} return { n, btn, abre }; });
    chk('rol «equipo»: ni nombre tocable, ni merma en la pieza, ni formulario', eq.n === 0 && eq.btn === false && !eq.abre, eq);

    /* Proveedores › Mermas para reclamar: el Franui real (unidad, reclamar) de Claudia Benedetti */
    await pg.evaluate(() => { try { _MERMAS_T = 0; _mermasCargar(); } catch (e) {} go('proveedores'); });
    await pg.waitForFunction(() => Array.isArray(_MERMAS) && _MERMAS.some((m) => m.u === 'u'), null, { timeout: 60000 }).catch(() => {});
    /* La tab tiene que haber terminado de cargar: al llegar sus datos elige Sevuchitas sola y pisaría la elección. */
    await pg.waitForFunction(() => { const n = document.getElementById('pvProvName'); const s = document.getElementById('pvProv'); return n && n.textContent.trim() !== '—' && s && s.options && s.options.length > 1; }, null, { timeout: 60000 }).catch(() => {});
    await T(1500);
    for (let i = 0; i < 3; i++) {
      await pg.evaluate(() => { const s = document.getElementById('pvProv'); const o = [...s.options].find((x) => /Claudia Benedetti/.test(x.value)); if (o && s.value !== o.value) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
      const ya = await pg.waitForFunction(() => { const b = document.getElementById('pvMermaBox'); return b && b.style.display === 'block' && /Claudia/.test(document.getElementById('pvProvName').textContent); }, null, { timeout: 10000 }).then(() => true, () => false);
      if (ya) break;
    }
    const rec = await pg.evaluate(() => { const b = document.getElementById('pvMermaBox'); return b ? { vis: b.style.display, txt: b.textContent.replace(/\s+/g, ' ').slice(0, 400), prov: document.getElementById('pvProvName').textContent, mermas: (_MERMAS || []).filter((m) => /claudia/i.test(m.prov)).length } : null; });
    chk('Proveedores › Claudia Benedetti: «Mermas para reclamar» muestra el Franui por unidad', rec && rec.vis === 'block' && /Franui Leche/.test(rec.txt) && /1 u/.test(rec.txt) && /A reclamar: 1 u/.test(rec.txt), rec);
    if (OUT) await pg.screenshot({ path: OUT + '/merma_prov_' + ancho + '.png' });

    chk('sin errores de consola', err.length === 0, err);
    const bl = await pg.evaluate(() => (window.__bloqueados || []).filter((x) => !/merma_directo/.test(x)));
    console.log('         escrituras cortadas por la guarda: ' + bl.length + (bl.length ? ' · ' + bl.slice(0, 4).join(' | ') : ''));
    await ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
