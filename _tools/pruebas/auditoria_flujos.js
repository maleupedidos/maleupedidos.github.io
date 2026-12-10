/* AUDITORÍA DE FLUJOS CON TOQUES REALES (22-23/11/2026, Organizador: «escanear sin escribir NO prueba nada»).
   Entra como el ROBOT (modo ensayo: nada a Apps Script; las directas de la base SÍ viajan) y recorre lo que Tadeo usa todos
   los días tocando la pantalla como él: WebKit a 393 con toque (MOTOR=chromium → 1440 con mouse y el cajón abierto).
   Solo entidades PRUEBA (cliente «PRUEBA Robot», teléfono del robot, depósito «prueba»). Al final: robot_limpiar.
   Cada toque comprueba que debajo del dedo esté el botón (elementFromPoint): si una capa lo tapa, es un hallazgo.
     FLUJO=cobranza   + Pedido «Lo cobro después» con Efectivo / Transferencia / Mixto → cobrarlo desde la tab COBRANZA
                      (24/11/2026: tab propia, al lado de Caja; se entra por el menú)
                      (la pantalla manda Galicia; la base guarda «prueba» en todo pedido PRUEBA).
     FLUJO=yapago     + Pedido «Ya me pagó» con cada medio, tocando «Listo →» apenas guarda (Home #2567).
     FLUJO=juntada    alta «Juntada o evento», «Cobrar a… (3)», «Marcar pagó», «Cobrar a X», deshacer un pago y volver a
                      marcarlo (JNT_OTRO=1: como si se hubiera deshecho en otro celular) → Cobrado. La línea dice quién falta.
     FLUJO=ruta       ARMADO (la casilla) → RUTA «Entregado» → Cobranza; y sin señal: la cola sobrevive a recargar y sale sola.
     FLUJO=red        el representante carga su autopedido (su usuario y PIN) → la OC en Abastecimiento (Marcar como pedido,
                      la hoja de RECIBIR) → la bolsa en ARMADO y RUTA (el reloj de la página en el viernes) → el
                      representante marca «Entregado» en Mi Portal.
     FLUJO=instante   cada toque que escribe se ve en la pantalla en menos de 2 s (juntada desde la ficha, Casa, cobrar).
     FLUJO=todo       todos.   MEDIOS=Efectivo,Mixto (opcional) solo esos medios.   LIMPIAR=1 solo robot_limpiar.
   PW=<playwright-core> BASE=http://localhost:8155/app.html OUT=<dir> node auditoria_flujos.js
   En el robot nocturno (GitHub) corre contra app.maleu.com.ar, a 393 (WebKit) y a 1440 (Chromium). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
/* (4/12/2026, alerta #1027) Los dos candados: ningún toque que escribe sin probar que es de PRUEBA, y ninguna escritura a la
   base que nombre algo que no sea PRUEBA (ver robot_guarda.js). */
const { GUARDA_INIT } = require('./robot_guarda');
const BASE = process.env.BASE || 'http://localhost:8155/app.html', OUT = process.env.OUT || os.tmpdir();
const MOTOR = process.env.MOTOR || 'webkit', COMPU = MOTOR === 'chromium' && !process.env.CEL;   /* CEL=1 con chromium: el celular a 393 (si WebKit no anda en la máquina) */
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let SIN_RED = false;   /* (25/11/2026) el tramo sin señal: lo que falla ahí por no tener red no es un error de la app */
let ok = 0, mal = 0; const hall = [], AVISOS = [];   /* AVISOS: lo raro que no es falla (se dice al final, no pone rojo) */
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; hall.push(t); console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } return !!c; };

const INIT = `try{localStorage.setItem('maleu_ensayo','1');localStorage.removeItem('maleu_np_borrador');localStorage.removeItem('maleu_np_cola');}catch(e){}
  window.__confirms=[]; window.__confirmResp=true; window.confirm=function(m){window.__confirms.push(String(m).slice(0,200));return window.__confirmResp;};
  window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,200));};
  /* (24/11/2026) «Marcar pagó» pregunta cuánto pagó (831): contesta lo que diga __promptResp, o lo que propone la pantalla.
     (2/12/2026, #1003) Desde la v1431 el campo arranca VACÍO y «Le toca $X» va en el texto: aceptar vacío no anota nada, a
     propósito. Con el campo vacío el robot tipea lo que le toca, como Tadeo; sin «Le toca» en el texto, contesta vacío. */
  window.__promptResp=null; window.prompt=function(m,d){window.__confirms.push('PROMPT '+String(m).slice(0,200));if(window.__promptResp!=null)return String(window.__promptResp);
    if(d!=null&&d!=='')return String(d);var t=/Le toca [$] ?([0-9.]+)/i.exec(String(m));return t?t[1].replace(/[.]/g,''):'';};
  window.__posts=[]; (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    if(m!=='POST'||/auth\\/v1\\//.test(s)||/ui_medicion/.test(s))return f.apply(this,arguments);
    var it={u:s.replace(/^.*\\/rpc\\//,'rpc/').slice(0,70),b:String((x&&x.body)||'').slice(0,900),t:Date.now()}; window.__posts.push(it);
    return f.apply(this,arguments).then(function(r){ try{ r.clone().text().then(function(tx){it.r=r.status+' '+tx.slice(0,400);}); }catch(e){} return r; });};})();
  window.__shares=[]; window.__copiado=[]; window.__enToque=false;
  document.addEventListener('click',function(){ window.__enToque=true; setTimeout(function(){ window.__enToque=false; },0); },true);
  try{ Object.defineProperty(Navigator.prototype,'canShare',{configurable:true,value:function(d){ return !window.__sinShare&&!!(d&&d.files&&d.files.length); }});
    Object.defineProperty(Navigator.prototype,'share',{configurable:true,value:function(d){ window.__shares.push({d:d,toque:window.__enToque}); return Promise.resolve(); }}); }catch(e){}
  try{ Object.defineProperty(Navigator.prototype,'clipboard',{configurable:true,get:function(){ return {writeText:function(t){ window.__copiado.push(String(t)); return Promise.resolve(); }}; }}); }catch(e){}
  /* (9/12/2026) UNA versión por corrida. La noche del 7/12 se publicaron v1524 y v1525 (Flujos) en medio de la corrida: el
     cartel «Hay una versión nueva» quedó fijo abajo y tapó GUARDAR y «Mandar la cuenta» (MAL en WebKit y en Chromium con
     el ERP bien). El robot prueba la versión con la que arrancó: el aviso se anota (y se dice al final) pero no se pinta
     ni recarga. Se reasigna en DOMContentLoaded: la declaración del ERP la pisaría si se pusiera antes. */
  window.__verNueva=null; document.addEventListener('DOMContentLoaded',function(){ window._aplicarVersionNueva=function(c){ if(c&&c.length&&!window.__verNueva)window.__verNueva=String(c[0].v||'?'); }; });`;

