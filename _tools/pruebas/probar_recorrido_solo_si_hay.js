/* RUTA › RECORRIDO SOLO CUANDO HAY RECORRIDO HOY (5/12/2026, Tadeo 13:44: «cuando no hay recorrido de búsqueda de
   proveedores, yo lo ocultaría… estamos 100% enfocados en vender en zona Home»). Con el ERP entero, la sesión de la base en
   solo lectura (sbses_guarda.js) y la lectura REAL de `mi_viernes_pantalla`:
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8163/app.html [ANCHOS=390,1440] [USUARIO=luqui]
       node probar_recorrido_solo_si_hay.js
   1) Con lo que dice la base hoy, la sub-tab se ve si y solo si `_mvHayHoy` (y no terminó). Se dice cuál de los dos casos tocó.
   2) Sin recorrido hoy: la sub-tab no está y Ruta abre en ARMADO aunque haya quedado guardada en RECORRIDO.
   3) En vivo: la base pasa a tener una OC que llega HOY (se le suma a la lectura real, en la respuesta) y llega una señal de
      erp:compras: la sub-tab aparece sola, sin tocar nada. Y al revés: la OC se recibe → al salir, se va.
   Nada escribe: la guarda corta toda directa. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8163/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number);
const USU = process.env.USUARIO || 'luqui';
const OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 500))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const HOY = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
const VE = () => { const t = document.querySelector('.tab[data-tab="viernes"]'); return !!t && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().width > 0; };

(async () => {
  const br = await pw.chromium.launch({ headless: true });
  try {
    for (const ancho of ANCHOS) {
      console.log('\n=== Recorrido solo si hay · ' + USU + ' · ' + ancho + 'px ===');
      const movil = ancho < 500, estado = { oc: '', lecturas: 0 };
      const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
        movil ? { viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
      /* Ruta guardada en RECORRIDO (como la dejó Lucas el viernes), y sin mv_siempre. */
      await ctx.addInitScript(`try{ localStorage.removeItem('mv_siempre'); localStorage.removeItem('mv_solo_prueba');
        localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:${JSON.stringify(USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco')},ts:Date.now()})); }catch(e){}` + sbses(process.env.SBSES, USU, []));
      await ctx.route(/\/rest\/v1\/rpc\/mi_viernes_pantalla/, async (r) => {
        estado.lecturas++;
        let d = null; try { const res = await r.fetch(); d = await res.json(); } catch (e) {}
        if (d && estado.oc) {
          d = Object.assign({}, d, { provs: (d.provs || []).concat([{ prov: 'PRUEBA Proveedor', total: 1000,
            lineas: [{ a: 'TJyQ', nom: 'Tarta Jamón y Queso', q: 1, rec: estado.oc === 'recibida', oc: 'OC-PRUEBA', llega: HOY, para: [] }] }]) });
        }
        r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
      });
      const pg = await ctx.newPage();
      const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
      pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
      await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
      await T(2500);
      /* Lo deja guardado en RECORRIDO y recarga, como quien abre la app al día siguiente. */
      await pg.evaluate(() => { try { rutCurrentTab = 'viernes'; saveLocal(); } catch (e) {} });
      await pg.reload({ waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
      await T(2000);
      await pg.evaluate(() => go('ruta'));
      const llego = await pg.waitForFunction(() => typeof _mv !== 'undefined' && _mv.d && _mv.d.ok, null, { timeout: 60000 }).then(() => true).catch(() => false);
      chk('llega el recorrido real de la base', llego, Object.assign({ lecturas: estado.lecturas }, await pg.evaluate(() => typeof _mv !== 'undefined' ? { err: _mv.err, pid: _mv.pidiendo, tab: rutCurrentTab, d: !!_mv.d, baseRpc: typeof _baseRpc, tabEl: !!document.querySelector('.tab[data-tab="viernes"]') } : 'sin _mv')));
      if (!llego) { console.log('         ' + JSON.stringify(await pg.evaluate(() => ({ loading: !(document.getElementById('rutLoadingView')||document.getElementById('loadingView')||{classList:{contains:()=>true}}).classList.contains('hidden'), errV: (document.getElementById('rutErrorView')||{}).textContent, ids: [...document.querySelectorAll('#pg-ruta [id$="View"]')].map(e=>e.id+':'+(e.classList.contains('hidden')?'h':'V')) }))));
        await pg.evaluate(() => _mvTabPintar()); await T(4000); console.log('         a mano: lecturas=' + estado.lecturas + ' d=' + await pg.evaluate(() => !!_mv.d)); await ctx.close(); continue; }
      await T(800);
      const s0 = await pg.evaluate(() => {
        const d = _mv.d, ps = _mvPasos(d), t = _mvTics(d.dia);
        return { hay: _mvHayHoy(d), term: _mvTerminado(d), dia: d.dia, elDia: _mvEsElDia(d), tab: rutCurrentTab,
          pasos: ps.map((p) => p.tipo + '@' + p.dia + (_mvTraba(p, t) ? '·pend' : '·ok')) };
      });
      const ve0 = await pg.evaluate(VE);
      console.log('         Hoy (' + HOY + ') la base dice: ' + JSON.stringify(s0));
      chk('la sub-tab se ve si y solo si hoy hay recorrido sin terminar (' + (s0.hay && !s0.term ? 'HAY' : 'NO HAY') + ')', ve0 === (s0.hay && !s0.term), { ve0, s0 });
      if (!(s0.hay && !s0.term)) {
        chk('sin recorrido hoy, Ruta guardada en RECORRIDO abre en ARMADO', s0.tab === 'armado', s0);
        const vista = await pg.evaluate(() => { const v = document.getElementById('viernesView'); return !!v && !v.classList.contains('hidden'); });
        chk('y la pantalla del recorrido no está a la vista', !vista);
        if (OUT) await pg.screenshot({ path: OUT + '/sin_recorrido_' + USU + '_' + ancho + '.png' });
        /* 3) En vivo: aparece una OC que llega hoy y llega la señal de compras. */
        estado.oc = 'pendiente';
        const r = await pg.evaluate(() => { const x = (_ENR.lista || []).filter((y) => y.nombre === 'recorrido-aparece')[0]; if (!x) return false; x.alCambio({ tabla: 'purchase_order_line' });   /* sin «prueba»: la sesión de la prueba es PRUEBA y descarta las reales (filtro) */ return true; });
        chk('está el escuchador en vivo «recorrido-aparece»', r);
        const t0 = Date.now();
        const aparecio = await pg.waitForFunction(VE, null, { timeout: 15000 }).then(() => true).catch(() => false);
        chk('con una OC que llega hoy y su señal, la sub-tab aparece sola (' + (Date.now() - t0) + ' ms)', aparecio);
        if (!aparecio) console.log('         ' + JSON.stringify(Object.assign({ lecturas: estado.lecturas }, await pg.evaluate(() => { const x = (_ENR.lista || []).filter((y) => y.nombre === 'recorrido-aparece')[0];
          return { rel: x.relecturas, sen: x.senales, pend: x.pend, vuelo: x.vuelo, vis: x.visible(), provs: (_mv.d.provs || []).map((v) => v.prov + ':' + (v.lineas || []).map((l) => l.llega).join()), pasos: _mvPasos(_mv.d).map((q) => q.tipo + '@' + q.dia), hay: _mvHayHoy(_mv.d), t: _mv.t }; }))));
        chk('y no te mueve de donde estás', await pg.evaluate(() => rutCurrentTab === 'armado'));
        if (OUT) await pg.screenshot({ path: OUT + '/aparece_' + USU + '_' + ancho + '.png' });
        await pg.evaluate(() => { _mv.entroAMano = true; switchTab('viernes'); });
        await T(1200);
        const tit = await pg.evaluate(() => { const e = document.querySelector('#mvBody .mv-dia, #mvBody .mv-fin-linea'); return e ? e.textContent : (document.getElementById('mvBody') || {}).textContent; });
        chk('adentro se ve el recorrido de hoy con el proveedor', /PRUEBA Proveedor|Hoy/.test(await pg.evaluate(() => document.getElementById('mvBody').textContent)), tit);
        if (OUT) await pg.screenshot({ path: OUT + '/con_recorrido_' + USU + '_' + ancho + '.png' });
        /* Recibida la OC: terminado. Estando adentro no te saca; al salir, se va. */
        estado.oc = 'recibida';
        await pg.evaluate(() => mvPedir(true)); await T(1500);
        chk('recibida la OC, estando adentro no te saca', await pg.evaluate(VE));
        await pg.evaluate(() => switchTab('armado')); await T(400);
        chk('al salir, la sub-tab se va', !(await pg.evaluate(VE)));
      } else {
        console.log('         (hoy hay recorrido real: los casos «sin recorrido» los cubre probar_viernes_se_va.js)');
      }
      chk('cero errores de JavaScript', err.length === 0, err);
      await ctx.close();
    }
  } catch (e) { mal++; console.log('  MAL  la prueba reventó: ' + (e && e.stack || e)); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
