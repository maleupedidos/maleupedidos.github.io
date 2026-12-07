#!/usr/bin/env node
/* LA TAB «FLUJOS» DEL ERP SE ARMA DESDE LA APP LOCAL (2/12/2026, encargo 13, migración 995).
     node _tools/flujos_armar.js            → escribe flujos.html
     node _tools/flujos_armar.js --chequear → corta (código 1) si flujos.html no es lo que saldría hoy

   Tadeo dibuja los flujos en `Maleu\flujos\` (localhost:8090) y la sigue cambiando (el 2/12 sumó las 8 formas de caja).
   Para no tener dos pantallas que se separen, `flujos.html` NO se edita: sale de `flujos/public/index.html` con cinco
   cambios, y cada uno exige que su ancla exista (si la app local cambió por ahí, corta en vez de armar algo roto):
     1. Mermaid del CDN (la app local lo sirve de node_modules), la misma versión.
     2. Abierta suelta, va al ERP (como ruta.html y las otras): vive adentro de la tab, en un iframe. ?standalone=1 depura.
     3. El servidor (`api()`): en vez de /api/flujos, las funciones de la base con la sesión del ERP
        (`parent._baseRpcCrudo`): flujos_pantalla, flujo_pantalla, flujo_guardar_directo (con `antes`: si otro guardó en el
        medio, no se pisa y se reabre), flujo_borrar_directo (una marca). Los guardados van en fila, de a uno.
     4. En el celular (< 900 px) es de SOLO LECTURA (Organizador, 2/12: «editar se hace en la compu»): no guarda y no
        muestra lo que edita.
     5. El vistazo de cada 5 s (si otro cambió el flujo) solo corre con la tab a la vista. */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const ORIGEN = process.env.FLUJOS_ORIGEN || path.join(RAIZ, '..', 'flujos', 'public', 'index.html');
const DESTINO = path.join(RAIZ, 'flujos.html');
const MERMAID_V = (() => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ, '..', 'flujos', 'node_modules', 'mermaid', 'package.json'), 'utf8')).version; } catch (e) { return '11.4.1'; } })();

function armar(src) {
  let s = src.replace(/\r\n/g, '\n');
  const cambiar = (que, viejo, nuevo) => {
    const n = s.split(viejo).length - 1;
    if (n !== 1) throw new Error('flujos_armar: «' + que + '» esperaba 1 ancla y encontró ' + n + ' — la app local cambió por ahí: mirá ' + ORIGEN);
    s = s.replace(viejo, () => nuevo);
  };
  // 2. Suelta → al ERP. Y que no la indexe nadie.
  cambiar('la cabeza', '<head>', '<head>\n<meta name="robots" content="noindex, nofollow">\n<script>\n'
    + '/* GENERADO por _tools/flujos_armar.js desde Maleu/flujos/public/index.html. NO SE EDITA: se edita la app local y se vuelve a armar. */\n'
    + "if(window.top===window&&!/[?&]standalone=1/.test(location.search))location.replace('/app.html');\n"
    + '</script>');
  // 1. Mermaid del CDN.
  cambiar('mermaid', '<script src="/mermaid.min.js"></script>', '<script src="https://cdn.jsdelivr.net/npm/mermaid@' + MERMAID_V + '/dist/mermaid.min.js"></script>');
  // 3. El servidor → la base.
  const i0 = s.indexOf('async function api(metodo, url, cuerpo) {');
  if (i0 < 0) throw new Error('flujos_armar: no encontré api() en ' + ORIGEN);
  const i1 = s.indexOf('\n}\n', i0);
  if (i1 < 0) throw new Error('flujos_armar: no encontré el cierre de api()');
  s = s.slice(0, i0) + API + s.slice(i1 + 3);
  // 4. Solo lectura en el celular: la marca, el freno de guardar y lo que se esconde.
  cambiar('el estado', "const S = { lista: [],", "const SOLO = matchMedia('(max-width: 899px)').matches;   /* (ERP) en el celular, solo lectura */\nif (SOLO) document.body.classList.add('solo');\nconst S = { lista: [],");
  cambiar('guardar', 'async function guardar() {\n  clearTimeout(tGuardar);', 'async function guardar() {\n  clearTimeout(tGuardar);\n  if (SOLO) { S.sucio = false; return; }   /* (ERP) en el celular no se guarda */');
  cambiar('el estilo', '</style>', CSS_SOLO + '</style>');
  // 5. El vistazo de 5 s, solo con la tab a la vista.
  cambiar('el vistazo', 'setInterval(async () => {\n  try {\n    await cargarLista();', 'setInterval(async () => {\n  if (!enVista()) return;   /* (ERP) con la tab Flujos escondida no se le pregunta nada a la base */\n  try {\n    await cargarLista();');
  return s;
}