let pg, br, errs = [];
/* Las credenciales: los secrets de GitHub (ROBOT_USUARIO, ROBOT_PIN, ROBOT_PIN_REP) o ~/.maleu/robot.json. Nunca se imprimen. */
function credRobot() {
  if (process.env.ROBOT_USUARIO && process.env.ROBOT_PIN) return { usuario: process.env.ROBOT_USUARIO, pin: process.env.ROBOT_PIN, repUsuario: process.env.ROBOT_REP_USUARIO || 'pruebarobot', pinRep: process.env.ROBOT_PIN_REP || '' };
  return JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
}
async function abrir() {
  br = await pw[MOTOR].launch();
  const ctx = await br.newContext(COMPU ? { timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 1440, height: 900 } } : { timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  /* GUARDA_INIT va DESPUÉS de INIT: su fetch envuelve al de INIT, así una escritura bloqueada no llega ni a la red. */
  await ctx.addInitScript(INIT + ';' + GUARDA_INIT);
  /* PROBAR_SALTO=1 (10/12/2026): la prueba de la prueba del #1064. La casa del robot es nueva: «¿Cómo nos conociste?»
     aparece cuando contesta `casa_es_nueva` (~270 ms después de tipear el lote), y el toque de «Más opciones» centra su
     botón ~90 ms después de esa consulta: la respuesta cae ADENTRO de la espera del toque y el formulario baja ~180 px.
     Chromium sostiene la vista cuando algo crece arriba (scroll anchoring) y WebKit —el iPhone, y el robot a 393— no: por
     eso en Chromium no se ve. Esto lo apaga, para verlo en una compu donde WebKit no corre. */
  if (process.env.PROBAR_SALTO) {
    await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{overflow-anchor:none!important}'; document.head.appendChild(s); })); }
  pg = await ctx.newPage();
  /* (9/12/2026) El error de JS también lleva la marca «sin red» si pasó en el tramo sin señal: WebKit rechaza las lecturas
     que fallan sin red como «<url> due to access control checks» (pageerror, no consola), y el robot 48301406903 dio rojo
     con 7 de esas (pedidos_light, mi_viernes, ruta_entregas…) en la pasada de iPhone. Fuera del tramo sin señal, el mismo
     mensaje sigue siendo un MAL: un error real de permisos en WebKit no pasa callado. */
  pg.on('pageerror', (e) => errs.push((SIN_RED ? 'sin red · ' : '') + 'JS: ' + String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push((SIN_RED ? 'sin red · ' : '') + 'consola: ' + m.text().slice(0, 200)); });
  pg.on('response', (r) => { if (r.status() >= 400 && /supabase\.co\/rest/.test(r.url())) errs.push('base ' + r.status() + ': ' + r.url().replace(/^.*\/rest\/v1\//, '').split('?')[0]); });
  const cred = credRobot();
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
  await pg.fill('#loginUser', cred.usuario); await pg.fill('#loginPin', String(cred.pin));
  await pg.evaluate(() => panelDoLogin());
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario && typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
  if (COMPU) await pg.evaluate(() => { if (!document.body.classList.contains('sb-open') && typeof sbToggle === 'function') sbToggle(); });
}
const rpc = (fn, p) => pg.evaluate(async ([fn, p]) => { const sb = await _sbPermiso(true); const r = await fetch(sb.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify(p || {}) });
  const t = await r.text(); try { return Object.assign({ http: r.status }, JSON.parse(t)); } catch (e) { return { http: r.status, texto: t.slice(0, 300) }; } }, [fn, p]);
async function esperar(fn, arg, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = await pg.evaluate(fn, arg); if (v) return v; } catch (e) {} await T(300); } return null; }

/* Un toque de verdad: el elemento visible que matchea (y contiene `txt`, dentro de `dentro`), centrado en pantalla, y
   comprobando que el punto del toque caiga en él. Devuelve {txt} o null. */
/* (25/11/2026) El «Cobrar» de un pedido en Cobranza, por su clave (h|N° en el onclick): estable aunque Cobranza se repinte
   entre que se encuentra la tarjeta y el toque (pantalla al instante, v1333). Una marca data-au se pierde en el repintado. */
const cobrarDe = (n) => '.cobro-btn-cobrado[onclick*="|' + n + "'\"]";
/* (25/11/2026) «Cobrar» de un pedido en Cobranza, sea su propia tarjeta o la del cliente con varios pedidos (agrupada: se tilda
   su renglón y «Cobrar…»). Sin marcas data-*: Cobranza se repinta al instante y una marca puesta antes del toque se pierde. */
async function tocarCobrar(n) {
  const casa = await pg.evaluate((n) => { const c = [].slice.call(document.querySelectorAll('.cg-card')).find((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0); return c ? (c.getAttribute('data-casa') || '') : null; }, n);
  if (casa === null) return tocar(cobrarDe(n), 'Cobrar');
  const sel = '.cg-card[data-casa="' + casa.replace(/"/g, '\\"') + '"]';
  const on = await pg.evaluate(([sel, n]) => [].slice.call(document.querySelectorAll(sel + ' .cg-row')).map((x) => ({ n: (x.textContent.match(/#(\d+)/) || [])[1], on: x.classList.contains('on') })), [sel, n]);
  for (const r of on) { if ((r.n === String(n)) !== r.on) await tocar(sel + ' .cg-row', '#' + r.n); }
  return tocar(sel + ' .cg-cobrar', 'Cobrar');
}
/* opt.prueba (4/12/2026, #1027): el toque ESCRIBE, así que solo vale sobre un elemento que demuestra ser de PRUEBA
   (window.__esPrueba): nunca «el primero que se ve». Si no hay uno de PRUEBA, no toca nada. */
async function tocar(sel, txt, dentro, opt) {
  opt = opt || {};
  const b = await pg.evaluate(([sel, txt, dentro, pr]) => {
    const raiz = dentro ? document.querySelector(dentro) : document; if (!raiz) return { no: 'sin ' + dentro };
    const e = [].slice.call(raiz.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden' && (!txt || x.textContent.replace(/\s+/g, ' ').trim().indexOf(txt) >= 0) && (!pr || (typeof window.__esPrueba === 'function' && window.__esPrueba(x, sel))); })[0];
    if (!e) return { no: 'no encontré ' + sel + (txt ? ' «' + txt + '»' : '') + (pr ? ' de PRUEBA' : '') };
    e.scrollIntoView({ block: 'center', inline: 'center' }); return { ok: 1, y: e.getBoundingClientRect().top };
  }, [sel, txt || '', dentro || '', !!opt.prueba]);
  if (!b || b.no) { if (!opt.callado) console.log('       (toque) ' + (b && b.no)); return null; }
  await T(350);
  /* (10/12/2026, #1064) Se toca cuando la pantalla dejó de moverse, como el dedo. En + PEDIDO la casa del robot es nueva:
     «¿Cómo nos conociste?» aparece cuando contesta la base (~270 ms después del lote) y empuja el formulario ~180-280 px
     DENTRO de esta espera. WebKit (el iPhone, el robot a 393) no sostiene la vista como Chromium, así que el botón bajaba
     abajo del pie y el toque caía en «Depósito Moresco» o en el total. Si se corrió: se centra de nuevo y se avisa. */
  const yAhora = () => pg.evaluate(([sel, txt, dentro, pr]) => { const raiz = dentro ? document.querySelector(dentro) : document; if (!raiz) return null;
    const e = [].slice.call(raiz.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!txt || x.textContent.replace(/\s+/g, ' ').trim().indexOf(txt) >= 0) && (!pr || (typeof window.__esPrueba === 'function' && window.__esPrueba(x, sel))); })[0];
    return e ? Math.round(e.getBoundingClientRect().top) : null; }, [sel, txt || '', dentro || '', !!opt.prueba]);
  for (let k = 0, y0 = Math.round(b.y), quieto = 0; k < 20 && quieto < 2; k++) {
    const y = await yAhora(); if (y == null) break;
    if (Math.abs(y - y0) > 4) {
      AVISOS.push('la pantalla se corrió ' + (y - y0) + ' px después de centrar «' + (txt || sel) + '» (' + (COMPU ? '1440' : '393') + '): se centró de nuevo antes de tocar');
      await pg.evaluate(([sel, txt, dentro, pr]) => { const raiz = dentro ? document.querySelector(dentro) : document; const e = raiz && [].slice.call(raiz.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!txt || x.textContent.replace(/\s+/g, ' ').trim().indexOf(txt) >= 0) && (!pr || (typeof window.__esPrueba === 'function' && window.__esPrueba(x, sel))); })[0]; if (e) e.scrollIntoView({ block: 'center', inline: 'center' }); }, [sel, txt || '', dentro || '', !!opt.prueba]);
      await T(150); y0 = await yAhora(); quieto = 0; if (y0 == null) break;
    } else quieto++;
    await T(150);
  }
  const p = await pg.evaluate(([sel, txt, dentro, pr]) => {
    const raiz = dentro ? document.querySelector(dentro) : document;
    const e = [].slice.call(raiz.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden' && (!txt || x.textContent.replace(/\s+/g, ' ').trim().indexOf(txt) >= 0) && (!pr || (typeof window.__esPrueba === 'function' && window.__esPrueba(x, sel))); })[0];
    if (!e) return null; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const h = document.elementFromPoint(x, y); const tapa = h && h !== e && !e.contains(h) && !(e.tagName === 'INPUT' && h.tagName === 'LABEL' && h.contains(e)) && !(h.tagName === 'LABEL' && h.control === e);
    const fuera = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
    return { x, y, txt: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 50), tapa: tapa ? (h.id ? '#' + h.id : h.tagName.toLowerCase() + '.' + String(h.className || '').split(' ').slice(0, 2).join('.')) + ' «' + String(h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '»' : '', fuera };
  }, [sel, txt || '', dentro || '', !!opt.prueba]);
  if (!p) return null;
  if (p.tapa || p.fuera) chk('toque «' + (txt || sel) + '» sin nada encima' + (COMPU ? ' (1440)' : ' (393)'), false, { tapa: p.tapa, fuera: p.fuera, x: Math.round(p.x), y: Math.round(p.y) });
  if (COMPU) await pg.mouse.click(p.x, p.y); else await pg.touchscreen.tap(p.x, p.y);
  await T(opt.espera || 500); return p;
}
const visible = (sel) => pg.evaluate((sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.classList.contains('hidden'); }, sel);
const foto = (n) => pg.screenshot({ path: path.join(OUT, 'au_' + (COMPU ? '1440' : '393') + '_' + n + '.png') }).catch(() => {});
async function verPedido(h, n, hasta, ms) {
  let vp = null; const t0 = Date.now();
  while (Date.now() - t0 < (ms || 20000)) { const v = await rpc('robot_verificar', { p: { pedido: h + '|' + n } }).catch(() => null); vp = v && v.pedido; if (vp && (!hasta || hasta(vp))) break; await T(1500); }
  return vp;
}
async function cajaDe(h, n) {
  const cjr = await rpc('caja_light_pantalla', { p_desde: new Date(Date.now() - 86400000).toISOString() }).catch((e) => ({ err: String(e.message || e) }));
  if (!cjr || cjr.err || !Array.isArray(cjr.movimientos)) return { err: (cjr && (cjr.err || cjr.message || cjr.http)) || 'sin movimientos' };
  const m = cjr.movimientos.filter((x) => x.hoja === h && String(x.pedido || '') === String(n));
  return { n: m.length, ef: m.filter((x) => x.met === 'Efectivo').reduce((a, x) => a + (Number(x.$) || 0), 0), dig: m.filter((x) => x.met !== 'Efectivo').reduce((a, x) => a + (Number(x.$) || 0), 0), cta: m.map((x) => x.cta).join(',') };
}

/* ── + PEDIDO: el formulario. Lo que Tadeo tipea va con fill; lo que toca, con toques. ─────────────────────────────── */
let E = null;
async function irNuevo() {
  await pg.evaluate(() => { try { cerrarCobroRuta(); } catch (e) {} go('ruta'); });
  await pg.waitForFunction(() => typeof switchTab === 'function' && typeof npSetPago === 'function', null, { timeout: 60000 });
  const tq = await tocar('.tab[data-tab="nuevo"]', '', '', { callado: true }) || await pg.evaluate(() => switchTab('nuevo'));
  await T(2500); await pg.evaluate(() => { try { npReset(); } catch (e) {} });
  /* PROBAR_OCULTO=1: la prueba de la prueba. Esconde + PEDIDO la primera vez, para ver que el diagnóstico y el reintento andan. */
  if (process.env.PROBAR_OCULTO && !irNuevo.probado) { irNuevo.probado = 1; await pg.evaluate(() => { const v = document.getElementById('nuevoView'); if (v) v.classList.add('hidden'); }); }
  /* (9/12/2026) Se espera a que el formulario esté A LA VISTA antes de tipear. La noche del 9/12, en el tramo sin señal
     (que arranca con + Pedido apenas entra, con Ruta en frío), #npNombre quedó escondido 30 s y fill reventó sin decir por
     qué. Si no aparece en 15 s: se anota el estado de la pantalla (para saber si es del ERP), una foto, y se entra de nuevo
     una vez. Si la segunda tampoco, es MAL con el diagnóstico. */
  if (await esperar(formNuevoVisible, null, 15000)) return;
  const dx = await diagNuevo(); await foto('nuevo_oculto');
  console.log('       (aviso) + PEDIDO no quedó a la vista ' + (tq && tq.x ? 'después del toque en la pestaña' : 'con switchTab') + ': ' + JSON.stringify(dx));
  await pg.evaluate(() => { try { cerrarCobroRuta(); } catch (e) {} go('ruta'); switchTab('nuevo'); });
  await T(1500); await pg.evaluate(() => { try { npReset(); } catch (e) {} });
  const ok2 = await esperar(formNuevoVisible, null, 15000);
  if (ok2) AVISOS.push('+ PEDIDO tardó en quedar a la vista y entró al segundo intento: ' + JSON.stringify(dx).slice(0, 300));
  else chk('+ PEDIDO queda a la vista para cargar', false, await diagNuevo());
}
/* El formulario se ve: el input tiene caja y ningún ancestro está escondido (lo mismo que mira fill de Playwright). */
const formNuevoVisible = () => { const e = document.getElementById('npNombre'); if (!e || !e.getClientRects().length) return null; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' || null; };
/* Qué hay en pantalla cuando + PEDIDO no aparece: la tab del panel, la sub-tab de Ruta, qué vistas están prendidas y qué capa está arriba. */
const diagNuevo = () => pg.evaluate(() => {
  const vis = (id) => { const e = document.getElementById(id); return e ? (e.getClientRects().length ? 've' : (e.classList.contains('hidden') ? 'hidden' : 'sin caja')) : 'no existe'; };
  const t = document.querySelector('#pg-ruta .tab.active, .tab.active'); const r = document.getElementById('npNombre');
  const arriba = r ? (() => { const b = r.getBoundingClientRect(); const h = document.elementFromPoint(b.left + 5, b.top + 5); return h ? (h.id || h.tagName + '.' + String(h.className || '').split(' ')[0]) : ''; })() : '';
  return { cur: typeof cur !== 'undefined' ? cur : '?', tab: t ? t.getAttribute('data-tab') : '', vistas: ['p-ruta', 'loadingView', 'emptyView', 'errorView', 'viernesView', 'armadoView', 'rutaView', 'cobrosView', 'nuevoView', 'cobroRutaOverlay'].map((i) => i + ':' + vis(i)).join(' '),
    arriba, version: window.__verNueva || '', login: vis('loginScreen'), online: navigator.onLine };
});
/* El carrito de + Pedido con SOLO el producto PRUEBA, o un error: nunca un producto real (regla del 24/11/2026). */
function robotSoloPrueba([pid, q]) {
  pid = Number(pid);
  if (!(pid > 0)) return { err: 'falta el id de tienda de PRUEBA (robot_entidades_pantalla.producto_id): no uso un producto real' };
  if (!NP_CAT_FLAT.some((x) => x.id === pid)) { const it = { id: pid, abbr: 'PRUEBA', n: 'PRUEBA' }; NP_CAT.push({ cat: 'PRUEBA', items: [it] }); NP_CAT_FLAT.push(it); }
  if (!(npLineUnit('PRUEBA', '') > 0)) { try { window.NP_PRECIOS.PRUEBA = { p: 1000, c: 500, pc: 1000 }; } catch (e) {} }
  /* `npCart` NO se lee de window: npReset lo reasigna y la copia publicada queda vieja. Se mira el contador de cada tarjeta. */
  const otros = () => [].filter.call(document.querySelectorAll('[id^="npQty_"]'), (x) => x.id !== 'npQty_' + pid && Number(x.textContent) > 0).map((x) => x.id);
  if (otros().length) return { err: 'el carrito ya traía productos reales: ' + otros().join() };
  const t0 = (npDiscountInfo() || {}).total || 0;
  npQty(pid, q);
  const tot = (npDiscountInfo() || {}).total || 0, u = npLineUnit('PRUEBA', '');
  if (otros().length) return { err: 'el carrito no quedó solo con PRUEBA: ' + otros().join() };
  if (!(tot > 0) || t0 !== 0 || tot > u * q + 0.5) return { err: 'el total no es solo PRUEBA (antes ' + t0 + ', ahora ' + tot + ', PRUEBA ' + u + ' x ' + q + '): no uso un producto real' };
  return { id: String(pid), total: tot };
}
async function cargarPedido(medio, yaPago, opt) {
  opt = opt || {};
  await irNuevo();
  /* El robot no recibe las cuentas de cobro (vienen con la lectura de Red, solo admin/gerente): la suya, como única. */
  /* (23/11) Sin sembrar: las cuentas reales, como las ve Tadeo. Un cobro PRUEBA en «galicia» no entra a su caja
     (caja_light_base lee sales_order_real y order_payment_real, que dejan afuera lo PRUEBA). */
  await tocar('.np-zona [onclick*="Home"], [onclick^="npSetZona(\'Home\'"]', '', '', { callado: true }) || await pg.evaluate(() => npSetZona('Home'));
  await pg.fill('#npNombre', 'PRUEBA Robot'); await pg.fill('#npTel', String(E.telefono || '5490000000001')); await pg.fill('#npLote', '9');
  /* (24/11/2026) SOLO el producto PRUEBA. Hasta hoy, si PRUEBA no daba precio se caía a los ids 14, 1, 19 y 3: el 14 es la
     Torta Golosa y el robot le sacó 4 reales a ustariz (pedidos 905093-905098) más ~300 sin depósito. PRUEBA no tiene
     tarjeta en + Pedido (`catalogo_ruta` lo deja afuera a propósito): se la agrega el robot en SU navegador. */
  const prod = await pg.evaluate(robotSoloPrueba, [E.producto_id, opt.qty || 1]);
  if (prod && prod.err) return { err: prod.err };
  if (opt.juntada) {
    /* Vive en «Más opciones» (plegado): primero se abre. */
    if (!(await pg.evaluate(() => { const d = document.querySelector('details.np-extras'); return !d || d.open; }))) await tocar('details.np-extras > summary', '');
    await tocar('.np-dest .np-chip', 'Juntada o evento'); chk('+ Pedido: «Juntada o evento» queda elegido', await pg.evaluate(() => !!(document.getElementById('npGrupal') || {}).checked)); }
  if (!prod) return { err: 'sin producto con precio' };
  const hoy = await pg.evaluate(() => npIsoDe(new Date()));
  await tocar('#npFechas [onclick*="' + hoy + '"]', '', '', { callado: true }) || await pg.evaluate((hoy) => { const b = document.querySelector('#npFechas [onclick*="' + hoy + '"]'); if (b) b.click(); }, hoy);
  /* (27/11/2026) «Sale de» son botones en el pie (npDepWrap), sin nada marcado para el robot: se toca «prueba». */
  await tocar('.np-dep-op[data-dep="' + (E.deposito || 'prueba') + '"]', '', '', { callado: true });
  const depOk = await pg.evaluate((DEP) => {
    const ee = document.getElementById('npEstadoEntrega'); ee.value = 'Entregado'; ee.dispatchEvent(new Event('change', { bubbles: true }));
    const og = document.getElementById('npOrigen'); og.value = 'Pendiente'; og.dispatchEvent(new Event('change', { bubbles: true }));
    return typeof npDepElegido === 'function' && npDepElegido() === DEP;
  }, E.deposito || 'prueba');
  /* (24/11/2026) Sin el depósito prueba, el pedido Entregado saldría del freezer por defecto (ustariz): corta. */
  if (!depOk) return { err: 'el selector «Sale de» no tiene el depósito prueba: no guardo (saldría de un freezer real)' };
  await tocar('.np-pago .np-chip', medio);
  const pagoSel = await pg.evaluate(() => [].map.call(document.querySelectorAll('.np-chip[data-pago].active'), (b) => b.dataset.pago).join());
  chk(medio + ': tocar el chip deja elegido «' + medio + '»', pagoSel === medio, pagoSel);
  if (yaPago) await tocar('#npYaCobrado');
  const antes = await pg.evaluate(() => (D.pedidos || []).filter((x) => /PRUEBA Robot/.test(x.c || '')).map((x) => x.h + '|' + x.n));
  return { prod, antes };
}
/* (26/11/2026, alerta #956) Desde la v1341 (851) a una casa nueva se le pregunta «¿Cómo nos conoció?», obligatoria: sin
   contestarla GUARDAR corta y no sale el alta. La casa del robot es nueva siempre (robot_limpiar le borra los pedidos).
   Se contesta con un toque, como Tadeo; antes se espera a que `casa_es_nueva` haya vuelto. Va en UNA función: el primer
   arreglo estaba solo en `guardar()` y «Ya me pagó» toca GUARDAR por su cuenta, así que siguió sin alta (5 medios × 2 motores). */
/* `npConocio` vive adentro de la sub-app: la de window es una copia. Se mide el DOM. El rpc tarda: hasta 4 s. */
async function contestarConocio() {
  /* (1/12/2026, alertas #995 y #1002 del robot) El catálogo de la base llega cuando llega y _npCatAplicar reemplaza NP_CAT
     en el lugar, sin PRUEBA: el total cambia y GUARDAR corta. Antes de cada GUARDAR se vuelve a agregar si hace falta. */
  await pg.evaluate((pid) => { pid = Number(pid); if (!(pid > 0) || NP_CAT_FLAT.some((x) => x.id === pid)) return;
    const it = { id: pid, abbr: 'PRUEBA', n: 'PRUEBA' }; NP_CAT.push({ cat: 'PRUEBA', items: [it] }); NP_CAT_FLAT.push(it); try { npUpdateTotal(); } catch (e) {} }, E && E.producto_id).catch(() => {});
  const pregunta = await esperar(() => { const w = document.getElementById('npConocioWrap'); return !!(w && w.style.display !== 'none'); }, null, 4000);
  if (!pregunta) return;
  await tocar('#npConocio .np-chip', 'Otro');
  chk('+ Pedido: «¿Cómo nos conoció?» (casa nueva) queda contestada', await pg.evaluate(() => (document.querySelector('#npConocio .np-chip.active') || {}).textContent === 'Otro'));
}
/* (4/12/2026, #1027) El candado de la red (robot_guarda.js) deja escribir solo sobre pedidos PRUEBA. Uno recién creado puede
   no estar todavía en D.pedidos: el robot lo anota acá y el candado lo lee (sobrevive a recargar la página). */
async function marcarPrueba(h, n) {
  await pg.evaluate(([h, n]) => { try { const k = JSON.parse(localStorage.getItem('robot_prueba_refs') || '[]'); k.push('n:' + h + '|' + n, 'r:-' + n); localStorage.setItem('robot_prueba_refs', JSON.stringify(k.slice(-400))); } catch (e) {} }, [String(h), String(n)]).catch(() => {});
}
async function guardar(antes) {
  const n0 = await pg.evaluate(() => window.__posts.length);
  await contestarConocio();
  const g =await tocar('button', 'GUARDAR', '#nuevoView', { espera: 300 }) || await tocar('button', 'GUARDAR');
  if (!g) return { err: 'no encontré GUARDAR' };
  /* El número: lo que devuelve el alta. */
  const alta = await esperar((n0) => { const p = window.__posts.slice(n0).find((x) => /alta/i.test(x.u) && x.r); if (!p) return null; const m = /"n"\s*:\s*"?(\d+)/.exec(p.r) || /"ref"\s*:\s*"?(\d+)/.exec(p.r); const c = /"canal"\s*:\s*"([^"]+)"/.exec(p.b || ''); return { u: p.u, r: p.r.slice(0, 200), n: m && m[1], canal: c ? c[1] : 'Home' }; }, n0, 30000);
  if (alta && alta.n) await marcarPrueba(alta.canal, alta.n);
  return alta || { err: 'el alta no volvió en 30 s', posts: await pg.evaluate((n0) => window.__posts.slice(n0).map((p) => p.u + ' → ' + (p.r || '…').slice(0, 80)), n0) };
}

/* El cuadro de cobro abierto: elegir medio (si hace falta), montos de Mixto, quién cobró, y Confirmar. */
/* (24/11/2026, Home 2574) DOS MIXTOS CON PROPINA, los que mordían. Ruta repartía el TOTAL en proporción a lo recibido:
   85.090 pagados con 80.000 en efectivo + 5.100 transferidos daba ef 79.991 / tr 5.099. Acá: 1.250 transferidos (exacto) y
   el resto en un billete redondeado a los $100 → sobran $50 de propina, que tienen que quedar en el EFECTIVO.
   «Mixto propina»: el billete justo. «Mixto vuelto»: un billete de mil de más y el vuelto. Esperado: tr 1.250 exacto,
   ef = total − 1.250, propina 50 en efectivo. Con el reparto viejo, con 4.000: ef 2.765 / tr 1.235. */
const MX_TR = 1250, MX_PROP = 50;
const esMixtoProp = (m) => m === 'Mixto propina' || m === 'Mixto vuelto';
const medioBase = (m) => (m.indexOf('Mixto') === 0 ? 'Mixto' : m);
async function cobrarEnCuadro(medio, tot) {
  const mb = medioBase(medio);
  let ef = mb === 'Efectivo' ? tot : mb === 'Mixto' ? Math.round(tot / 2) : 0, tr = tot - ef, recEf = ef, camEf = 0;
  if (esMixtoProp(medio)) {
    tr = MX_TR; ef = tot - MX_TR;
    recEf = Math.ceil((ef + 1) / 100) * 100; if (recEf - ef !== MX_PROP) recEf = ef + MX_PROP;   /* sobra justo la propina */
    if (medio === 'Mixto vuelto') { camEf = 1000; recEf += 1000; }
  }
  const pre = await pg.evaluate(() => [].map.call(document.querySelectorAll('#cobroRutaFp .cobro-pill.on'), (b) => b.textContent.trim()).join());
  chk(medio + ': el cuadro viene con «' + mb + '» elegido (lo que se cargó)', pre === mb, pre);
  if (pre !== mb) await tocar('#cobroRutaFp .cobro-pill', mb);
  if (mb === 'Mixto') { await pg.fill('#cobroRecEf', String(recEf)); await pg.fill('#cobroRecMP', String(tr)); await T(400); }
  if (camEf) {
    if (!(await visible('#cobroCamEf'))) await tocar('#cobroToggleCambio', '');
    await pg.fill('#cobroCamEf', String(camEf)); await T(400);
  }
  /* Lo que sobra: «Es propina», el botón que tocó Santos en el 2574. */
  if (esMixtoProp(medio)) { await tocar('button', 'Es propina', '#cobroRutaOverlay'); await T(400); }
  if (medio === 'Efectivo') {
    /* Lo que te dio el cliente: si lo pide, el total justo. */
    if (await visible('#cobroRecEf')) { const v = await pg.inputValue('#cobroRecEf').catch(() => ''); if (!v) { await pg.fill('#cobroRecEf', String(tot)); await T(300); } }
  }
  if (await visible('#cobroQuienSection')) {
    const q = await pg.evaluate(() => { const qs = [].slice.call(document.querySelectorAll('#cobroQuien .cobro-pill')).filter((b) => b.offsetParent); return { hay: qs.length, on: qs.filter((b) => b.classList.contains('on')).map((b) => b.textContent.trim()) }; });
    if (q.hay && !q.on.length) await tocar('#cobroQuien .cobro-pill', '');
  }
  /* (1/12/2026) Con transferencia el botón espera a las cuentas («Trayendo las cuentas…», para saber a dónde entró): una
     persona espera ese segundo. Se le dan hasta 10 s y se anota cuánto tardó; más que eso sí es un MAL. */
  const leerBoton = () => pg.evaluate(() => { const b = document.getElementById('btnCobroRutaOk'); const er = document.getElementById('cobroRutaErr'); return { txt: b ? b.textContent.trim() : '', dis: !!(b && b.disabled), err: er ? er.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) : '' }; });
  let b = await leerBoton(); const tCtas = Date.now();
  while (b.dis && /Trayendo las cuentas/.test(b.txt) && Date.now() - tCtas < 10000) { await T(250); b = await leerBoton(); }
  if (Date.now() - tCtas > 300) b.esperoCuentasMs = Date.now() - tCtas;
  if (b.esperoCuentasMs) console.log('       las cuentas tardaron ' + b.esperoCuentasMs + ' ms en llegar');
  if (!chk(medio + ': «Confirmar cobro» habilitado', !b.dis, b)) { await foto('cuadro_trabado_' + medio); return { ef, tr, ok: false }; }
  await foto('cuadro_' + medio);
  /* La cuenta que va a mandar la pantalla, leída justo antes de confirmar (después Cobranza recarga las cuentas). */
  const cta = await pg.evaluate((m) => { try { return _ctaDeCobro(_cobroRutaState || { cta: '' }, m) || ''; } catch (e) { return '?'; } }, medio);
  await tocar('#btnCobroRutaOk', '', '', { espera: 800 });
  const cerro = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return !o || o.classList.contains('hidden'); }, null, 15000);
  chk(medio + ': el cuadro se cierra después de confirmar', !!cerro, await pg.evaluate(() => ({ err: (document.getElementById('cobroRutaErr') || {}).innerText, c: window.__confirms.slice(-2) })));
  return { ef, tr, ok: !!cerro, cta, exacto: esMixtoProp(medio), prop: esMixtoProp(medio) ? MX_PROP : 0 };
}
async function chequearCobrado(h, n, medio, ef, tr, cta, ex) {
  ex = ex || {}; const tolEf = ex.exacto ? 0.5 : 100;
  const vp = await verPedido(h, n, (v) => v.estado_pago === 'Cobrado', 25000);
  const post = await pg.evaluate((n) => (window.__posts.filter((x) => /cobrar/i.test(x.u) && x.b.indexOf(String(n)) >= 0).pop() || {}), n);
  const mc = /"cuenta"\s*:\s*"([^"]*)"/.exec(post.b || ''); console.log('       POST ' + (post.u || '?') + ' cuenta=«' + (mc ? mc[1] : '?') + '»');
  if (!chk(medio + ': #' + n + ' en la base Cobrado', vp && vp.estado_pago === 'Cobrado', vp)) return;
  chk(medio + ': forma «' + vp.forma + '»', vp.forma === medioBase(medio), vp);
  chk(medio + ': importes ef ' + vp.efectivo + ' / tr ' + vp.transferencia + ' (esperaba ' + ef + ' / ' + tr + ')', Math.abs(Number(vp.efectivo) - ef) <= tolEf && Math.abs(Number(vp.transferencia) - tr) <= 0.5, vp);
  if (ex.exacto) chk(medio + ': propina ' + JSON.stringify(vp.propina) + ' (esperaba ' + ex.prop + ' en efectivo)', JSON.stringify(vp.propina || '').indexOf(String(ex.prop)) >= 0, vp);
  chk(medio + ': quién cobró «' + (vp.cobrador || '') + '»', !!vp.cobrador, vp);
  /* La pantalla tiene que mandar Galicia; la base guarda «prueba» en todo pedido PRUEBA (triggers _so/_op_cuenta_prueba). */
  if (tr > 0) chk(medio + ': la pantalla manda la cuenta «' + (mc ? mc[1] : '?') + '» (Galicia) y la base la guardó («' + vp.cuenta + '», PRUEBA → prueba)', mc && mc[1] === 'galicia' && cta === 'galicia' && vp.cuenta === 'prueba', { post: post.b && post.b.slice(0, 300), vp });
  const cj = await cajaDe(h, n);
  chk(medio + ': en la caja ef ' + cj.ef + ' / digital ' + cj.dig + ' (' + cj.cta + ')', !cj.err && cj.n > 0 && Math.abs(cj.ef - ef - (ex.prop || 0)) <= tolEf && Math.abs(cj.dig - tr) <= 0.5, cj);
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} });
  const pd = await esperar(([h, n]) => { const p = (D.pedidos || []).find((x) => x.h === h && String(x.n) === String(n)); return p && p.ep === 'Cobrado' ? { es: p.es, ep: p.ep } : null; }, [h, n], 15000);
  chk(medio + ': la pantalla lo muestra Entregado + Cobrado', pd && pd.es === 'Entregado', pd);
}

/* ── FLUJO 1: «Lo cobro después» y cobrar desde COBRANZA ───────────────────────────────────────────────────────── */
async function flujoCobranza() {
  const medios = (process.env.MEDIOS || 'Efectivo,Transferencia,Mixto,Mixto propina,Mixto vuelto').split(',');
  for (const medio of medios) {
    console.log('\n── ' + medio + ' · Lo cobro después → Cobranza');
    const f = await cargarPedido(medioBase(medio), false, esMixtoProp(medio) ? { qty: 4 } : undefined);
    if (f.err) { chk(medio + ': cargar el formulario', false, f); continue; }
    await foto('np_' + medio);
    const al = await guardar(f.antes);
    if (!chk(medio + ': GUARDAR da el alta', al && al.n, al)) continue;
    const n = al.n, tot = f.prod.total;
    /* Sin «Ya me pagó» no tiene que abrirse ningún cuadro de cobro. */
    await T(2500);
    chk(medio + ': sin «Ya me pagó» no se abre el cobro', !(await visible('#cobroRutaOverlay')));
    const v0 = await verPedido('Home', n, (v) => !!v.estado_pago, 15000);
    chk(medio + ': #' + n + ' quedó Entregado + No Cobrado, forma ' + (v0 && v0.forma), v0 && v0.estado_pago !== 'Cobrado' && v0.forma === medioBase(medio), v0);
    /* Listo → y a COBRANZA, con el toque en la pestaña. */
    await tocar('button', 'Listo', '#nuevoView', { callado: true });
    await irCobranza();
    const card = await esperar((n) => {
      const cs = [].slice.call(document.querySelectorAll('#cobrosView .cobro-card, #cobrosList .cobro-card, .cobro-card')).filter((c) => c.offsetParent && /PRUEBA Robot/.test(c.textContent) && c.textContent.indexOf('#' + n) >= 0);
      return cs.length ? { cg: cs[0].classList.contains('cg-card'), txt: cs[0].innerText.replace(/\s+/g, ' ').slice(0, 200), casa: cs[0].getAttribute('data-casa') || '' } : null;
    }, n, 30000);
    if (!chk(medio + ': #' + n + ' aparece en COBRANZA', !!card)) { await foto('cobranza_sin_' + medio); continue; }
    console.log('       tarjeta: ' + (card.cg ? '(agrupada) ' : '') + card.txt.slice(0, 140));
    if (/Es un pedido tuyo/.test(card.txt)) { chk(medio + ': la tarjeta deja cobrar (dice «Es un pedido tuyo»)', false, card); continue; }
    if (card.cg) {
      /* Agrupada: tildar el renglón de este pedido y «Cobrar…». */
      const sel = '.cg-card[data-casa="' + card.casa.replace(/"/g, '\\"') + '"]';
      const on = await pg.evaluate(([sel, n]) => { const r = [].slice.call(document.querySelectorAll(sel + ' .cg-row')); return r.map((x) => ({ n: (x.textContent.match(/#(\d+)/) || [])[1], on: x.classList.contains('on') })); }, [sel, n]);
      for (const r of on) { if ((r.n === String(n)) !== r.on) await tocar(sel + ' .cg-row', '#' + r.n); }
      await tocar(sel + ' .cg-cobrar', 'Cobrar');
    } else {
      await pg.evaluate((n) => { const c = [].slice.call(document.querySelectorAll('.cobro-card')).find((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0); if (c) c.setAttribute('data-au', 'x'); }, n);
      await tocar(cobrarDe(n), 'Cobrar');
    }
    const abierto = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return o && !o.classList.contains('hidden') ? (document.getElementById('cobroRutaSub') || {}).textContent || 'abierto' : null; }, null, 10000);
    if (!chk(medio + ': «Cobrar» abre el cuadro (' + (abierto || '') + ')', !!abierto)) { await foto('no_abre_' + medio); continue; }
    const c = await cobrarEnCuadro(medio, tot);
    if (!c.ok) { await pg.evaluate(() => { try { cerrarCobroRuta(); } catch (e) {} }); continue; }
    await chequearCobrado('Home', n, medio, c.ef, c.tr, c.cta, c);
    const sigue = await esperar((n) => ![].slice.call(document.querySelectorAll('.cobro-card')).some((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0 && /PRUEBA Robot/.test(c.textContent)), n, 20000);
    chk(medio + ': ya no figura en COBRANZA', !!sigue);
    await foto('cobranza_despues_' + medio);
  }
}

/* ── FLUJO 1b: «Ya me pagó» por la pantalla, tocando «Listo →» apenas guarda (como Tadeo) ─────────────────────── */
/* (27/11/2026, B.6) El cuadro de cobro se abre AL TILDAR, antes de GUARDAR: se cobra ahí, queda el resumen abajo del tilde,
   y el cobro sale solo cuando vuelve el alta (`window.__npCobroPreEnviado` trae el número). */
async function flujoYaPago() {
  const medios = (process.env.MEDIOS || 'Efectivo,Transferencia,Mixto').split(',');
  for (const medio of medios) {
    console.log('\n── ' + medio + ' · Ya me pagó');
    const f = await cargarPedido(medio, true);
    if (f.err) { chk(medio + ': cargar el formulario', false, f); continue; }
    chk(medio + ': el toque en «Ya me pagó» la tilda', await pg.evaluate(() => !!(document.getElementById('npYaCobrado') || {}).checked));
    const ab = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return o && !o.classList.contains('hidden') ? ((document.getElementById('cobroRutaSub') || {}).textContent || 'abierto') : null; }, null, 8000);
    if (!chk(medio + ': tildar abre el cobro antes de guardar (' + (ab || '') + ')', !!ab)) continue;
    const c = await cobrarEnCuadro(medio, f.prod.total);
    if (!c.ok) { await pg.evaluate(() => { try { cerrarCobroRuta(); } catch (e) {} }); continue; }
    const res = await pg.evaluate(() => { const w = document.getElementById('npCobroRes'); return w && !w.hidden ? w.innerText.replace(/\s+/g, ' ') : ''; });
    chk(medio + ': el resumen del cobro queda abajo del tilde', /Cobrado|a cuenta/.test(res), res);
    const n0 = await pg.evaluate(() => { window.__npCobroPreEnviado = null; return window.__posts.length; });
    /* SIN_SENAL=1: dos fallas a la vez. GUARDAR sin red (el alta queda en la cola de + Pedido), «Listo →», COBRANZA, y la
       señal vuelve a los 8 s: el cobro anotado tiene que salir solo cuando entra el alta. */
    await contestarConocio();   /* antes de cortar la señal: la pregunta depende de `casa_es_nueva`, que va a la base */
    if (process.env.SIN_SENAL) { await pg.context().setOffline(true); SIN_RED = true; await pg.evaluate(() => window.dispatchEvent(new Event('offline'))); }   /* (30/11/2026) SIN_RED como en Ruta: el ERR_FAILED sin red no es de la app */
    const g = await tocar('button', 'GUARDAR', '#nuevoView', { espera: 150 });
    if (!g) { chk(medio + ': GUARDAR', false); continue; }
    await tocar('button', 'Listo', '#nuevoView', { callado: true, espera: 200 });
    if (process.env.SIN_SENAL) {
      await irCobranza({ callado: true, espera: 1000 });
      const cola = await pg.evaluate(() => { try { return (JSON.parse(localStorage.getItem('maleu_np_cola') || '[]') || []).length; } catch (e) { return -1; } });
      chk(medio + ' sin señal: el alta quedó en la cola de + Pedido (' + cola + ')', cola > 0, cola);
      await T(8000);
      await pg.context().setOffline(false); setTimeout(() => { SIN_RED = false; }, 3000); await pg.evaluate(() => window.dispatchEvent(new Event('online')));
    }
    const env = await esperar(() => window.__npCobroPreEnviado || null, null, 90000);
    if (!chk(medio + ': cuando vuelve el alta, el cobro sale solo', !!(env && env.n), await pg.evaluate((n0) => window.__posts.slice(n0).map((p) => p.u + ' → ' + (p.r || '…').slice(0, 80)), n0))) continue;
    await chequearCobrado('Home', String(env.n), medio, c.ef, c.tr, c.cta);
  }
}

/* ── FLUJO 2: la juntada. Alta por la pantalla («Juntada o evento»), comensales con la directa del robot (una
   «Nueva persona» crearía una ficha real en el CRM que robot_limpiar no borra), y lo demás con toques: «Cobrar a…»,
   «Marcar pagó», la línea de quién falta y deshacer un pago. */
const lineaDe = (sel) => pg.evaluate((sel) => { const c = document.querySelector(sel); if (!c) return null; const r = c.querySelector('.com-desp-r'); return r ? { t: r.textContent.trim(), cabe: r.scrollWidth <= r.clientWidth + 1 } : { t: '(sin línea)', cabe: true }; }, sel);
const esperarLinea = (sel, re, ms) => esperar(([sel, src]) => { const n = (sel.match(/"(\d+)"/) || [])[1]; const c = [].slice.call(document.querySelectorAll('.cobro-card')).find((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0 && /PRUEBA Robot/.test(c.textContent)); if (c) { document.querySelectorAll('[data-au="' + n + '"]').forEach((x) => { if (x !== c) x.removeAttribute('data-au'); }); c.setAttribute('data-au', n); } const r = c && c.querySelector('.com-desp-r'); return r && new RegExp(src).test(r.textContent) ? r.textContent.trim() : null; }, [sel, re.source], ms || 30000);
/* (23/11/2026) «Mandar la cuenta»: el toque abre el compartir (simulado: WebKit de prueba no lo tiene) con un PNG y el
   texto, y los montos cierran contra lo que muestra la juntada en pantalla (`cont`: la tarjeta o '#ordBody'). */
const leerCuenta = (txt) => { const L = txt.split('\n'), num = (s) => Number(String(s || '').replace(/\./g, ''));
  const bl = []; let b = null;
  L.forEach((l) => { const m = /^\*(Le pasan a [^*]+)\*(?: \(alias ([^)]+)\))?:$/.exec(l); if (m) { b = { t: m[1], al: m[2] || '', f: [] }; bl.push(b); return; }
    const f = /^• (~)?(.+) \$([\d.]+)~?$/.exec(l); if (f && b) b.f.push({ ya: !!f[1], n: f[2], m: num(f[3]) }); });
  const iT = L.findIndex((l) => /^\*Total: /.test(l));
  return { cada: num((/cada uno \$([\d.]+)/.exec(txt) || [])[1]), total: num((/^\*Total: \$([\d.]+)\*$/m.exec(txt) || [])[1]), n: Number((/^Son (\d+) ·/m.exec(txt) || [])[1]),
    lineas: L.slice(0, Math.max(0, iT)).map((l) => num((/: \$([\d.]+)$/.exec(l) || [])[1])).filter((x) => x > 0), bl }; };
const cuentaDom = (cont) => pg.evaluate((cont) => { const c = document.querySelector(cont + ' .com'); if (!c) return null;
  const per = [].filter.call(c.querySelectorAll('.com-fila'), (f) => /le toca/i.test((f.querySelector('.com-sub') || {}).textContent || ''));
  const est = per.map((f) => ((f.querySelector('.com-est') || {}).textContent || '').trim());
  return { cada: Number(((c.querySelector('.com-cuenta b') || {}).textContent || '').replace(/\D/g, '')), n: per.length,
    falta: est.filter((t) => /^Falta/.test(t)).map((t) => Number(t.replace(/\D/g, ''))).sort((a, b) => a - b), pago: est.filter((t) => /^Pagó/.test(t)).length }; }, cont);
/* (30/11/2026) Desde la v1393 (juntada simple) la ficha no tiene el bloque .com: la cuenta vive en la hoja aparte «La cuenta
   de la juntada» (#jcOv), que se abre con su botón. De ahí se leen «N personas · $X cada uno». */
async function cuentaHoja(cont) {
  const b = await tocar(cont + ' .com-cuenta-b', 'La cuenta de la juntada'); if (!b) return null;
  await esperar(() => !!document.querySelector('#jcOv .jc-r1'), null, 10000);
  const r = await pg.evaluate(() => { const t = ((document.querySelector('#jcOv .jc-r1') || {}).textContent || '').trim(), m = /^(\d+) personas? · \$([\d.]+) cada uno/.exec(t);
    return m ? { n: Number(m[1]), cada: Number(m[2].replace(/\./g, '')), hoja: t } : { hoja: t }; });
  await pg.evaluate(() => { try { jcCerrar(); } catch (e) {} }); await T(300);
  return r;
}
async function mandarCuenta(cont, nombre, totalEsperado) {
  const s0 = await pg.evaluate(() => window.__shares.length);
  /* La juntada se repinta cuando llegan sus datos (y la ficha, su cobro): se toca cuando el botón quedó quieto 1,5 s. */
  /* (24/11/2026) En COBRANZA la juntada va plegada y «Mandar la cuenta» queda AFUERA de la tarjeta, a la vista (.cobz-jnt). */
  /* (2/12/2026, robot 46876800740) La marca `data-aumandar` se pone en CADA vuelta: si Cobranza se repinta, la tarjeta
     nueva nace sin ella y el selector no encontraba nada (y sin botón el bucle se agotaba sin esperar). En la 2ª pasada
     dio «no encontré … Mandar la cuenta» con el botón en pantalla. */
  const marcar = (cont) => pg.evaluate((cont) => { const c = document.querySelector(cont), j = c && c.closest('.cobz-jnt'); if (!j) return false; document.querySelectorAll('[data-aumandar]').forEach((x) => { if (x !== j) x.removeAttribute('data-aumandar'); }); j.setAttribute('data-aumandar', '1'); return true; }, cont);
  const fuera = await marcar(cont);
  const sel = fuera ? '.cobz-jnt[data-aumandar="1"] > .com-mandar-ficha .com-mandar' : cont + ' .com-mandar';
  for (let k = 0; k < 20; k++) {
    if (fuera) await marcar(cont);
    const quieto = await pg.evaluate(async (sel) => { const a = document.querySelector(sel); await new Promise((r) => setTimeout(r, a ? 1500 : 500)); return !!a && document.querySelector(sel) === a; }, sel);
    if (quieto) break;
  }
  if (fuera) await marcar(cont);
  const b = await tocar(sel, 'Mandar la cuenta');
  if (!chk(nombre + ': «Mandar la cuenta» a la vista y sin nada encima', !!b)) { await foto('mandar_' + nombre.replace(/\W+/g, '_')); return null; }
  await esperar((s0) => window.__shares.length > s0, s0, 5000);
  const r = await pg.evaluate(async (s0) => { const x = window.__shares[s0]; if (!x) return null; const f = x.d.files && x.d.files[0];
    const url = f ? await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(f); }) : '';
    const dim = url ? await new Promise((ok) => { const im = new Image(); im.onload = () => ok({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => ok(null); im.src = url; }) : null;
    return { toque: x.toque, txt: String(x.d.text || ''), tipo: f && f.type, url, dim }; }, s0);
  if (!chk(nombre + ': el toque abre el compartir en el mismo toque, con un PNG y el texto', r && r.toque && r.tipo === 'image/png' && r.txt.length > 20, r && { toque: r.toque, tipo: r.tipo, txt: r.txt.slice(0, 80) })) return null;
  fs.writeFileSync(path.join(OUT, 'au_' + (COMPU ? '1440' : '393') + '_cuenta_' + nombre.replace(/\W+/g, '_') + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
  console.log('       texto:\n         ' + r.txt.replace(/\n/g, '\n         '));
  chk(nombre + ': la imagen es angosta (720 px = 360 a 2×, se lee a 393 sin zoom) · ' + (r.dim && r.dim.w + '×' + r.dim.h), r.dim && r.dim.w === 720 && r.dim.h > 300 && r.dim.h < 720 * 4, r.dim);
  const C = leerCuenta(r.txt), D0 = (await cuentaDom(cont)) || (await cuentaHoja(cont)), M = C.bl.find((x) => /Maleu/.test(x.t));
  chk(nombre + ': «Son ' + C.n + ' · cada uno $' + C.cada + '» = la pantalla (' + (D0 && D0.n) + ', $' + (D0 && D0.cada) + ')', D0 && C.n === D0.n && C.cada === D0.cada, { C, D0 });
  chk(nombre + ': total $' + C.total + (totalEsperado ? ' = $' + totalEsperado : '') + ' y los renglones suman el total', C.total > 0 && (!totalEsperado || C.total === totalEsperado) && C.lineas.reduce((a, x) => a + x, 0) === C.total, C);
  if (M && D0 && D0.falta) chk(nombre + ': «Le pasan a Maleu (alias ' + M.al + ')»: lo que falta = los «Falta» de la pantalla, y ' + M.f.filter((x) => x.ya).length + ' tachados = los «Pagó»',
    M.al === 'maleu26' && JSON.stringify(M.f.filter((x) => !x.ya).map((x) => x.m).sort((a, b) => a - b)) === JSON.stringify(D0.falta) && M.f.filter((x) => x.ya).length === D0.pago, { M, D0 });
  chk(nombre + ': sin número de pedido ni «Home» (es para el cliente)', !/#\d|\bHome\b|PRUEBA Robot.*pidió/.test(r.txt), r.txt);
  return C;
}
const botonesCobrar = (sel) => pg.evaluate((sel) => [].map.call(document.querySelectorAll(sel + ' .com-cobrar button'), (b) => b.textContent.trim()), sel);
async function flujoJuntada() {
  console.log('\n── Juntada');
  const p0 = await pg.evaluate(() => window.__posts.length);
  const f = await cargarPedido('Transferencia', false, { qty: 3, juntada: true });
  if (f.err) return chk('juntada: cargar el formulario', false, f);
  const al = await guardar(f.antes);
  if (!chk('juntada: GUARDAR da el alta', al && al.n, al)) return;
  const n = al.n, tot = f.prod.total;
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} });
  const P = await esperar((n) => { const p = (D.pedidos || []).find((x) => x.h === 'Home' && String(x.n) === String(n)); return p && p.grp ? { h: p.h, n: p.n, r: p.r || p.row || 0, grp: p.grp || '', $: p.$ } : null; }, n, 20000);
  if (!chk('juntada: #' + n + ' en Pedidos con su juntada («' + (P && P.grp) + '»)', P && P.grp, P)) return;
  for (const nm of ['PRUEBA Ana', 'PRUEBA Beto']) {
    const ri = await rpc('juntada_integrante_directo', { p: { action: 'juntadaIntegrante', grp: 'Pedido Home ' + n, nombre: nm } });
    chk('juntada: sumar a ' + nm, ri && ri.ok, ri);
  }
  const cobro = () => rpc('pedido_cobro_pantalla', { p: { h: 'Home', n: String(n), r: P.r } });
  const pagos = async (cuantos, ms) => { let c = null; const t0 = Date.now(); while (Date.now() - t0 < (ms || 60000)) { c = await cobro().catch(() => null); if (c && (c.pagos || []).length === cuantos) break; await T(2000); } return ((c && c.pagos) || []); };
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} });
  await irCobranza(); await tarjetaDe(n);
  const sel = await tarjetaDe(n);
  const re = () => tarjetaDe(n);
  /* COBRANZA se repinta sola y la marca de la tarjeta se pierde: se vuelve a ubicar y se reintenta el toque (hasta 3). */
  const tocarT = async (sub, txt) => { for (let k = 0; k < 3; k++) { await re(); await abrirJnt(sel); const b = await tocar(sel + sub, txt || '', '', { callado: k < 2 }); if (b) return b; await T(800); } return null; };
  if (!chk('juntada: #' + n + ' en COBRANZA', !!sel)) return foto('jnt_sin_tarjeta');
  let L0 = await esperarLinea(sel, /falta/);
  let L = await lineaDe(sel);
  chk('juntada: con 3 debiendo, la línea lo dice en una línea («' + (L && L.t) + '»)', !!L0 && /faltan 3/.test(L.t) && L.cabe, L);
  await foto('jnt_1_tres');
  /* ¿Cuántas veces se REEMPLAZA la tarjeta estando quieto? En el iPhone, un toque cuyo elemento se reemplaza entre que el
     dedo baja y sube no hace clic. */
  const rep = await pg.evaluate(async (n) => { const box = document.getElementById('cobrosView') || document.body; let k = 0, f = 0;
    const mo = new MutationObserver((ms) => { ms.forEach((m) => { [].forEach.call(m.removedNodes, (x) => { if (x.nodeType === 1 && (x.matches && x.matches('.cobro-card') || x.querySelector && x.querySelector('.cobro-card')) && x.textContent.indexOf('#' + n) >= 0) k++; else if (x.nodeType === 1 && x.querySelector && x.querySelector('.com-pagar')) f++; }); }); });
    mo.observe(box, { childList: true, subtree: true }); await new Promise((r) => setTimeout(r, 20000)); mo.disconnect(); return { tarjeta: k, juntada: f }; }, n);
  console.log('       en 20 s quieto: la tarjeta se reemplazó ' + rep.tarjeta + ' veces, la juntada adentro ' + rep.juntada);
  chk('juntada: quieto 20 s, la tarjeta no se reemplaza sola más de 1 vez (' + rep.tarjeta + ' / ' + rep.juntada + ')', rep.tarjeta + rep.juntada <= 1, rep);
  /* (23/11) Guardó en + PEDIDO y se fue a COBRANZA: el salto automático de los 6 s a ARMADO no lo tiene que arrancar de acá. */
  const tabAhora = await pg.evaluate(() => (document.querySelector('#pg-ruta .tab.active') || {}).getAttribute ? document.querySelector('#pg-ruta .tab.active').getAttribute('data-tab') : '?');
  chk('juntada: guardé y me fui a COBRANZA: 20 s después sigo en COBRANZA (no me lleva a ARMADO)', tabAhora === 'cobros', tabAhora);
  /* «Mandar la cuenta» con los 3 debiendo, desde la tarjeta de COBRANZA (sin abrir la juntada). */
  await re(); const M1 = await mandarCuenta(sel, 'cuenta con 3 debiendo', tot);
  if (M1) {
    const M = M1.bl.find((x) => /Maleu/.test(x.t));
    chk('cuenta con 3 debiendo: 3 a Maleu, ninguno tachado, ningún otro bloque', M && M.f.length === 3 && !M.f.some((x) => x.ya) && M1.bl.length === 1, M1.bl);
    /* Sin compartir archivos (la compu vieja, otro navegador): copia el texto y avisa «Copiado». */
    const c0 = await pg.evaluate(() => { window.__sinShare = true; return window.__copiado.length; });
    await re(); await tocar(sel + ' .com-mandar', 'Mandar la cuenta', '', { callado: true }) || await tocar('.cobz-jnt[data-aumandar="1"] > .com-mandar-ficha .com-mandar', 'Mandar la cuenta');
    const cop = await esperar((c0) => window.__copiado.length > c0 ? window.__copiado[window.__copiado.length - 1] : null, c0, 4000);
    const toastT = await pg.evaluate(() => [].map.call(document.querySelectorAll('.toast,#toast,[id$="toast"],[id$="Toast"]'), (t) => t.textContent.trim()).join(' | '));
    chk('cuenta: sin compartir archivos copia el mismo texto y avisa «Copiado» (' + toastT.slice(0, 60) + ')', !!cop && leerCuenta(cop).total === tot && /Copiado/.test(toastT), { cop: cop && cop.slice(0, 80), toastT });
    await pg.evaluate(() => { window.__sinShare = false; });
  }
  await re(); const b3 = await tocar(sel + ' .com-cobrar button', 'Cobrar a');
  if (!chk('juntada: con 3 debiendo, «Cobrar a… (3)»', b3 && /\(3\)/.test(b3.txt), b3)) {
    console.log('       GEOMETRÍA ' + JSON.stringify(await pg.evaluate((sel) => { const c = document.querySelector(sel); if (!c) return 'sin tarjeta'; const b = c.querySelector('.com-cobrar button');
      const anc = []; let e = b; while (e && e !== document.body) { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); anc.push((e.id || e.className || e.tagName).toString().slice(0, 30) + ' ' + cs.display + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + (e.hidden ? ' HIDDEN' : '')); e = e.parentElement; }
      return { n: document.querySelectorAll(sel).length, tab: typeof rutCurrentTab !== 'undefined' ? rutCurrentTab : '?', pg: (document.querySelector('.pg.on') || {}).id, anc: anc.slice(0, 12) }; }, sel)));
    await foto('jnt_geometria');
  }
  await T(600);
  chk('juntada: «Cobrar a…» abre la juntada', await pg.evaluate((sel) => { const d = document.querySelector(sel + ' details.com-desp'); return !!(d && d.open); }, sel));
  await pg.evaluate(() => { window.__confirmResp = true; });
  await re(); const aj = await abrirJnt(sel);
  await esperar((sel) => !!document.querySelector(sel + ' .com-pagar[data-n="PRUEBA Ana"]') || (document.querySelector(sel + ' details.com-desp:not([open])') && (document.querySelector(sel + ' details.com-desp').open = true, false)), sel, 20000);
  /* (24/11/2026, 831) Ana paga $11 de más («mis amigos me pagan un poco de más»): su parte + $11 de propina. */
  const parteAna = await pg.evaluate((sel) => Number((document.querySelector(sel + ' .com-pagar[data-n="PRUEBA Ana"]') || {}).getAttribute && document.querySelector(sel + ' .com-pagar[data-n="PRUEBA Ana"]').getAttribute('data-m')) || 0, sel);
  await pg.evaluate((v) => { window.__promptResp = v; }, parteAna > 0 ? parteAna + 11 : null);
  const tAna = Date.now();
  const ana = await tocarT(' .com-pagar[data-n="PRUEBA Ana"]');
  await pg.evaluate(() => { window.__promptResp = null; });
  chk('juntada: «Marcar pagó» de Ana a la vista', !!ana, aj);
  /* (24/11/2026, «instante») La línea de la juntada cambia en la MISMA pantalla, sin navegar, en menos de 2 s. */
  if (ana) { const Li = await esperarLinea(sel, /falta(?!n 3)/, 15000); const msA = Date.now() - tAna; TIEMPOS.push('Marcar pagó ' + (Li ? msA + ' ms' : 'más de 15 s'));
    chk('instante: juntada › «Marcar pagó» → la línea deja de nombrar a Ana en ' + (Li ? msA + ' ms' : 'más de 15 s') + ' (tope ' + INSTANTE_MS + ' ms)', !!Li && msA <= INSTANTE_MS, { ms: msA, L: Li }); }
  const pg1 = await pagos(1);
  const conf1 = await pg.evaluate(() => window.__confirms.filter((x) => /^PROMPT/.test(x)).slice(-1)[0] || '');
  const confP = await pg.evaluate(() => window.__confirms.slice(-1)[0] || '');
  chk('juntada: «Marcar pagó» pregunta cuánto pagó y nombra Galicia («' + conf1.replace(/\s+/g, ' ').slice(0, 80) + '»)', /Galicia/i.test(conf1) && /Cuánto/.test(conf1), conf1);
  chk('juntada: $11 de más → «de su parte y $11 de propina» («' + confP.replace(/\s+/g, ' ').slice(0, 90) + '»)', /\$\s?11 de propina/.test(confP), confP);
  chk('juntada: el pago de Ana está en la base, con $11 de propina aparte (' + pg1.map((x) => x.nota + ' ' + x.monto + (x.propina ? '+' + x.propina : '')).join(', ') + ')',
    pg1.length === 1 && /PRUEBA Ana/.test(pg1[0].nota || '') && Math.abs(Number(pg1[0].monto) - Number(pg1[0].propina || 0) - tot / 3) < 1 && Number(pg1[0].propina) === 11, pg1);
  await irCobranza(); await tarjetaDe(n);
  L = await esperarLinea(sel, /falta(?!n 3)/);
  chk('juntada: con 2 debiendo, la línea no nombra a Ana («' + L + '»)', !!L && !/Ana/.test(L), L);
  await re(); const bts = await botonesCobrar(sel);
  chk('juntada: con 2 debiendo, un «Cobrar a» por persona (' + bts.join(' | ') + ')', bts.length === 2 && bts.every((t) => /^Cobrar a .*\$/.test(t)), bts);
  /* Los botones llevan el nombre entero en data-n (el texto usa el corto: «PRUEBA B.»). */
  const cobrarA = async (nm) => { const b = await tocarT(' .com-cobrar button[data-n="' + nm + '"]'); return b; };
  const bB = await cobrarA('PRUEBA Beto');
  chk('juntada: botón «Cobrar a» de Beto (' + (bB && bB.txt) + ')', !!bB);
  const pg2 = await pagos(2);
  chk('juntada: «Cobrar a Beto» deja su pago a su nombre (' + pg2.map((x) => x.nota).join(', ') + ')', pg2.length === 2 && pg2.some((x) => /PRUEBA Beto/.test(x.nota || '')), pg2);
  const post = await pg.evaluate(() => window.__posts.filter((x) => /cobrarParcial|cobro_parcial/i.test(x.u + x.b)).slice(-1).map((x) => x.b)[0] || '');
  chk('juntada: fue un pago a cuenta a nombre de Beto, a Galicia, sin marcarCobrado', /"pagador":"PRUEBA Beto"/.test(post) && /"cuenta":"galicia"/.test(post) && !(await pg.evaluate((p0) => window.__posts.slice(p0).some((x) => /marcarCobrado|pedido_cobrar_directo/.test(x.u + x.b)), p0)), post.slice(0, 300));
  await irCobranza(); await tarjetaDe(n);
  L = await esperarLinea(sel, /falta /);
  chk('juntada: queda uno y la línea lo nombra («' + L + '»)', !!L && /Robot/.test(L), L);
  /* Se rearma con el estado de ahora: Ana y Beto pagaron → tachados. */
  await re(); const M2 = await mandarCuenta(sel, 'cuenta con 2 pagados', tot);
  if (M2) { const M = M2.bl.find((x) => /Maleu/.test(x.t)); chk('cuenta con 2 pagados: 2 tachados y 1 que falta', M && M.f.filter((x) => x.ya).length === 2 && M.f.filter((x) => !x.ya).length === 1, M); }
  await re(); const aj2 = await abrirJnt(sel);
  const dsh = await tocarT(' [onclick*="comPagoInfo"][data-n="PRUEBA Ana"]');
  if (!chk('juntada: el pago de Ana tiene para deshacer (el «Pagó» de su renglón)', !!dsh, aj2)) await foto('jnt_sin_deshacer');
  const pg3 = await pagos(1);
  chk('juntada: deshecho, queda solo el de Beto (' + pg3.map((x) => x.nota).join(', ') + ')', pg3.length === 1 && /Beto/.test(pg3[0].nota || ''), pg3);
  /* JNT_OTRO=1: como si se hubiera deshecho en OTRO celular (este no se entera): se borra lo que anotó el deshacer. */
  if (process.env.JNT_OTRO) await pg.evaluate(() => { try { localStorage.removeItem('maleu_jnt_desh'); } catch (e) {} });
  await irCobranza(); await tarjetaDe(n);
  L = await esperarLinea(sel, /faltan /);
  chk('juntada: Ana vuelve a faltar: la línea nombra a 2 («' + L + '»)', !!L && /A\.|Ana/.test(L) && /R\.|Robot/.test(L), L);
  for (const nm of ['PRUEBA Ana', 'PRUEBA Robot']) {
    const b = await cobrarA(nm);
    if (!chk('juntada: «Cobrar a» de ' + nm, !!b, await botonesCobrar(sel))) continue;
    await T(2500); await irCobranza(); await tarjetaDe(n);
  }
  const vp = await verPedido('Home', n, (v) => v.estado_pago === 'Cobrado', 60000);
  const pfin = await cobro().catch(() => null);
  const resp = await pg.evaluate(() => window.__posts.filter((x) => /cobrarParcial|cobro_parcial/i.test(x.u + x.b)).map((x) => ((/"pagador":"([^"]*)"/.exec(x.b) || [])[1] || '') + ' op=' + ((/"clientOpId":"([^"]*)"/.exec(x.b) || [])[1] || '') + ' → ' + String(x.r || '').slice(0, 160)));
  resp.forEach((x) => console.log("       resp " + x));
  chk('juntada: pagaron los 3 → el pedido queda Cobrado', vp && vp.estado_pago === 'Cobrado', { ep: vp && vp.estado_pago, pagos: pfin && (pfin.pagos || []).map((x) => x.nota + ' ' + x.monto), resp });
  const fuera = await esperar((n) => ![].slice.call(document.querySelectorAll('.cobro-card')).some((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0), n, 30000);
  chk('juntada: ya no figura en COBRANZA', !!fuera);
  /* Cobrada, con un gasto de afuera de Beto (verduras): desde la FICHA, Maleu todo tachado y «Le pasan a Beto». El gasto
     es del robot (created_by): robot_limpiar lo borra. */
  const VERD = 3000, rg = await rpc('juntada_gasto_directo', { p: { grp: 'Pedido Home ' + n, quien: 'PRUEBA Beto', que: 'Verduras', monto: VERD } });
  if (chk('cuenta: gasto de afuera de Beto (Verduras $' + VERD + ')', rg && rg.ok !== false && rg.http === 200, rg)) {
    await pg.evaluate((n) => { go('pedidos'); const p = (D.pedidos || []).find((x) => x.h === 'Home' && String(x.n) === String(n)); if (p) { openOrdDetail(p.h, String(p.n), Number(p.r) || 0); _comDatos(p, true).then(() => _comPintar(p.h, String(p.n))); } }, n);
    await esperar(() => !!document.querySelector('#ordBody .com-mandar-ficha .com-mandar') || /Verduras/.test((document.querySelector('#ordBody .com') || {}).textContent || ''), null, 20000);
    const M3 = await mandarCuenta('#ordBody', 'cuenta cobrada con verduras', tot + VERD);
    if (M3) {
      const M = M3.bl.find((x) => /Maleu/.test(x.t)), Bt = M3.bl.find((x) => /Le pasan a PRUEBA B/.test(x.t));
      chk('cuenta cobrada: Maleu todo tachado; «Le pasan a Beto» con lo de los otros dos ($' + (Bt ? Bt.f.map((x) => x.m).join(' + $') : '?') + ')',
        M && M.f.length && M.f.every((x) => x.ya) && Bt && Bt.f.length === 2 && !Bt.f.some((x) => x.ya) && Math.abs(Bt.f.reduce((a, x) => a + x.m, 0) - Math.round(VERD * 2 / 3)) <= 2, M3.bl);
      await foto('cuenta_ficha');
    }
    await pg.evaluate(() => { try { closeOrdDetail(); } catch (e) {} });
  }
  await foto('jnt_fin');
}
async function abrirJnt(sel) {
  const st = await pg.evaluate((sel) => { const c = document.querySelector(sel); const d = c && c.querySelector('details.com-desp'); return { hay: !!c, d: !!d, open: !!(d && d.open) }; }, sel);
  if (st.d && !st.open) await tocar(sel + ' details.com-desp > summary', '');
  return pg.evaluate((sel) => { const c = document.querySelector(sel); const d = c && c.querySelector('details.com-desp'); return { hay: !!c, open: !!(d && d.open), pagar: c ? [].map.call(c.querySelectorAll('.com-pagar'), (b) => b.getAttribute('data-n')) : [], txt: d ? d.innerText.replace(/\s+/g, ' ').slice(0, 300) : '' }; }, sel);
}
/* ── FLUJO 3: Ruta y Armado (EXPLORAR=1 vuelca lo que se ve para armar los toques) ─────────────────────────────── */
async function pedidoPendiente(medio) {
  const f = await cargarPedido(medio || 'Transferencia', false);
  if (f.err) return f;
  await pg.evaluate(() => { const ee = document.getElementById('npEstadoEntrega'); ee.value = 'Pendiente'; ee.dispatchEvent(new Event('change', { bubbles: true })); });
  const al = await guardar(f.antes);
  return al && al.n ? { n: al.n, total: f.prod.total } : (al || { err: 'sin alta' });
}
async function volcar(et) {
  const v = await pg.evaluate(() => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const prueba = [].slice.call(document.querySelectorAll('#pg-ruta *')).filter((e) => vis(e) && e.children.length < 40 && /PRUEBA Robot/.test(e.textContent || '') && e.textContent.length < 600).slice(-6).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ' «' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) + '»');
    const btns = [].slice.call(document.querySelectorAll('#pg-ruta [onclick]')).filter(vis).slice(0, 40).map((e) => (e.getAttribute('onclick') || '').slice(0, 60) + ' «' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) + '»');
    return { tab: typeof rutCurrentTab !== 'undefined' ? rutCurrentTab : '?', prueba, btns };
  });
  console.log('   [' + et + '] tab=' + v.tab + '\n     PRUEBA: ' + v.prueba.join('\n             ') + '\n     botones: ' + v.btns.join(' | ').slice(0, 2500));
}
async function armarPrueba(n) {
  /* La tarjeta del pedido PRUEBA en Armado (el día puede venir plegado). Solo se toca la que dice «PRUEBA Robot». */
  const marcar = () => pg.evaluate(() => { const c = [].slice.call(document.querySelectorAll('#armadoView .armado-card')).find((c) => c.offsetParent && /PRUEBA Robot/.test((c.querySelector('.armado-name') || {}).textContent || '')); if (!c) return null; document.querySelectorAll('[data-au="arm"]').forEach((x) => x.removeAttribute('data-au')); c.setAttribute('data-au', 'arm'); return { done: c.classList.contains('done'), txt: c.innerText.replace(/\s+/g, ' ').slice(0, 120) }; });
  /* (27/11/2026, alertas #978-#980) La tarjeta vive adentro de DOS plegados: el día («HOY») y, cuando el día tiene más de
     un canal (el viernes: Venta Directa y la bolsa de Red), el canal («Venta Directa»). Los dos arrancan plegados. Hasta hoy
     el robot desplegaba solo «HOY», y en cada vuelta de la espera (abría y cerraba): la tarjeta nunca quedaba a la vista.
     Ahora sube desde la tarjeta PRUEBA (está en el DOM aunque esté plegada) y despliega cada plegado UNA vez, como Tadeo. */
  const plegados = () => pg.evaluate(() => { const c = [].slice.call(document.querySelectorAll('#armadoView .armado-card')).find((c) => /PRUEBA Robot/.test((c.querySelector('.armado-name') || {}).textContent || ''));
    const k = []; for (let x = c && c.parentElement; x && x.id !== 'armadoView'; x = x.parentElement) if (x.classList.contains('collapsed') && x.getAttribute('data-collapse-key')) k.unshift(x.getAttribute('data-collapse-key'));
    return c ? k : null; });
  const t0 = Date.now(); let c = null; const abiertos = [];
  while (Date.now() - t0 < 90000) { c = await marcar(); if (c) break;
    const ks = await plegados();
    for (const k of ks || []) { if (abiertos.indexOf(k) >= 0) continue; abiertos.push(k); await tocar('[onclick*="toggleCollapse(\'' + k + '\')"]', '', '#armadoView', { callado: true, espera: 400 }); }
    c = await marcar(); if (c) break; await T(1000); }
  if (c) { c.seg = Math.round((Date.now() - t0) / 1000); console.log('       en ARMADO a los ' + c.seg + ' s (desplegué: ' + (abiertos.join(', ') || 'nada') + ')'); }
  else {
    /* (25/11/2026) Qué hay en ARMADO y cómo está el pedido en los datos de Ruta, para saber por qué no aparece. */
    const dx = await pg.evaluate((n) => { const v = document.getElementById('armadoView'); let p = null;
      try { p = (typeof pedidos !== 'undefined' && Array.isArray(pedidos) ? pedidos : []).filter((x) => String(x.n || x.id) === String(n)).map((x) => ({ es: x.es || x.estado, fe: x.fe || x.fechaEntrega, arm: x.armado, dep: x.dep || x.deposito, h: x.h })); } catch (e) { p = 'sin pedidos: ' + e.message; }
      const dp = (typeof D !== 'undefined' && D && Array.isArray(D.pedidos) ? D.pedidos : []).filter((x) => String(x.n) === String(n)).map((x) => ({ h: x.h, es: x.es, ep: x.ep, fe: x.fe, dep: x.dep, arm: x.arm }));
      /* (27/11/2026) El en vivo (objeto compartido: se lee de verdad) y la cadena de plegados hasta la tarjeta PRUEBA. Las
         variables simples de la sub-app que se ven en window son copias del arranque: no se usan para diagnosticar. */
      let vivo = null; try { vivo = { nota: window.__rutaVivo || null, estado: window.__enVivo && window.__enVivo.estado, pend: !!_rutVivo.pend, ultSync: _rutVivo.ultSync ? Math.round((Date.now() - _rutVivo.ultSync) / 1000) + ' s' : 'nunca' }; } catch (e) { vivo = e.message; }
      const tj = [].slice.call(document.querySelectorAll('#armadoView .armado-card')).find((c) => /PRUEBA Robot/.test(c.textContent || '')); const pleg = [];
      for (let x = tj && tj.parentElement; x && x.id !== 'armadoView'; x = x.parentElement) if (x.classList.contains('collapsed')) pleg.unshift(x.getAttribute('data-collapse-key') || x.className);
      return { armado: v ? (v.innerText || '').replace(/\s+/g, ' ').slice(0, 400) : 'sin #armadoView', pedido: p, panel: dp, tarjeta: tj ? { plegadaEn: pleg } : 'no está en el DOM', vivo, modoCob: document.documentElement.classList.contains('modo-cob'), tab: typeof rutCurrentTab !== 'undefined' ? rutCurrentTab : '?' }; }, n).catch((e) => e.message);
    console.log('       ARMADO sin la tarjeta: ' + JSON.stringify(dx).slice(0, 900));
  }
  return c;
}
async function entregarEnRuta(et) {
  /* La parada del pedido PRUEBA en RUTA: «Entregado» y la confirmación (o la pregunta del freezer). */
  await tocar('.tab[data-tab="ruta"]', '', '', { espera: 2500 });
  const parada = await esperar(() => { const t = (document.getElementById('rutaView') || {}).innerText || ''; return /PRUEBA Robot/.test(t) ? t.replace(/\s+/g, ' ').slice(0, 160) : null; }, null, 15000);
  if (!chk(et + ': la parada de PRUEBA Robot está en RUTA', !!parada)) { await volcar(et + ' ruta'); return false; }
  const e1 = await tocar('.rtc-cta.entregar', 'Entregado', '', { prueba: true });
  if (!chk(et + ': botón «Entregado»', !!e1)) return false;
  const ov = await esperar(() => {
    const f = document.getElementById('rutFrzOv');
    if (f && f.getClientRects().length) return 'FREEZER ' + f.innerText.replace(/\s+/g, ' ').slice(0, 160) + ' · deps=' + [].map.call(f.querySelectorAll('[data-dep]'), (b) => b.getAttribute('data-dep')).join(',');
    const o = document.getElementById('confirmOverlay'); return o && !o.classList.contains('hidden') && o.getClientRects().length ? o.innerText.replace(/\s+/g, ' ').slice(0, 200) : null; }, null, 8000);
  console.log('       cartel: ' + ov);
  if (!ov) { await foto('sin_cartel'); console.log('       ' + JSON.stringify(await pg.evaluate(() => ({ ovs: [].slice.call(document.querySelectorAll('[class*="overlay"],[class*="modal-ov"],[role="dialog"]')).filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && e.getClientRects().length).map((e) => (e.id || e.className) + ' «' + e.innerText.replace(/\s+/g, ' ').slice(0, 120) + '»').slice(0, 6), toast: [].map.call(document.querySelectorAll('.toast.show,#rutToast.show,#toast.show'), (t) => t.textContent.trim()), conf: window.__confirms.slice(-3) })))); }
  if (!chk(et + ': pregunta antes de entregar', !!ov)) return false;
  if (/^FREEZER/.test(ov)) {
    /* SOLO el depósito prueba: con otro, la entrega del pedido PRUEBA movería stock real. */
    if (!/deps=(.*,)?prueba(,|$)/.test(ov)) { chk(et + ': la pregunta del freezer ofrece el depósito prueba (si no, no se toca)', false, ov); await pg.evaluate(() => { const f = document.getElementById('rutFrzOv'); if (f) f.remove(); }); return false; }
    await tocar('#rutFrzOv [data-dep="prueba"]', '');
  } else await tocar('#confirmOverlay .btn-si', '');
  await T(800);
  const ov2 = await pg.evaluate(() => { const o = document.getElementById('confirmOverlay'); return o && !o.classList.contains('hidden') && o.getClientRects().length ? o.innerText.replace(/\s+/g, ' ').slice(0, 200) : ''; });
  if (ov2) { console.log('       2º cartel: ' + ov2); await tocar('#confirmOverlay .btn-si', ''); await T(800); }
  return true;
}
async function esEntregadoEnBase(n, ms) {
  return esperar((n) => { try { _recargarPedidos(); } catch (e) {} const p = (D.pedidos || []).find((x) => x.h === 'Home' && String(x.n) === String(n)); return p && p.es === 'Entregado' ? p.es : null; }, n, ms || 30000);
}
async function flujoRuta() {
  console.log('\n── Ruta y Armado');
  const a = await pedidoPendiente('Transferencia');
  if (!chk('ruta: alta Pendiente para hoy', a && a.n, a)) return;
  const n = a.n;
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} });
  await tocar('.tab[data-tab="armado"]', '', '', { espera: 3000 });
  let c = await armarPrueba(n);
  if (!chk('armado: la tarjeta de PRUEBA Robot (#' + n + ') está en ARMADO', !!c, c)) { await volcar('armado'); return; }
  const n0 = await pg.evaluate(() => window.__posts.length);
  await tocar('.armado-card[data-au="arm"] .armado-check', '');
  const pre = await esperar(() => { const o = document.getElementById('confirmOverlay'); return o && !o.classList.contains('hidden') ? o.innerText.replace(/\s+/g, ' ').slice(0, 140) : null; }, null, 5000);
  chk('armado: pregunta «Pedido armado?» (' + pre + ')', /armado/i.test(pre || ''), pre);
  await tocar('#confirmOverlay .btn-si', 'armado');
  c = await esperar(() => { const c = [].slice.call(document.querySelectorAll('#armadoView .armado-card')).find((c) => /PRUEBA Robot/.test(c.textContent)); return c && c.classList.contains('done') ? 1 : null; }, null, 8000);
  chk('armado: la tarjeta queda tildada', !!c);
  const pa = await esperar((n0) => { const p = window.__posts.slice(n0).find((x) => /armad/i.test(x.u + x.b) && x.r); return p ? p.u + ' → ' + p.r.slice(0, 120) : null; }, n0, 20000);
  chk('armado: la base lo aceptó (' + (pa || 'sin respuesta') + ')', !!pa && /→ 200 /.test(pa) && !/"ok": ?false/.test(pa), pa);
  await foto('armado');
  if (!(await entregarEnRuta('ruta'))) return;
  chk('ruta: #' + n + ' quedó Entregado en la base', !!(await esEntregadoEnBase(n, 30000)));
  await foto('ruta_entregado');
  await irCobranza();
  chk('ruta: entregado sin cobrar → aparece en COBRANZA', !!(await tarjetaDe(n)));

  /* SIN SEÑAL: entregar con el celular sin red. La marca queda en la cola (localStorage), sobrevive a recargar la
     página y sale sola cuando vuelve la señal. */
  console.log('\n── Ruta sin señal');
  const b = await pedidoPendiente('Efectivo');
  if (!chk('sin señal: alta Pendiente', b && b.n, b)) return;
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} });
  await tocar('.tab[data-tab="armado"]', '', '', { espera: 3000 });
  c = await armarPrueba(b.n);
  if (!chk('sin señal: tarjeta en ARMADO', !!c)) return;
  await tocar('.armado-card[data-au="arm"] .armado-check', ''); await tocar('#confirmOverlay .btn-si', 'armado'); await T(4000);
  await pg.context().setOffline(true); SIN_RED = true;
  await pg.evaluate(() => { try { window.dispatchEvent(new Event('offline')); } catch (e) {} });
  const ok1 = await entregarEnRuta('sin señal');
  const cola = await pg.evaluate((n) => ({ enCola: (()=>{ try { const q = (JSON.parse(localStorage.getItem('maleu_ruta') || '{}').syncQueue || []); return q.some((x) => x.action === 'marcarEntregado' && String(x.id) === String(n)); } catch (e) { return false; } })() }), b.n);
  chk('sin señal: la entrega quedó en la cola del celular', ok1 && cola.enCola, cola);
  await foto('sin_senal');
  /* Y el cobro, todavía sin señal (el repartidor en la calle): COBRANZA lo tiene en el celular, «Cobrar» → Efectivo →
     Confirmar → a la cola. */
  const enColaDe = (accion) => pg.evaluate(([n, accion]) => { try { const q = (JSON.parse(localStorage.getItem('maleu_ruta') || '{}').syncQueue || []); return q.some((x) => x.action === accion && String(x.id) === String(n)); } catch (e) { return false; } }, [b.n, accion]);
  await irCobranza();
  const selB = await tarjetaDe(b.n);
  if (chk('sin señal: el entregado aparece en COBRANZA sin red', !!selB)) {
    await tocarCobrar(b.n);
    const ab = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return o && !o.classList.contains('hidden') ? 1 : null; }, null, 8000);
    if (!ab) console.log('       sin cuadro: ' + JSON.stringify(await pg.evaluate((SEL) => ({ toast: [].map.call(document.querySelectorAll('.toast.show, #toast.show, .rut-toast.show'), (t) => t.textContent.trim().slice(0, 120)), confirms: (window.__confirms || []).slice(-3),
      overlays: [].filter.call(document.querySelectorAll('[id$="Overlay"], .modal, [role=dialog]'), (o) => o.getClientRects().length && getComputedStyle(o).visibility !== 'hidden').map((o) => o.id || o.className).slice(0, 6),
      boton: (function () { const b = document.querySelector(SEL + ' .cobro-btn-cobrado'); if (!b) { const cd = document.querySelector(SEL); return 'sin botón en ' + SEL + ': ' + (cd ? cd.innerText.replace(/\s+/g, ' ').slice(0, 300) + ' · botones: ' + [].map.call(cd.querySelectorAll('button'), (x) => x.className + '=' + x.textContent.trim().slice(0, 25)).join(' | ') : 'sin tarjeta'); } const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { txt: b.textContent.trim(), onclick: (b.getAttribute('onclick') || '').slice(0, 90), y: Math.round(r.top), arriba: e ? (e.id || String(e.className).slice(0, 50)) + ' «' + String(e.textContent || '').trim().slice(0, 30) + '»' : null }; })(), posts: (window.__posts || []).slice(-3).map((p) => p.u + ' ' + (p.r || '').slice(0, 80)) }), selB)).slice(0, 900));
    if (chk('sin señal: «Cobrar» abre el cuadro', !!ab)) {
      const cb = await cobrarEnCuadro('Efectivo', b.total);
      chk('sin señal: el cobro quedó en la cola del celular', cb.ok && await enColaDe('marcarCobrado'), await pg.evaluate(() => (JSON.parse(localStorage.getItem('maleu_ruta') || '{}').syncQueue || []).map((x) => x.action + ' ' + x.id)));
    }
  }
  await pg.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await T(4000);
  const cola2 = await pg.evaluate((n) => (()=>{ try { const q = (JSON.parse(localStorage.getItem('maleu_ruta') || '{}').syncQueue || []); return q.some((x) => x.action === 'marcarEntregado' && String(x.id) === String(n)); } catch (e) { return false; } })(), b.n).catch(() => null);
  /* Chromium sin service worker (el servidor local lo apaga) recarga sin red a su página de error: ahí no se puede leer la
     cola. Que sobrevivió lo prueban los dos chequeos de abajo (sale sola después de recargar y la base la tiene). */
  const errPage = await pg.evaluate(() => /^chrome-error:/.test(location.href)).catch(() => true);
  if (errPage && (COMPU || MOTOR === 'chromium')) console.log('       (Chromium sin service worker: la recarga sin red no carga la app; la cola se comprueba al volver la señal)');
  else chk('sin señal: después de recargar la página la entrega sigue en la cola', cola2 === true, cola2);
  await pg.context().setOffline(false); setTimeout(() => { SIN_RED = false; }, 3000);   /* lo que termina de fallar al volver */
  await pg.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 }).catch(() => {});
  await pg.evaluate(() => { try { go('ruta'); } catch (e) {} });
  const vacia = await esperar((n) => { try { if (typeof processSyncQueue === 'function') processSyncQueue(); } catch (e) {} return (()=>{ try { const q = (JSON.parse(localStorage.getItem('maleu_ruta') || '{}').syncQueue || []); return q.some((x) => x.action === 'marcarEntregado' && String(x.id) === String(n)); } catch (e) { return false; } })() ? null : 1; }, b.n, 60000);
  chk('sin señal: al volver la señal la cola se vacía sola', !!vacia);
  chk('sin señal: #' + b.n + ' quedó Entregado en la base', !!(await esEntregadoEnBase(b.n, 30000)));
  /* (25/11/2026) La cola sale en orden (la entrega y después el cobro): se espera a que salga el cobro, no se mira en el
     mismo instante en que salió la entrega. */
  let cobV = false; for (let i = 0; i < 40 && !cobV; i++) { cobV = !(await enColaDe('marcarCobrado')); if (!cobV) { await pg.evaluate(() => { try { if (typeof processSyncQueue === 'function') processSyncQueue(); } catch (e) {} }).catch(() => {}); await T(500); } }
  chk('sin señal: el cobro también salió de la cola', cobV);
  const vb = await verPedido('Home', b.n, (v) => v.estado_pago === 'Cobrado', 30000);
  chk('sin señal: #' + b.n + ' quedó Cobrado en la base, efectivo $' + (vb && vb.efectivo), vb && vb.estado_pago === 'Cobrado' && Math.abs(Number(vb.efectivo) - b.total) <= 100, vb);
}
/* ── FLUJO 4: Red. El representante PRUEBA carga su autopedido con SU usuario y PIN (como el nocturno); después, con
   toques: la bolsa en ARMADO, «Le falta marcar entregado» en Equipo, la excepción de comisión y que él marque entregado. */
async function autopedidoRep() {
  const cred = credRobot();
  if (!cred.pinRep) return { err: 'falta pinRep en robot.json' };
  const pidRed = Number(E.producto_red || E.producto_id);   /* (24/11/2026) SOLO PRUEBA: nada de la Torta Golosa (id 14) ni del 46 a ciegas */
  if (!(pidRed > 0)) return { err: 'falta el id de Red de PRUEBA (robot_entidades_pantalla.producto_red): no uso un producto real' };
  const prod = { id: pidRed, nombre: 'PRUEBA' };
  for (const dias of [2, 4, 6, 8, 10, 12]) {
    const F = new Date(Date.now() + dias * 86400000), d = F.toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'America/Argentina/Buenos_Aires' });
    const body = { action: 'redAutopedido', clientOrderId: 'robot-' + Date.now() + '-aud-red-' + dias, canal: 'Red', vendedor: 'PRUEBA Robot', nombre: 'PRUEBA Robot', telefono: String(E.telefono || '5490000000001'),
      barrioPrivado: 'PRUEBA', lote: '', dia: d.charAt(0).toUpperCase() + d.slice(1), fechaEntrega: F.toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }), horario: 'A coordinar', pago: 'Transferencia', envio: 0,
      items: [{ id: pidRed, nombre: 'PRUEBA', qty: 1, precio: 1000 }], total: 1000, trajo: 'Vendedor', telCliente: String(E.telefono || '5490000000001') };
    const r = await pg.evaluate(async ([u, pin, body]) => { const c = _sbCfgLogin(), H = (t) => ({ apikey: c.key, Authorization: 'Bearer ' + (t || c.key), 'Content-Type': 'application/json' });
      const lp = await (await fetch(c.url + '/rest/v1/rpc/login_pin', { method: 'POST', headers: H(), body: JSON.stringify({ p_usuario: u, p_pin: pin }) })).json();
      if (!lp || !lp.ok) return { paso: 'login', r: lp && { ok: lp.ok, err: lp.err } };
      const t = await _sbAuth(c.url, c.key, 'password', { email: lp.email, password: lp.clave });
      const x = await fetch(c.url + '/rest/v1/rpc/red_autopedido_directo', { method: 'POST', headers: H(t.access_token), body: JSON.stringify({ p: body }) });
      let j = null; try { j = await x.json(); } catch (e) {} return { http: x.status, r: j, dia: body.dia, fecha: body.fechaEntrega }; }, [cred.repUsuario || 'pruebarobot', String(cred.pinRep), body]);
    if (r && r.r && r.r.ok === false && /ya tiene el pedido|van desde el|reparte/.test(String(r.r.err || ''))) continue;
    return Object.assign({ prod }, r);
  }
  return { err: 'ningún día le sirvió al autopedido' };
}
async function libroPrueba(dep) { dep = dep || E.deposito || 'prueba'; const v = await rpc('robot_verificar', { p: {} }).catch(() => null); return v && v.libro && v.libro[dep] ? Number(v.libro[dep].q) : null; }
async function flujoRed() {
  console.log('\n── Red');
  const ap = await autopedidoRep();
  console.log('       autopedido: ' + JSON.stringify(ap).slice(0, 300));
  if (!chk('red: el representante carga su autopedido', ap && ap.r && ap.r.ok, ap)) return;
  const n = String(ap.r.n || '').replace(/\D/g, '') || String(ap.r.ref || '').replace(/\D/g, '');
  if (n) await marcarPrueba('Red', n);
  /* ── ABASTECIMIENTO: sin stock, el pedido abrió una OC al proveedor PRUEBA. Pedirla y recibirla con toques. */
  console.log('\n── Abastecimiento: la OC del pedido de Red');
  await pg.evaluate(() => go('busqueda')); await T(7000);
  await tocar('#pg-abast .tab[data-tab="proveedores"]', '', '', { espera: 3000 });
  /* (26/11/2026, #956) Después del corte del jueves el autopedido cae para el viernes que viene y su OC está en «Próxima
     semana»: buscarla solo en «Esta semana» daba un rojo que dependía de la hora a la que corría la prueba. */
  let ped = await tocar('[onclick^="abaPcPedido(\'PRUEBA\'"]', 'Marcar como pedido', '', { espera: 3000, callado: true });
  if (!ped) {
    await tocar('[onclick="switchSemSel(\'prox\')"]', 'Próxima semana', '#pg-abast', { espera: 3000, callado: true });
    ped = await tocar('[onclick^="abaPcPedido(\'PRUEBA\'"]', 'Marcar como pedido', '', { espera: 3000 });
    if (ped) console.log('       la OC estaba en «Próxima semana» (autopedido para el ' + ap.fecha + ')');
  }
  chk('abast: «Marcar como pedido» en la tarjeta del proveedor PRUEBA', !!ped);
  await tocar('#pg-abast .tab[data-tab="recibir"]', '', '', { espera: 4000 });
  if (process.env.EXPLORAR) await volcarAba('recibir después de pedir');
  /* La hoja de RECIBIR (19/11/2026): Había + Llega = Total → el freezer del producto (PRUEBA → prueba). */
  await tocar('.hj-prov', 'PRUEBA', '#pg-abast', { callado: true, espera: 1500 });
  const hj = await pg.evaluate(() => { const b = document.querySelector('#recibirList .hj'); if (!b) return null;
    return { cab: (b.querySelector('.hj-cab') || {}).innerText, pasos: (b.querySelector('.hj-pasos') || {}).innerText,
      filas: [].map.call(b.querySelectorAll('.hj-f'), (f) => ({ t: f.innerText.replace(/\s+/g, ' ').slice(0, 80), ins: [].map.call(f.querySelectorAll('input'), (i) => (i.id || i.className) + '=' + i.value + (i.disabled ? '[dis]' : '')) })),
      conf: (document.getElementById('hjConf') || {}).outerHTML ? document.getElementById('hjConf').textContent + (document.getElementById('hjConf').disabled ? ' [dis]' : '') : null, pie: (document.getElementById('hjPie') || {}).innerText }; });
  console.log('       hoja: ' + JSON.stringify(hj).slice(0, 1500));
  if (!chk('abast: la hoja de RECIBIR muestra a PRUEBA', hj && /PRUEBA/.test(hj.cab || ''), hj)) return;
  /* (6/12/2026) Desde la v1488 (1074, «Contá y recibí») Recibir ya no dibuja la hoja «Había · Llega · Total»: tiene un
     botón que abre la MISMA pantalla que Ruta › Recorrido (`cyrAbrir`, depósito Ustariz). La prueba vieja buscaba las
     filas `.hj-f` y daba «la fila de PRUEBA tiene para cargar» en rojo con el ERP andando bien (robot del 6/12).
     NUNCA SE CUENTA: la parte 1 es el conteo del depósito REAL. El robot la saltea y, si la pantalla no lo deja saltear
     (sin conteo previo), corta en rojo antes de tocar nada. Se recibe solo lo de PRUEBA: entra a Ustariz, como lo que
     recibe Lucas, y `_robot_libro_prueba` lo vuelve a 0 en la limpieza. */
  const DEP_REC = 'ustariz';
  const laU = await libroPrueba(DEP_REC);
  if (!chk('abast: toque en «Contá y recibí»', !!(await tocar('#recibirList .hj-conf', 'Contá y recibí', '', { espera: 1500 })))) return;
  const cy = await esperar(() => { const o = document.getElementById('cyrOv'); return o && !o.hidden && o.querySelector('.cyr-parte') && typeof _CYR !== 'undefined' && _CYR && _CYR.d ? 1 : null; }, null, 30000);
  if (!chk('abast: «Contá y recibí» abre con los datos de la base', !!cy, await pg.evaluate(() => (document.getElementById('cyrOv') || {}).innerText))) return;
  /* Parte 1: saltear, nunca contar. */
  if (await pg.evaluate(() => _CYR.p1 !== 'saltear')) await tocar('#cyrOv button', 'Saltear, ya está contado', '', { callado: true }) || await tocar('#cyrOv .cyr-link', 'Mejor lo salteo', '', { callado: true });
  if (!chk('abast: el conteo del depósito real queda salteado (el robot no cuenta)', await pg.evaluate(() => _CYR.p1 === 'saltear'), await pg.evaluate(() => ({ p1: _CYR.p1, ultimo: _CYR.d && _CYR.d.ultimo })))) { await pg.evaluate(() => cyrCerrar()); return; }
  /* Parte 2: solo PRUEBA, y lo de PRUEBA nada más. */
  const f2 = await pg.evaluate(() => _CYR.f2.map((g) => ({ prov: g.prov, a: g.a, q: g.q })));
  console.log('       entra: ' + JSON.stringify(f2));
  if (!chk('abast: lo que entra es de PRUEBA y nada más', f2.length > 0 && f2.every((g) => /^PRUEBA/i.test(g.prov)), f2)) { await pg.evaluate(() => cyrCerrar()); return; }
  for (let i = 0; i < f2.length; i++) await tocar('#cyrOv #cyr2_' + i + ' .cyr-cierra', 'Cierra', '', { espera: 400 });
  const qRec = f2.reduce((s, g) => s + Number(g.q || 0), 0);
  const listo = await pg.evaluate(() => ({ ok: !document.querySelector('#cyrOv .cyr-ok').disabled, pie: document.querySelector('#cyrOv .cyr-piet').innerText, conteos: _CYR.p1 === 'contar' }));
  if (!chk('abast: «Guardar» se prende, sin conteos (' + listo.pie + ')', listo.ok && !listo.conteos, listo)) { await pg.evaluate(() => cyrCerrar()); return; }
  const n0 = await pg.evaluate(() => window.__posts.length);
  chk('abast: toque en «Guardar»', !!(await tocar('#cyrOv .cyr-ok', 'Guardar', '', { espera: 1000 })));
  const rr = await esperar((n0) => { const p = window.__posts.slice(n0).find((x) => /contar_y_recibir_directo/.test(x.u) && x.r); return p ? p.u + ' → ' + p.r.slice(0, 200) + ' · conteos ' + (/"conteos":\[\]/.test(p.b) ? '0' : 'SÍ') : null; }, n0, 60000);
  chk('abast: la recepción llegó a la base, sin conteos (' + rr + ')', !!rr && /→ 200 /.test(rr) && !/"ok": ?false/.test(rr) && / · conteos 0$/.test(rr), rr);
  let lq = null; const la0 = laU == null ? 0 : laU, tL = Date.now(); while (Date.now() - tL < 60000) { lq = await libroPrueba(DEP_REC); if (lq === la0 + qRec) break; await T(3000); }
  chk('abast: el stock PRUEBA de ' + DEP_REC + ' subió ' + qRec + ' (' + la0 + ' → ' + lq + ')', lq === la0 + qRec, { laU, lq, qRec });
  await foto('abast_recibido');
  /* ── LA BOLSA: en ARMADO, el pedido de Red del representante. */
  console.log('\n── Red: la bolsa');
  await pg.evaluate(() => { try { _recargarPedidos(); } catch (e) {} go('ruta'); }); await T(2500);
  await tocar('.tab[data-tab="armado"]', '', '', { espera: 4000 });
  /* (26/11/2026, #956) El día de la bolsa sale del autopedido, no escrito a mano: con «27/11» fijo, el 28/11 el grupo
     quedaba plegado, la card no se veía y el toque no la encontraba (y el cartel esperaba «viernes 27/11»). */
  /* El día de la bolsa no es el de la entrega del autopedido (sale el viernes de antes): se busca el GRUPO que tiene la card
     de PRUEBA Robot y se despliega ese. */
  const diaBolsa = await pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); if (!c) return null;
    for (let e = c.parentElement; e && e.id !== 'armadoView'; e = e.parentElement) { let h = e.previousElementSibling; while (h && !(h.getAttribute('onclick') || '').match(/toggleCollapse\('dia:/)) h = h.querySelector ? (h.querySelector('[onclick*="toggleCollapse(\'dia:"]') || h.previousElementSibling) : null;
      if (h) { const m = /dia:(\d{4}-\d{2}-\d{2})/.exec(h.getAttribute('onclick') || ''); if (m) return m[1]; } }
    return null; });
  const dmBolsa = diaBolsa ? diaBolsa.slice(8, 10) + '/' + diaBolsa.slice(5, 7) : String(ap.fecha || '').slice(8, 10) + '/' + String(ap.fecha || '').slice(5, 7);
  console.log('       la bolsa está en el día ' + (diaBolsa || '? (uso la entrega ' + ap.fecha + ')'));
  /* Solo si la card no se ve: si el grupo ya venía desplegado, tocarlo lo PLIEGA (y la card desaparece). */
  const cardVis = () => pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); const h = c && c.querySelector('.armado-head'); return !!(h && h.getClientRects().length && h.getBoundingClientRect().height > 0); });
  /* Y no hay un solo pliegue: adentro del día el canal Red también viene plegado (`can:<día>:re`). Se despliega, de afuera
     hacia adentro, cada grupo plegado que esconda la card (hasta 4). */
  for (let k = 0; k < 4 && !(await cardVis()); k++) {
    const t = await pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); let ult = null;
      for (let e = c; e && e.id !== 'armadoView'; e = e.parentElement) { if (getComputedStyle(e).display === 'none') { const h = e.previousElementSibling, m = h && /toggleCollapse\('([^']+)'\)/.exec(h.getAttribute('onclick') || ''); if (m) ult = m[1]; } }
      return ult; });
    if (!t) break;
    await tocar('[onclick*="toggleCollapse(\'' + t + '\')"]', '', '#armadoView', { callado: true, espera: 1000 });
  }
  if (!(await cardVis())) console.log('       la card de la bolsa NO se ve: ' + await pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); const out = [];
    for (let e = c; e && e.id !== 'pg-ruta'; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.hidden || /collaps|cerrad|hidden/.test(e.className)) out.push((e.id ? '#' + e.id : '') + '.' + String(e.className).replace(/ +/g, '.') + ' [' + cs.display + '] ' + (e.previousElementSibling ? '← ' + String(e.previousElementSibling.getAttribute('onclick') || e.previousElementSibling.className).slice(0, 70) : '')); }
    return out.join(' | ') || 'ningún ancestro oculto (alto ' + Math.round(c.getBoundingClientRect().height) + ')'; }));
  if (process.env.EXPLORAR) await volcar('red armado');
  /* Armar la bolsa del representante (toggleArmadoMasivo → «Sí, listos») y dársela (entregarAVendedor). */
  const rc = await pg.evaluate(() => { const c = [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); if (!c) return null; c.setAttribute('data-au', 'red'); return c.innerText.replace(/\s+/g, ' ').slice(0, 200); });
  if (!chk('red: la bolsa de PRUEBA Robot está en ARMADO («' + rc + '»)', !!rc)) return;
  /* (26/11/2026, #956) Por TEXTO y no por la marca `data-au`: con el en vivo, ARMADO se repinta entre marcar y tocar y la
     marca se pierde («no encontré .armado-card[data-au="red"]…»). La cabecera de la card dice «Sacar para PRUEBA Robot». */
  await tocar('#armadoView .armado-card.red .armado-head', 'Sacar para PRUEBA Robot', '', { callado: true, prueba: true }) || await tocar('#armadoView .armado-card.red .armado-prods', '', '', { prueba: true });
  const pre = await esperar(() => { const o = document.getElementById('confirmOverlay'); return o && !o.classList.contains('hidden') && o.getClientRects().length ? o.innerText.replace(/\s+/g, ' ').slice(0, 160) : null; }, null, 6000);
  chk('red: pregunta «Listo para PRUEBA Robot?» (' + pre + ')', /Listo para/.test(pre || ''), pre);
  await tocar('#confirmOverlay .btn-si', '');
  await T(2500);
  if (process.env.EXPLORAR) await volcar('red armada');
  const cartel = await pg.evaluate(() => { const c = document.querySelector('.armado-card[data-au="red"]') || [].find.call(document.querySelectorAll('#armadoView .armado-card.red'), (x) => /PRUEBA Robot/.test(x.textContent)); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  /* La pantalla escribe el día sin cero adelante («4/12»): dmBolsa trae «04/12». */
  const dmCartel = String(Number(dmBolsa.slice(0, 2))) + dmBolsa.slice(2);
  chk('red: armada para otro día, el cartel dice cuándo aparece en RUTA (no «pasá a RUTA»)', new RegExp('Aparece en RUTA el [^ ]+ (' + dmBolsa + '|' + dmCartel + ')\\b', 'i').test(cartel), cartel.slice(-120));
  /* La bolsa se da en RUTA el día de la bolsa (el viernes): el reloj de la PÁGINA va a ese día; la base sigue en la hora real. */
  const fe = diaBolsa || ap.fecha; await pg.clock.setSystemTime(new Date(fe + 'T10:00:00-03:00'));
  console.log('       reloj de la página: ' + (await pg.evaluate(() => new Date().toString())));
  await pg.evaluate(() => { try { rutRender(); } catch (e) {} });
  await tocar('.tab[data-tab="ruta"]', '', '', { espera: 3000 });
  if (process.env.EXPLORAR) { await volcar('red en RUTA'); await foto('red_ruta'); }
  /* (26/11/2026, #956) RUTA muestra UNA parada por vez («Parada 1 de 2 · Sigue: PRUEBA Robot (Red)»): si ese viernes hay
     otra entrega antes, la bolsa de PRUEBA es la siguiente. Se avanza con «›» como Tadeo, hasta que la parada sea la suya. */
  /* (4/12/2026, #1027) El botón tiene que probar que es de PRUEBA él solo (__esPrueba). Antes, sin tarjeta propia, miraba todo
     #rutaView —que decía «Sigue: PRUEBA Robot»— y daba por buena la bolsa de una representante real. */
  const bolsaVis = () => pg.evaluate(() => [].some.call(document.querySelectorAll('#rutaView [onclick^="entregarAVendedor("]'), (b) => b.getClientRects().length > 0 && typeof window.__esPrueba === 'function' && window.__esPrueba(b, '[onclick^="entregarAVendedor("]')));
  for (let k = 0; k < 6 && !(await bolsaVis()); k++) {
    if (!(await tocar('[onclick="rutaNext()"]', '', '', { callado: true, espera: 1200 }))) break;
  }
  const n1 = await pg.evaluate(() => window.__posts.length);
  const eb = await tocar('[onclick^="entregarAVendedor("]', '', '#rutaView', { callado: true, espera: 1500, prueba: true }) || await tocar('[onclick^="entregarAVendedor("]', '', '', { espera: 1500, prueba: true });
  if (!chk('red: botón para darle la bolsa', !!eb, await pg.evaluate(() => [].map.call(document.querySelectorAll('[onclick^="entregarAVendedor("]'), (b) => b.textContent.trim().slice(0, 40))))) { await volcar('red sin bolsa'); return; }
  console.log('       bolsa: «' + eb.txt + '» · ' + (await pg.evaluate(() => window.__confirms.slice(-1)[0] || '')).replace(/\s+/g, ' ').slice(0, 160));
  const pb = await esperar((n1) => { const p = window.__posts.slice(n1).find((x) => /EntregadoAVendedor|bolsa/i.test(x.u + x.b.slice(0, 200)) && x.r); return p ? p.u + ' → ' + p.r.slice(0, 200) : null; }, n1, 30000);
  chk('red: la bolsa llegó a la base (' + pb + ')', !!pb && /→ 200 /.test(pb) && !/"ok": ?false/.test(pb), pb);
  const ev = await esperar((n) => { try { _recargarPedidos(); } catch (e) {} const p = (D.pedidos || []).find((x) => x.h === 'Red' && String(x.n) === String(n)); return p && (p.ev === 'Entregado' || p.entVend === 'Entregado') ? { ev: p.ev, es: p.es } : null; }, n, 30000);
  chk('red: #' + n + ' quedó «Entregado a vendedor» en Pedidos', !!ev, await pg.evaluate((n) => { const p = (D.pedidos || []).find((x) => x.h === 'Red' && String(x.n) === String(n)); return p ? { ev: p.ev, es: p.es, keys: Object.keys(p).join(',') } : null; }, n));
  await foto('red_bolsa');
  await pg.clock.setSystemTime(new Date());   /* la página vuelve a la hora real */
  /* ── EL REPRESENTANTE, en SU celular: entra con su usuario y PIN y marca «Entregado» en Mi Portal (el viernes). */
  console.log('\n── Mi Portal del representante PRUEBA');
  const cred = credRobot();
  const ctx2 = await br.newContext(COMPU ? { timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 1440, height: 900 } } : { timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx2.addInitScript(INIT);
  const pr = await ctx2.newPage(); const errs2 = [];
  pr.on('pageerror', (e) => errs2.push('JS: ' + String(e.message).slice(0, 200)));
  await pr.clock.setSystemTime(new Date(fe + 'T18:00:00-03:00'));
  await pr.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pr.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
  await pr.fill('#loginUser', cred.repUsuario || 'pruebarobot'); await pr.fill('#loginPin', String(cred.pinRep));
  await pr.evaluate(() => panelDoLogin());
  const filaRep = await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 120000) { const r = await pr.evaluate((n) => { const b = [].find.call(document.querySelectorAll('.hy-bt'), (x) => { const f = x.closest('.hy-f, .hy-filaRep, div'); return f && /PRUEBA Robot/.test(f.textContent) && x.tagName === 'BUTTON' && x.getClientRects().length; }); if (!b) return null; b.setAttribute('data-au', 'rep'); return { txt: b.closest('div').innerText.replace(/\s+/g, ' ').slice(0, 160) }; }, n).catch(() => null); if (r) return r; await T(1500); } return null; })();
  if (!chk('portal: el representante ve el pedido con «Entregado» para tocar', !!filaRep, await pr.evaluate(() => (document.getElementById('p-miportal') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 500)).catch(() => ''))) { await pr.screenshot({ path: path.join(OUT, 'au_portal_sin.png') }); await ctx2.close(); return; }
  console.log('       filaRep: ' + filaRep.txt);
  const b = await pr.evaluate(() => { const e = document.querySelector('.hy-bt[data-au="rep"]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await T(400); if (COMPU) await pr.mouse.click(b.x, b.y); else await pr.touchscreen.tap(b.x, b.y);
  await T(1500);
  const cf = await pr.evaluate(() => window.__confirms.slice(-1)[0] || '');
  console.log('       confirmación: ' + cf.replace(/\s+/g, ' ').slice(0, 140));
  await pr.screenshot({ path: path.join(OUT, 'au_' + (COMPU ? '1440' : '393') + '_portal.png') });
  const pe = await esperar((n) => { try { _recargarPedidos(); } catch (e) {} const p = (D.pedidos || []).find((x) => x.h === 'Red' && String(x.n) === String(n)); return p && p.es === 'Entregado' ? 1 : null; }, n, 40000);
  chk('portal: lo que marcó el representante quedó Entregado en la base (Red #' + n + ')', !!pe, await pr.evaluate(() => window.__posts.slice(-3).map((x) => x.u + ' → ' + String(x.r || '').slice(0, 120))));
  chk('portal: sin errores de JS', !errs2.length, errs2);
  await ctx2.close();
}
async function volcarAba(et) {
  const v = await pg.evaluate(() => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const R = document.getElementById('pg-abast') || document;
    const prueba = [].slice.call(R.querySelectorAll('*')).filter((e) => vis(e) && /PRUEBA/.test(e.textContent || '') && e.textContent.length < 400 && e.children.length < 30).slice(-5).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ' «' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 220) + '»');
    const btns = [].slice.call(R.querySelectorAll('[onclick]')).filter((e) => vis(e) && /PRUEBA|Recib|recib|Pedir|OC/.test(e.textContent + (e.getAttribute('onclick') || ''))).slice(0, 25).map((e) => (e.getAttribute('onclick') || '').slice(0, 70) + ' «' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) + '»');
    return { prueba, btns };
  });
  console.log('   [' + et + ']\n     PRUEBA: ' + v.prueba.join('\n             ') + '\n     botones: ' + v.btns.join(' | ').slice(0, 2500));
}
/* (24/11/2026) COBRANZA es una tab del menú (al lado de Caja), ya no una sub-tab de Ruta: se entra por el menú, como Tadeo
   (en el celular, la hamburguesa y después «Cobranza»). Si el menú no la tiene, es un hallazgo: no se esquiva con go(). */