const API = `/* ── (ERP) El servidor es la base (migración 995), con la sesión del ERP. Reemplaza al api() de la app local, que
   hablaba con server.js: mismas rutas y mismas respuestas, así el resto de la pantalla no cambia. ── */
function enVista() { try { return document.visibilityState !== 'hidden' && (window.top === window || window.parent.cur === 'flujos'); } catch (e) { return true; } }
function _rpc(fn, p) {
  const w = (window.parent && window.parent !== window) ? window.parent : null;
  if (!w || typeof w._baseRpcCrudo !== 'function') return Promise.reject(new Error('abrí los flujos desde el ERP'));
  return w._baseRpcCrudo(fn, { p: p || {} });
}
let _filaPut = Promise.resolve();
async function api(metodo, url, cuerpo) {
  /* (5/12, 1076) Los nombres del ERP para nombrar una caja: proveedores, equipo y representantes. */
  if (metodo === 'GET' && url === '/api/nombres') { const l = await _rpc('flujos_nombres_pantalla', {}); return Array.isArray(l) ? l : []; }
  /* (6/12, tanda 9, 1079) El historial de versiones de un flujo, y una versión entera. */
  const mv = String(url).match(/^\\/api\\/flujos\\/([^/?#]+)\\/versiones(?:\\/(\\d+))?$/);
  if (mv && metodo === 'GET') {
    const idv = decodeURIComponent(mv[1]);
    if (!mv[2]) { const l = await _rpc('flujo_versiones_pantalla', { id: idv }); return Array.isArray(l) ? l : []; }
    const r = await _rpc('flujo_version_pantalla', { id: idv, n: +mv[2] }); if (!r || !r.ok) throw new Error((r && r.error) || 'no se pudo leer esa versión'); return r.flujo;
  }
  const m = String(url).match(/^\\/api\\/flujos(?:\\/([^/?#]+))?$/);
  if (!m) throw new Error('ruta desconocida: ' + url);
  const id = m[1] ? decodeURIComponent(m[1]) : null;
  if (metodo === 'GET' && !id) { const l = await _rpc('flujos_pantalla', {}); return Array.isArray(l) ? l : []; }
  if (metodo === 'GET') { const r = await _rpc('flujo_pantalla', { id }); if (!r || !r.ok) throw new Error((r && r.error) || 'no se pudo leer'); return r.flujo; }
  if (metodo === 'DELETE') { const r = await _rpc('flujo_borrar_directo', { id }); if (!r || !r.ok) throw new Error((r && r.error) || 'no se pudo borrar'); return r; }
  if (metodo === 'PUT') {
    if (SOLO) throw new Error('en el celular los flujos son de solo lectura');
    const una = async (datos, reintento) => {
      datos = datos || cuerpo;
      const antes = (S.f && S.f.id === id && S.mtime) ? S.mtime : '';
      const r = await _rpc('flujo_guardar_directo', { id, datos, antes });
      if (r && r.conflicto && !reintento && typeof fusionar === 'function' && S.base && S.f && S.f.id === id) {
        /* (5/12, bug 10) Otro guardó en el medio: en vez de tirar lo mío y reabrir, junto las dos versiones (lo que cambié
           yo gana, lo que no toqué queda como lo dejó el otro), guardo eso y sigo con lo que se tocó mientras viajaba. */
        const rr = await _rpc('flujo_pantalla', { id });
        if (rr && rr.ok && rr.flujo) {
          const mezcla = fusionar(S.base, datos, normalizar(rr.flujo));
          S.mtime = rr.mtime;
          const res = await una(mezcla, true);
          if (S.f && S.f.id === id) {
            const sel = S.sel, an = S.anot;
            S.f = normalizar(fusionar(datos, S.f, mezcla)); S.base = JSON.parse(JSON.stringify(mezcla));
            S.sel = sel && S.f.pasos.some(p => p.id === sel) ? sel : (sel === '__datos' ? sel : null);
            S.anot = an && (S.f.anotaciones || []).some(a => a.id === an) ? an : null;
            setTimeout(() => { try { renderCab(); renderCuerpo(); avisoCorto('Este flujo cambió en otro equipo: junté tus cambios con los suyos'); } catch (e) {} }, 0);
          }
          return Object.assign({}, res, { base: mezcla });
        }
      }
      if (r && r.conflicto) {
        /* Alguien (Lucas, otra pestaña) guardó este flujo después de que lo abriste: no se pisa. Se vuelve a abrir. */
        setTimeout(() => { S.sucio = false; abrir(id, true); }, 0);
        throw new Error('lo cambió ' + (r.actualizado_por || 'otro') + ' mientras lo tenías abierto: lo vuelvo a abrir');
      }
      if (!r || !r.ok) throw new Error((r && r.error) || 'no se pudo guardar');
      if (S.f && S.f.id === id && r.mtime) S.mtime = r.mtime;
      return { ok: true, actualizado: r.actualizado };
    };
    const p = _filaPut.then(() => una(), () => una());
    _filaPut = p.catch(() => {});
    return p;
  }
  throw new Error('método desconocido: ' + metodo);
}
`;