/* ── FLUJO 6: «Unir con otra persona» (24/11/2026, Tadeo 12:49). Dos pedidos PRUEBA de la MISMA casa (barrio PRUEBA, lote
   9) a nombre de dos personas (PRUEBA Robot y PRUEBA Ana, los dos teléfonos del robot). Desde la tarjeta de PRUEBA Robot:
   «Unir con otra persona» → Ana arriba, «De la misma casa» → tildarla → «¿Quién pagó?» Ana → «Cobrar 2 pedidos» → el cuadro
   combinado → transferencia con $72 de más (el caso de Nani: $96.700 por $96.628) → «va de propina», sin preguntar →
   Confirmar. En la base: los dos Cobrado. Y el recordatorio de todo junto, con lo de cada uno y sin número de pedido. */
async function flujoUnir() {
  console.log('\n── Unir con otra persona');
  const altaDe = (nombre, tel, k) => rpc('pedido_alta_directo', { p: { canal: 'Home', fecha: new Date().toLocaleString('es-AR'), fechaEntrega: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }), dia: '', horario: '',
    nombre, telefono: tel, pago: 'Transferencia', envio: 0, items: [{ id: E.producto_id, qty: k }], total: 1000 * k, subtotalSinDescuento: 1000 * k, descuento: 0, descuentoManual: 0, descuentoGlobalPct: 0, descuentoReceta: null,
    propina: 0, tipoPedido: '', deposito: E.deposito || 'prueba', barrio: 'PRUEBA', direccion: 'PRUEBA', lote: '9', estadoEntrega: 'Pendiente', estadoPago: 'No Cobrado', clientOrderId: 'robot-' + Date.now() + '-unir-' + k } });
  if (!(Number(E.producto_id) > 0)) return chk('unir: el id de tienda de PRUEBA', false, E);
  /* Lo de una corrida anterior (la limpieza protege 30 min lo que no es de su corrida): «-unir-» lo deja sin protección. */
  await rpc('robot_limpiar', { p_corrida: '-unir-' }).catch(() => null);
  const a = await altaDe('PRUEBA Robot', String(E.telefono || '5490000000001'), 1), b = await altaDe('PRUEBA Ana', String(E.telefono_representante || '5490000000002'), 2);
  if (!chk('unir: dos pedidos PRUEBA de la misma casa (#' + (a && a.n) + ' y #' + (b && b.n) + ')', a && a.ok && a.n && b && b.ok && b.n, { a, b })) return;
  /* La casa (barrio + lote) sale de los pedidos del panel: se espera a que los dos estén ahí, como en la vida real. */
  const enD = await esperar(([na, nb]) => { try { _recargarPedidos && _recargarPedidos(); } catch (e) {} const ps = (D.pedidos || []); return ps.some((x) => String(x.n) === String(na)) && ps.some((x) => String(x.n) === String(nb)) ? 1 : null; }, [a.n, b.n], 60000);
  chk('unir: los dos pedidos llegan a los pedidos del panel', !!enD);
  await irCobranza();
  const tarj = await esperar(([na, nb]) => { try { fetchCobrosPendientes(true); } catch (e) {} const t = (document.getElementById('cobrosContent') || {}).textContent || ''; return t.indexOf('#' + na) >= 0 && t.indexOf('#' + nb) >= 0 ? 1 : null; }, [a.n, b.n], 60000);
  if (!chk('unir: Cobranza muestra los dos pedidos', !!tarj)) { await foto('unir_sin'); return; }
  await T(1500);
  /* Las tarjetas siguen siendo una por cliente: nada se juntó solo. */
  const dos = await pg.evaluate(([na, nb]) => { const cs = [].slice.call(document.querySelectorAll('#cobrosContent .cobro-card')).filter((c) => c.textContent.indexOf('#' + na) >= 0 || c.textContent.indexOf('#' + nb) >= 0); return cs.length + (cs.some((c) => c.textContent.indexOf('#' + na) >= 0 && c.textContent.indexOf('#' + nb) >= 0) ? ' (juntas)' : ''); }, [a.n, b.n]);
  chk('unir: cada persona en su tarjeta, nada se agrupa solo (' + dos + ')', dos === '2', dos);
  /* El botón de la tarjeta de PRUEBA Robot. */
  await pg.evaluate((na) => { document.querySelectorAll('[data-au="unir"]').forEach((x) => x.removeAttribute('data-au')); const c = [].find.call(document.querySelectorAll('#cobrosContent .cobro-card'), (c) => c.getClientRects().length && c.textContent.indexOf('#' + na) >= 0); for (let d = c && c.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; const bt = c && c.querySelector('.cobz-unir'); if (bt) bt.setAttribute('data-au', 'unir'); }, a.n);
  if (!chk('unir: la tarjeta tiene «Unir con otra persona»', !!(await tocar('[data-au="unir"]', 'Unir con otra persona', '', { espera: 800 })))) { await foto('unir_boton'); return; }
  const ov = await esperar(() => { const o = document.getElementById('cobUnirOv'); if (!o) return null; const hs = [].map.call(o.querySelectorAll('.cob-unir-h'), (x) => x.textContent); const f = [].map.call(o.querySelectorAll('.cob-unir-f'), (x) => x.textContent.replace(/\s+/g, ' ').trim()); return { hs, f }; }, null, 8000);
  if (process.env.EXPLORAR) console.log('       D: ' + JSON.stringify(await pg.evaluate(([na,nb]) => (D.pedidos||[]).filter((x) => String(x.n)===String(na)||String(x.n)===String(nb)||/Basualdo|Delfino/.test(x.c||'')).slice(0,4).map((x) => { const o = {}; Object.keys(x).forEach((k) => { if (typeof x[k] !== 'object' && String(x[k]).length < 40) o[k] = x[k]; }); return o; }), [a.n, b.n])));
  if (process.env.EXPLORAR) console.log('       casas: ' + JSON.stringify(await pg.evaluate(() => _cobUnirClientes().filter((c) => /PRUEBA/.test(c.nm)).map((c) => ({ nm: c.nm, casa: c.casa, l: c.lote, sb: c.barrio, raw: (c.items[0] || {}).l, ck: (c.items[0] || {}).ck, keys: Object.keys(c.items[0] || {}).join() })))));
  chk('unir: Ana sugerida arriba, «De la misma casa»', ov && ov.hs[0] === 'De la misma casa' && /PRUEBA Ana/.test(ov.f[0] || '') && /Misma casa/.test(ov.f[0] || ''), ov && { hs: ov.hs, f: ov.f.slice(0, 3) });
  await foto('unir_buscador');
  await tocar('#cobUnirOv .cob-unir-f', 'PRUEBA Ana', '', { espera: 500 });
  await tocar('#cobUnirOv .cob-unir-chip', 'PRUEBA', '', { callado: true, espera: 300 });
  await tocar('#cobUnirOv .cob-unir-chip:not(.on)', '', '', { espera: 400 });   /* «¿Quién pagó?» → Ana (el que no está elegido) */
  const pie = await pg.evaluate(() => { const o = document.getElementById('cobUnirOv'); return o && { paga: (o.querySelector('.cob-unir-chip.on') || {}).textContent, ok: (o.querySelector('.cob-unir-ok') || {}).textContent }; });
  chk('unir: «¿Quién pagó?» Ana y «Cobrar 2 pedidos · $3.000»', pie && /PRUEBA/.test(pie.paga || '') && /Cobrar 2 pedidos/.test(pie.ok || '') && /3\.000/.test(pie.ok || ''), pie);
  /* El recordatorio de todo junto. */
  await pg.evaluate(() => { window.__copiado = []; });
  await tocar('#cobUnirOv .cob-unir-rec', 'Copiar recordatorio', '', { espera: 600 });
  const rec = await pg.evaluate(() => (window.__copiado || []).slice(-1)[0] || '');
  chk('unir: recordatorio con lo de cada uno y el total, sin número de pedido', /Lo tuyo/.test(rec) && /Lo de PRUEBA/.test(rec) && /Total: \$3\.000/.test(rec) && !/#\d/.test(rec), rec);
  /* El cobro. */
  await tocar('#cobUnirOv .cob-unir-ok', 'Cobrar 2 pedidos', '', { espera: 1200 });
  const cu = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return o && !o.classList.contains('hidden') ? (document.getElementById('cobroRutaTitle') || {}).textContent : null; }, null, 10000);
  chk('unir: abre UN cobro «Cobrar a PRUEBA Ana (paga)»', /Cobrar a PRUEBA Ana \(paga\)/.test(cu || ''), cu);
  if (!cu) return;
  await tocar('#cobroRutaFp .cobro-pill', 'Transferencia', '', { callado: true, espera: 400 });
  if (await visible('#cobroRecEf')) await pg.fill('#cobroRecEf', ''); await pg.fill('#cobroRecMP', '3072');
  await pg.evaluate(() => { ['cobroRecMP', 'cobroRecEf'].forEach((id) => { const x = document.getElementById(id); x.dispatchEvent(new Event('input', { bubbles: true })); }); });
  await T(500);
  const cuad = await pg.evaluate(() => ({ err: ((document.getElementById('cobroRutaErr') || {}).textContent || '').replace(/\s+/g, ' ').trim(), btn: (document.getElementById('btnCobroRutaOk') || {}).textContent, dis: !!(document.getElementById('btnCobroRutaOk') || {}).disabled,
    lbl: (document.getElementById('cobroSumPropLbl') || {}).textContent }));
  chk('unir: $72 de más en la transferencia → «va de propina», sin preguntar', /Sobran \$\s?72: va de propina/.test(cuad.err) && !cuad.dis && cuad.lbl === 'Propina', cuad);
  await foto('unir_cuadro');
  /* (24/11/2026, «instante») Las dos tarjetas se van de Cobranza en menos de 2 s. */
  const ok = await medirInstante('instante: unir › «Confirmar cobro» → las dos tarjetas se van', () => tocar('#btnCobroRutaOk', '', '', { espera: 50 }),
    ([na, nb]) => { const t = [].filter.call(document.querySelectorAll('#cobrosContent .cobro-card'), (c) => c.offsetParent).map((c) => c.textContent).join(' '); return (t.indexOf('#' + na) < 0 && t.indexOf('#' + nb) < 0) || null; }, [a.n, b.n]);
  chk('unir: «Confirmar cobro»', !!ok);
  const va = await verPedido('Home', a.n, (v) => v.estado_pago === 'Cobrado', 40000), vb = await verPedido('Home', b.n, (v) => v.estado_pago === 'Cobrado', 40000);
  chk('unir: los dos pedidos Cobrado en la base', va && vb && va.estado_pago === 'Cobrado' && vb.estado_pago === 'Cobrado', { va, vb });
  console.log('       base: ' + JSON.stringify({ va, vb }).slice(0, 600));
  console.log('       limpieza: ' + JSON.stringify(await rpc('robot_limpiar', { p_corrida: '-unir-' }).catch((e) => String(e))).slice(0, 300));
}
/* ── FLUJO 7: la propina en el pago a cuenta (24/11/2026, 831). Juntada de 3 ($1.000 cada uno): Ana paga $1.011 (parte +
   $11 de propina), Beto y Robot lo justo → el pedido se cierra con facturado $3.011, propina $11 y la Caja con $3.011 y
   la fila de cierre en 0. Después se deshace EL PAGO DE ANA → el pedido vuelve a «No Cobrado», facturado $3.000 exacto,
   propina 0 y la Caja con $2.000. Las tres llamadas son las de la pantalla (`cobrar_parcial_directo`). */