const CSS_SOLO = `
/* (ERP) Solo lectura en el celular: se mira, no se edita (editar se hace en la compu). */
body.solo #formNuevo,body.solo .mas,body.solo [data-paleta],body.solo [data-acomodar],body.solo [data-deshacer],
body.solo [data-borrar-paso],body.solo [data-borrar-flujo],body.solo .botonera,body.solo [data-agregar-final],
body.solo [data-q-nueva],body.solo [data-a-nuevo],body.solo [data-a-borrar]{display:none!important}
body.solo #titulo,body.solo #editorIn input,body.solo #editorIn textarea,body.solo #editorIn select,
body.solo #editorIn .estados button,body.solo #editorIn .formas button,body.solo #cuerpo input,body.solo #cuerpo textarea{pointer-events:none}
`;

/* (7/12/2026, v1531) DESDE LA TANDA D (v1527) flujos.html SE EDITA DIRECTO: las tandas D, E y v1531 están solo ahí, y
   flujos/public/index.html quedó atrás. Armar desde la app local las BORRA (pasó el 7/12 18:24: se recuperó con git).
   Por eso no escribe nada salvo con FLUJOS_ARMAR_FORZAR=1, y solo después de pasar esos cambios a la app local. */
if (!process.argv.includes('--chequear') && !process.env.FLUJOS_ARMAR_FORZAR) {
  console.error('flujos_armar: NO se arma. flujos.html se edita directo desde el 7/12/2026 (tanda D); la app local está atrás y armar borraría las tandas D, E y v1531.');
  process.exit(1);
}
const nuevo = armar(fs.readFileSync(ORIGEN, 'utf8'));
if (process.argv.includes('--chequear')) {
  const hoy = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8').replace(/\r\n/g, '\n') : '';
  if (hoy !== nuevo) { console.error('flujos.html no es lo que sale de la app local de hoy: corré node _tools/flujos_armar.js'); process.exit(1); }
  console.log('flujos.html al día con la app local');
} else {
  fs.writeFileSync(DESTINO + '.tmp', nuevo, 'utf8'); fs.renameSync(DESTINO + '.tmp', DESTINO);
  console.log('flujos.html armado desde ' + ORIGEN + ' (' + Math.round(nuevo.length / 1024) + ' KB, mermaid ' + MERMAID_V + ')');
}