async function flujoPropina() {
  console.log('\n── Propina en el pago a cuenta');
  if (!(Number(E.producto_id) > 0)) return chk('propina: el id de tienda de PRUEBA', false, E);
  await rpc('robot_limpiar', { p_corrida: '-prop-' }).catch(() => null);
  const op = 'robot-' + Date.now() + '-prop-';
  const al = await rpc('pedido_alta_directo', { p: { canal: 'Home', fecha: new Date().toLocaleString('es-AR'), fechaEntrega: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }), dia: '', horario: '',
    nombre: 'PRUEBA Robot', telefono: String(E.telefono || '5490000000001'), pago: 'Transferencia', envio: 0, items: [{ id: E.producto_id, qty: 3 }], total: 3000, subtotalSinDescuento: 3000, descuento: 0, descuentoManual: 0,
    descuentoGlobalPct: 0, descuentoReceta: null, propina: 0, tipoPedido: '', deposito: E.deposito || 'prueba', barrio: 'PRUEBA', direccion: 'PRUEBA', lote: '9', estadoEntrega: 'Pendiente', estadoPago: 'No Cobrado', clientOrderId: op + 'alta' } });
  if (!chk('propina: pedido PRUEBA de $3.000 (#' + (al && al.n) + ')', al && al.ok && al.n, al)) return;
  const n = String(al.n);
  const pagar = (quien, monto, prop, k) => rpc('cobrar_parcial_directo', { p: Object.assign({ action: 'cobrarParcial', hoja: 'Home', id: n, row: 0, formaPago: 'Transferencia', cuenta: E.cuenta || 'prueba', monto, pagador: quien,
    notas: 'Juntada: ' + quien, quien: 'Tadeo Ustariz', ts: Date.now(), clientOpId: op + k }, prop ? { propina: prop } : {}) });
  const p1 = await pagar('PRUEBA Ana', 1000, 11, 'ana'), p2 = await pagar('PRUEBA Beto', 1000, 0, 'beto');
  chk('propina: con Ana (+$11) y Beto falta $1.000, no $989 (la propina no paga el pedido)', p2 && p2.ok && Number(p2.restante) === 1000 && !p2.cerrado, { p1, p2 });
  const p3 = await pagar('PRUEBA Robot', 1000, 0, 'robot');
  chk('propina: con el tercero se cierra', p3 && p3.ok && p3.cerrado, p3);
  const lee = async () => {
    const v = await rpc('robot_verificar', { p: { pedido: 'Home|' + n } }).catch(() => null);
    return { estado: v && v.pedido && v.pedido.estado_pago, propina: v && v.pedido && v.pedido.propina, total: v && v.pedido && v.pedido.total, transf: v && v.pedido && v.pedido.transferencia };
  };
  const a = await lee();
  console.log('       cerrado: ' + JSON.stringify(a));
  chk('propina: cerrado con propina $11 (la Caja no ve lo PRUEBA: el facturado y los pagos se miden en la base)', a.estado === 'Cobrado' && Number(a.propina) === 11, a);
  if (process.env.PAUSA_PROP) { console.log('       PAUSA #' + n); await T(Number(process.env.PAUSA_PROP)); }
  /* Deshacer el pago de Ana (el de la propina). */
  const d = await rpc('cobro_parcial_deshacer_directo', { p: { action: 'cobroParcialDeshacer', hoja: 'Home', id: n, row: 0, pago: 'parcial|op:' + op + 'ana', motivo: 'prueba 831', clientOpId: op + 'desh', ts: Date.now() } });
  chk('propina: deshacer el pago de Ana reabre el pedido', d && d.ok && d.reabre, d);
  const b = await lee();
  console.log('       deshecho: ' + JSON.stringify(b));
  chk('propina: reabierto y propina 0', b.estado === 'No Cobrado' && !(Number(b.propina) > 0), b);
  if (process.env.PAUSA_PROP) { console.log('       PAUSA2 #' + n); await T(Number(process.env.PAUSA_PROP)); }
  console.log('       limpieza: ' + JSON.stringify(await rpc('robot_limpiar', { p_corrida: '-prop-' }).catch((e) => String(e))).slice(0, 200));
  return n;
}
/* ── FLUJO 8: Compras › PEDIR, un negativo sin pedido abierto (24/11/2026). Si hay un freezer con físico negativo y nada
   reservado ni en camino, va en ámbar arriba de «Para reponer», con «Contar» → Productos › Contar en ese freezer, con el
   producto buscado. Solo lee: no cuenta nada. Sin negativos en ese momento, lo dice y no falla. */
async function flujoNegativo() {
  console.log('\n── Compras › PEDIR: el negativo sin pedido');
  await pg.evaluate(() => go('busqueda')); await T(5000);
  await pg.evaluate(() => { try { abaSwitchTab('proveedores'); } catch (e) {} });
  const neg = await esperar(() => { const b = document.querySelector('#pg-abast .aba-neg'); if (b && b.getClientRects().length) return { lin: [].map.call(b.querySelectorAll('.aba-neg-l'), (l) => l.innerText.replace(/\s+/g, ' ').trim()) };
    const r = document.querySelector('#pg-abast .aba-sec-t'); return r && /Para reponer/.test(r.textContent) ? { lin: [] } : null; }, null, 40000);
  if (!neg) { await foto('pedir_sin'); return chk('pedir: la pantalla PEDIR cargó', false, await pg.evaluate(() => ({ cur: typeof cur !== 'undefined' ? cur : '?', tab: (document.querySelector('#pg-abast .tab.active') || {}).textContent, txt: ((document.getElementById('pg-abast') || {}).innerText || '').replace(/s+/g, ' ').slice(0, 400), prov: typeof catalogo !== 'undefined' ? (catalogo.proveedores || []).length : 'sin catalogo' }))); }
  if (!neg.lin.length) { console.log('       (no hay ningún negativo sin pedido ahora: nada que mirar)'); return; }
  chk('pedir: el negativo sin pedido va aparte, en ámbar («' + neg.lin.join(' | ').slice(0, 120) + '»)', neg.lin.length > 0 && /−|-\d/.test(neg.lin[0]), neg);
  await foto('pedir_negativo');
  const t = await tocar('#pg-abast .aba-neg-b', 'Contar', '', { espera: 2500 });
  chk('pedir: «Contar» a la vista y sin nada encima', !!t);
  const ct = await esperar(() => { const q = document.getElementById('stcQ'); return (typeof cur !== 'undefined' && cur === 'stock') && q && q.getClientRects().length ? { q: q.value, dep: ((document.querySelector('.stc-dep-btn.on') || {}).textContent || '').trim().slice(0, 30) } : null; }, null, 30000);
  chk('pedir: «Contar» abre Productos › Contar con el producto buscado (' + JSON.stringify(ct) + ')', !!ct && ct.q.length > 1 && neg.lin[0].indexOf(ct.q.split(' ')[0]) >= 0, { ct, lin: neg.lin[0] });
  await foto('pedir_contar');
}
async function irCobranza(opt) {
  opt = opt || {};
  if (!COMPU) {
    /* (30/11/2026) El cajón entra deslizándose (.24 s). Si el toque a la hamburguesa no lo abrió (algo encima un instante, o
       la pantalla se repintó), el botón quedaba afuera (x −99) y el robot lo tocaba igual. Se espera a que esté a la vista y
       se reintenta; si no abre, se dice qué tapaba la hamburguesa (eso sí sería del ERP). */
    const enVista = () => pg.evaluate(() => { const b = document.querySelector('.snav .bn[data-p="cobranza"]'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; });
    let abierto = await enVista(), quien = '';
    for (let k = 0; k < 3 && !abierto; k++) {
      if (!(await pg.evaluate(() => document.body.classList.contains('sb-open')))) await tocar('.hdr-burger', '', '', { callado: true, espera: 600 });
      for (let j = 0; j < 10 && !abierto; j++) { abierto = await enVista(); if (!abierto) await T(200); }
      if (!abierto) quien = await pg.evaluate(() => { const b = document.querySelector('.hdr-burger'); if (!b) return 'sin hamburguesa'; const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return (document.body.classList.contains('sb-open') ? 'sb-open · ' : '') + (h ? (h.id ? '#' + h.id : h.tagName.toLowerCase() + '.' + String(h.className || '').split(' ').slice(0, 2).join('.')) : 'nada'); });
    }
    if (!abierto) chk('el menú de abajo se abre con la hamburguesa (para ir a Cobranza)', false, { quien });
  }
  const t = await tocar('.snav .bn[data-p="cobranza"]', '', '', { callado: !!opt.callado, espera: opt.espera || 1500 });
  if (!t) chk('el menú tiene «Cobranza»', false);
  if (!COMPU) await pg.evaluate(() => { if (document.body.classList.contains('sb-open') && typeof sbToggle === 'function' && innerWidth < 1024) sbToggle(); });
  await esperar(() => (typeof cur !== 'undefined' && cur === 'cobranza' && !!document.querySelector('#cobrosContent .cobz-res')) || null, null, 30000);
}
async function tarjetaDe(n) {
  /* (24/11/2026) La juntada va PLEGADA en Cobranza: se abre tocando su línea, como Tadeo. */
  const est = await esperar((n) => {
    /* `offsetParent` NO alcanza: adentro de un <details> cerrado sigue teniendo uno (y medidas), pero no se pinta ni se toca. */
    const vis = [].some.call(document.querySelectorAll('.cobro-card'), (c) => { const dj = c.closest('details.cobz-jnt-d'); return c.offsetParent && (!dj || dj.open) && c.textContent.indexOf('#' + n) >= 0 && /PRUEBA Robot/.test(c.textContent); });
    if (vis) return 'visible';
    const d = [].find.call(document.querySelectorAll('#cobrosContent details.cobz-jnt-d'), (x) => x.textContent.indexOf('#' + n) >= 0);
    if (!d) return null;
    document.querySelectorAll('[data-aujnt]').forEach((x) => x.removeAttribute('data-aujnt')); d.setAttribute('data-aujnt', '1');
    return d.open ? 'visible' : 'cerrada';
  }, n, 30000);
  if (est === 'cerrada') await tocar('details[data-aujnt="1"] > summary', '', '', { espera: 900 });
  const ok = await esperar((n) => { const c = [].slice.call(document.querySelectorAll('.cobro-card')).find((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0 && /PRUEBA Robot/.test(c.textContent)); if (!c) return null; document.querySelectorAll('[data-au="' + n + '"]').forEach((x) => { if (x !== c) x.removeAttribute('data-au'); }); c.setAttribute('data-au', String(n)); return 1; }, n, 30000);
  return ok ? '.cobro-card[data-au="' + n + '"]' : null;
}

/* (23/11/2026) El flujo de Red deja el producto PRUEBA en -1 en ustariz por corrida (la bolsa sale de ustariz y la recepción
   entra a prueba). robot_limpiar lo vuelve a 3 en prueba y 0 en el resto, pero solo con 10 min sin órdenes del robot: se
   espera (hasta 12 min) para no dejarle el residuo al próximo deploy (su paso «traspaso» pide 0 en ustariz). */
async function libroEnSuLugar() {
  const t0 = Date.now();
  while (Date.now() - t0 < 12 * 60000) { const r = await rpc('robot_limpiar', { p_corrida: 'audit-libro-' + Date.now() }).catch(() => null); const lp = r && r.libroPrueba;
    if (lp && lp.ok) { console.log('libro PRUEBA en su lugar: ' + JSON.stringify(lp)); return true; }
    console.log('libro PRUEBA todavía no: ' + JSON.stringify(lp || r).slice(0, 160)); await T(60000); }
  return false;
}
/* ── FLUJO «instante» (24/11/2026, regla del ERP): después de cada toque que escribe, la pantalla muestra el cambio en
   menos de 2 s, sin esperar el refresco periódico. Home 2564: la juntada marcada desde la ficha tardó ~50 s en pasar a
   «Juntadas». Se mide desde el toque hasta que el DOM de Cobranza cambió. Un botón nuevo que se olvide de la regla
   (`_ordenConfirmada` → `__ordenVistas[tab]`) sale acá. INSTANTE_MS cambia el tope. */
const INSTANTE_MS = Number(process.env.INSTANTE_MS) || 2000;
const TIEMPOS = [];
/* (9/12/2026) El reloj corre ADENTRO de la página: del primer pointerdown/click hasta que el DOM cumple la condición
   (mirada cada 50 ms). Hasta hoy se medía desde Node e incluía lo que tarda la PRUEBA —el scroll y las pausas de tocar(),
   y el sondeo cada 300 ms con su ida y vuelta—: la noche del 9/12 dio 2157 ms contra el tope de 2000 con la pantalla
   bien. Si la página no pudo medir (no hubo click), se cae a la medición de afuera, como antes. */
async function medirInstante(nombre, tocarFn, cond, arg) {
  await pg.evaluate(([src, arg]) => {
    const f = new Function('return (' + src + ')')(); const m = window.__inst = { t0: 0, t1: 0 };
    const ini = () => { if (!m.t0) m.t0 = performance.now(); };
    document.addEventListener('pointerdown', ini, true); document.addEventListener('click', ini, true);
    const fin = performance.now() + 20000;
    (function mirar() { if (m.t0 && !m.t1) { let v = null; try { v = f(arg); } catch (e) {} if (v) { m.t1 = performance.now(); document.removeEventListener('pointerdown', ini, true); document.removeEventListener('click', ini, true); return; } }
      if (performance.now() < fin) setTimeout(mirar, 50); })();
  }, [cond.toString(), arg]);
  const t0 = Date.now();
  const tq = await tocarFn();
  if (!tq) { chk(nombre + ': el toque', false); return null; }
  const v = await esperar(cond, arg, 15000);
  const adentro = await esperar(() => { const m = window.__inst; return m && m.t0 && m.t1 ? Math.max(1, Math.round(m.t1 - m.t0)) : null; }, null, 2000);
  const ms = adentro != null ? adentro : Date.now() - t0;
  TIEMPOS.push(nombre + ' ' + (v ? ms + ' ms' + (adentro != null ? ' (medido en la página; desde afuera ' + (Date.now() - t0) + ')' : ' (desde afuera)') : 'más de 15 s'));
  chk(nombre + ': la pantalla lo muestra en ' + (v ? ms + ' ms' : 'más de 15 s') + ' (tope ' + INSTANTE_MS + ' ms)', !!v && ms <= INSTANTE_MS, { ms });
  return v;
}
async function flujoInstante() {
  console.log('\n── Al instante · Cobranza');
  const f = await cargarPedido('Efectivo', false);
  if (f.err) { chk('instante: cargar el formulario', false, f); return; }
  const al = await guardar(f.antes);
  if (!chk('instante: GUARDAR da el alta', al && al.n, al)) return;
  const n = al.n;
  await T(2000);
  await tocar('button', 'Listo', '#nuevoView', { callado: true });
  await irCobranza();
  await tarjetaDe(n);
  const enJnt = (n) => [].some.call(document.querySelectorAll('#cobrosContent details.cobz-jnt-d, #cobrosContent .cob-sec.jnt'), (d) => d.textContent.indexOf('#' + n) >= 0) || null;
  const enCli = (n) => (![].some.call(document.querySelectorAll('#cobrosContent details.cobz-jnt-d, #cobrosContent .cob-sec.jnt'), (d) => d.textContent.indexOf('#' + n) >= 0)
    && [].some.call(document.querySelectorAll('#cobrosContent .cobro-card'), (c) => c.textContent.indexOf('#' + n) >= 0)) || null;
  /* 1. La juntada desde la FICHA (como Tadeo con el 2564): «Ver pedido ›» → «Juntada o evento». */
  const abrirFicha = async () => {
    /* (25/11/2026) Por el N° en su onclick (_openOrdInPanel('Home','N')): estable aunque Cobranza se repinte en el medio, y sirve
       igual con la tarjeta de un pedido (el nombre, .cob-ir) que con la del cliente con varios («Ver pedido ›» de su renglón). */
    await tocar('#cobrosContent [onclick*="_openOrdInPanel"][onclick*="' + "'" + n + "'" + '"]', '', '', { espera: 600 });
    return esperar(() => { const d = document.getElementById('ordDrawer'); return d && d.classList.contains('open') && /Juntada o evento/.test((document.getElementById('ordBody') || {}).textContent || '') || null; }, null, 20000);
  };
  if (!chk('instante: «Ver pedido ›» abre la ficha', !!(await abrirFicha()))) return;
  /* Los dos botones están abajo de la ficha: se traen a la vista, como con el dedo (si no, el toque cae fuera y no mide nada). */
  /* Viven en «Más opciones» (un <details> cerrado mide pero no se toca): se abre tocando su título, y se traen a la vista. */
  const verOp = async (txt) => {
    const cerrado = await pg.evaluate((txt) => { document.querySelectorAll('[data-aumas]').forEach((x) => x.removeAttribute('data-aumas'));
      const b = [].find.call(document.querySelectorAll('#ordBody .ord-trajo-op'), (x) => x.textContent.indexOf(txt) >= 0); const d = b && b.closest('details');
      if (d && !d.open) { const s = d.querySelector(':scope > summary'); if (s) { s.setAttribute('data-aumas', '1'); s.scrollIntoView({ block: 'center' }); return true; } } return false; }, txt);
    if (cerrado) { await T(300); await tocar('[data-aumas="1"]', '', '', { espera: 500 }); }
    await pg.evaluate((txt) => { const b = [].find.call(document.querySelectorAll('#ordBody .ord-trajo-op'), (x) => x.textContent.indexOf(txt) >= 0); if (b) b.scrollIntoView({ block: 'center' }); }, txt);
    await T(500);
  };
  await verOp('Juntada o evento');
  /* El clic por código: acá se mide el tiempo hasta que la pantalla cambia. Si el dedo llega al botón se anota aparte. */
  const clicOp = async (txt) => { const tapa = await pg.evaluate((txt) => { const b = [].find.call(document.querySelectorAll('#ordBody .ord-trajo-op'), (x) => x.textContent.indexOf(txt) >= 0);
      if (!b) return 'no está'; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const libre = e === b || b.contains(e);
      b.click(); return libre ? '' : ((e && (e.className || e.tagName)) + ' «' + String(e && e.textContent || '').trim().slice(0, 40) + '»'); }, txt);
    if (tapa === 'no está') return null;
    chk('instante: «' + txt + '» de la ficha se puede tocar con el dedo' + (tapa ? ' (lo tapa ' + tapa + ')' : ''), !tapa, tapa); return true; };
  await medirInstante('instante: ficha › «Juntada o evento» → la tarjeta pasa a Juntadas', () => clicOp('Juntada o evento'), enJnt, n);
  /* El reloj arranca con el botón ya habilitado (la ficha se repinta después de la juntada). */
  await esperar(() => { const b = [].find.call(document.querySelectorAll('#ordBody .ord-trajo-op'), (x) => /Casa/.test(x.textContent)); return b && !b.disabled || null; }, null, 10000);
  await verOp('Casa');
  await medirInstante('instante: ficha › «Casa» → vuelve a la tarjeta del cliente', () => clicOp('Casa'), enCli, n);
  await pg.evaluate(() => { try { if (typeof closeOrdDetail === 'function') closeOrdDetail(); } catch (e) {} const d = document.getElementById('ordDrawer'); if (d) d.classList.remove('open'); });
  /* (25/11/2026) La ficha se va con una animación: en WebKit el dedo llegaba antes y tocaba la ficha que se iba («Entregó —»). Se
     espera a que no quede nada de la ficha en pantalla, como el ojo antes de tocar. */
  await esperar(() => { const d = document.getElementById('ordDrawer'); if (!d) return 1; const r = d.getBoundingClientRect(); return (r.width === 0 || r.left >= innerWidth - 1 || r.top >= innerHeight - 1 || getComputedStyle(d).visibility === 'hidden' || getComputedStyle(d).display === 'none') ? 1 : null; }, null, 4000);
  /* 2. Cobrarlo desde Cobranza: la tarjeta se va. */
  await tarjetaDe(n);
  await pg.evaluate((n) => { const c = [].slice.call(document.querySelectorAll('.cobro-card')).find((c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0); if (c) c.setAttribute('data-au', 'i'); }, n);
  await tocarCobrar(n);
  const ab = await esperar(() => { const o = document.getElementById('cobroRutaOverlay'); return o && !o.classList.contains('hidden') || null; }, null, 10000);
  if (!chk('instante: «Cobrar» abre el cuadro', !!ab)) return;
  if (await visible('#cobroRecEf')) { const v = await pg.inputValue('#cobroRecEf').catch(() => ''); if (!v) await pg.fill('#cobroRecEf', String(f.prod.total)); }
  if (await visible('#cobroQuienSection')) { const q = await pg.evaluate(() => [].slice.call(document.querySelectorAll('#cobroQuien .cobro-pill')).filter((b) => b.offsetParent && b.classList.contains('on')).length); if (!q) await tocar('#cobroQuien .cobro-pill', ''); }
  await medirInstante('instante: Cobranza › «Confirmar cobro» → la tarjeta se va', () => tocar('#btnCobroRutaOk', ''), (n) => ![].some.call(document.querySelectorAll('#cobrosContent .cobro-card'), (c) => c.offsetParent && c.textContent.indexOf('#' + n) >= 0) || null, n);
  console.log('       tiempos: ' + TIEMPOS.join(' · '));
}
(async () => {
  await abrir();
  console.log('robot: ' + (await pg.evaluate(() => SESSION.nombre + ' / ' + SESSION.usuario + ' / ' + SESSION.rol)) + ' · ' + MOTOR);
  if (process.env.LIMPIAR) { console.log('limpiar', JSON.stringify(await rpc('robot_limpiar', { p_corrida: 'audit-' + Date.now() })).slice(0, 500)); if (process.env.LIBRO) await libroEnSuLugar(); await br.close(); return; }
  E = await rpc('robot_entidades_pantalla', {}); if (process.env.EXPLORAR) console.log('E ' + JSON.stringify(E).slice(0, 600)); if (process.env.EXPLORAR) console.log('PRUEBA en D.stock ' + JSON.stringify(await pg.evaluate((sku) => (D.stock || []).filter((x) => /PRUEBA/i.test(JSON.stringify(x).slice(0, 300))).slice(0, 3), E.producto)).slice(0, 600));
  const fl = (process.env.FLUJO || 'cobranza').replace(/^todo$/, 'cobranza,yapago,juntada,ruta,red,unir,propina,instante');
  try {
    if (/cobranza/.test(fl)) await flujoCobranza();
    if (/yapago/.test(fl)) await flujoYaPago();
    if (/juntada/.test(fl)) await flujoJuntada();
    if (/ruta/.test(fl)) await flujoRuta();
    if (/red/.test(fl)) await flujoRed();
    if (/unir/.test(fl)) await flujoUnir();
    if (/propina/.test(fl)) await flujoPropina();
    if (/negativo/.test(fl)) await flujoNegativo();
    if (/instante/.test(fl)) await flujoInstante();
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); await foto('revento'); }
  /* (25/11/2026) Desde la 840 el robot tiene el en vivo: en el tramo SIN SEÑAL el WebSocket de realtime no conecta y cada
     recurso que el navegador intenta da ERR_FAILED. Es lo que tiene que pasar sin red, no un error de la app. */
  const ej = errs.filter((e) => !/favicon|ERR_ABORTED|WebKit encountered an internal error|ERR_INTERNET_DISCONNECTED/.test(e) && !/^sin red · .*(realtime\/v1\/websocket|Failed to load resource: net::ERR_FAILED|due to access control checks|Load failed|Failed to fetch)/.test(e));
  chk('sin errores de JS ni de la base', ej.length === 0, [...new Set(ej)].slice(0, 12));
  /* (4/12/2026, #1027) La red de abajo: si algo llegó hasta acá, el candado lo frenó y es un hallazgo igual. */
  const bloq = await pg.evaluate(() => window.__bloqueos || null).catch(() => null);
  chk('el robot no intentó escribir nada que no sea PRUEBA (candado de la red instalado)', Array.isArray(bloq) && bloq.length === 0, bloq);
  const vn = await pg.evaluate(() => window.__verNueva || '').catch(() => '');
  if (vn) AVISOS.push('se publicó ' + vn + ' durante la corrida: el robot siguió con la versión con la que arrancó (el cartel no se pintó)');
  if (!process.env.SIN_LIMPIAR) console.log('limpiar: ' + JSON.stringify(await rpc('robot_limpiar', { p_corrida: 'audit-' + Date.now() })).slice(0, 300));
  if (!process.env.SIN_LIMPIAR && /red/.test(process.env.FLUJO === 'todo' ? 'red' : (process.env.FLUJO || ''))) chk('el stock PRUEBA vuelve a su lugar (robot_limpiar con 10 min quietos)', await libroEnSuLugar());
  console.log('\n' + ok + ' ok · ' + mal + ' mal' + (hall.length ? '\n  · ' + hall.join('\n  · ') : '') + (AVISOS.length ? '\n  avisos (no fallan):\n  · ' + AVISOS.join('\n  · ') : ''));
  await br.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('REVENTÓ', e && e.stack || e); process.exit(1); });
