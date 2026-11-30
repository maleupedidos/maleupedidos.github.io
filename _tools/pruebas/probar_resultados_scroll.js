/* EL SALTO DEL SCROLL EN RESULTADOS, EN LA COMPU (30/11/2026). Tadeo: «en compu, cada vez que aprieto un desplegable
   en Resultados se cambia la pantalla del scroll». Su pantalla es una Dell de ~1366×768: se prueba a 1350×600.
     SBSES=<ses.json> BASE_URL=http://localhost:8187/app.html node _tools/pruebas/probar_resultados_scroll.js <token> [ancho] [alto]
   En ECONÓMICO y en FINANCIERO: cada desplegable (fila con role=button, o un <summary>) se lleva a la mitad de la
   pantalla con la RUEDA, se toca con el MOUSE REAL de CDP y se mide dónde quedó (a los 150 ms y a los 1,5 s). Lo que
   tocaste no se puede mover más de 2 px. Se toca otra vez (cerrar) y se mide igual. Solo lectura (guarda de SBSES).
   Ojo (instrumento): cada repintado de Resultados reemplaza el HTML entero, así que el desplegable se busca por su
   onclick (o el texto del summary), nunca por una marca que ponga la prueba: se borra con el primer toque. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, AN_S, AL_S] = process.argv.slice(2), AN = Number(AN_S || 1350), AL = Number(AL_S || 600);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = '';   /* el cajón como queda solo (riel); el hover lo expande y la prueba saca el mouse */
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const MAX = Number(process.env.MAX || 8);
const VISTAS = (process.env.VISTAS || 'eco,fin').split(',');
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
/* ECONÓMICO: filas con role=button (libAbrir). FINANCIERO: cabezales con onclick=eerrTog(...), sin role. Y los <details>. */
const TODOS = "document.querySelectorAll('#resBody [role=button][onclick], #resBody [onclick*=eerrTog], #resBody summary')";
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS + CAJON });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: AN, height: AL, deviceScaleFactor: 1, mobile: false });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const mouse = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  const rueda = async (dy) => { await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseWheel', x: AN / 2 + 100, y: AL / 2, deltaX: 0, deltaY: dy }); };
  /* Entrar por el menú del cajón, con el mouse. */
  /* El cajón se reacomoda mientras arranca (los roles esconden ítems): se mide, se toca y se confirma; si cayó en otra
     tab, otra vez. */
  for (let i = 0; i < 4; i++) {
    const c0 = JSON.parse(await ev(`(function(){var e=[].filter.call(document.querySelectorAll('.bn[data-p="resultados"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth})[0];if(!e)return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
    if (c0) { await T(400); const c1 = JSON.parse(await ev(`(function(){var e=[].filter.call(document.querySelectorAll('.bn[data-p="resultados"]'),function(x){return x.checkVisibility()})[0];var r=e.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`)); await mouse(c1.x, c1.y); }
    /* Como la mano: después del menú el mouse se va al contenido. Quieto sobre el riel, el cajón se expande por hover
       y tapa la primera columna (la prueba tocaba el cajón creyendo tocar ECONÓMICO). */
    await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: AN / 2 + 150, y: AL / 2 });
    await T(1500);
    if (await ev(`cur`) === 'resultados') break;
  }
  chk(await ev(`cur`) === 'resultados', 'el menú lleva a Resultados');
  /* Como la mano: el mouse sale del cajón (con el mouse encima, el cajón se despliega y tapa el contenido). */
  await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: AN - 200, y: AL / 2 }); await T(700);
  for (const v of VISTAS) {
    /* Las pestañas están arriba de todo: se sube con la rueda antes de tocarlas (la segunda vuelta quedaba en -888 y
       se «probaba» FINANCIERO sin haberlo abierto). */
    for (let k = 0; k < 20 && Number(await ev(`scrollY`)) > 0; k++) { await rueda(-600); await T(100); }
    await T(300);
    const ct = JSON.parse(await ev(`(function(){var e=document.querySelector('#p-resultados .v-tab[data-rv="${v}"]');var r=e.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);
      return JSON.stringify({x:x,y:y,r:[Math.round(r.left),Math.round(r.top),Math.round(r.width)],tapa:!t||!(t===e||e.contains(t)),quien:t?(t.closest('[class]')||t).className+'':''})})()`));
    chk(!ct.tapa, v + ': la pestaña se puede tocar ' + JSON.stringify(ct));
    await mouse(ct.x, ct.y);
    for (let i = 0; i < 40; i++) { if (await ev(`RES.v`) === v && Number(await ev(`${TODOS}.length`)) > 3) break; await T(1000); }
    chk(await ev(`RES.v`) === v, v + ': la pestaña quedó abierta');
    await T(3000);
    console.log('estado:', await ev(`cur+' · '+RES.v+' · role=button '+document.querySelectorAll('#resBody [role=button][onclick]').length+' · visibles '+[].filter.call(${TODOS},function(e){return e.checkVisibility()}).length`));
    const lista = JSON.parse(await ev(`JSON.stringify([].filter.call(${TODOS},function(e){return e.checkVisibility()}).map(function(e){
      return {oc:e.getAttribute('onclick')||'',s:e.tagName==='SUMMARY'?(e.textContent||'').trim():'',t:(e.textContent||'').trim().replace(/[ \\n\\t]+/g,' ').slice(0,40)}}))`));
    console.log('\n' + v.toUpperCase() + ': ' + lista.length + ' desplegables');
    chk(lista.length > 0, v + ': hay desplegables para tocar');
    const busca = (o) => `[].filter.call(${TODOS},function(e){var o=${JSON.stringify(o)};return o.oc?e.getAttribute('onclick')===o.oc:(e.tagName==='SUMMARY'&&(e.textContent||'').trim()===o.s)})[0]`;
    /* Los primeros, el del medio y los últimos (los del fondo son los que más saltan). */
    const idx = [...new Set([0, 1, 2, Math.floor(lista.length / 2), lista.length - 3, lista.length - 2, lista.length - 1].filter((i) => i >= 0 && i < lista.length))].slice(0, MAX);
    for (const i of idx) {
      const o = lista[i];
      for (const accion of ['abrir', 'cerrar']) {
        for (let k = 0; k < 30; k++) {   /* a la mitad de la pantalla, con la rueda (como la mano) */
          const y = Number(await ev(`(function(){var e=${busca(o)};return e?Math.round(e.getBoundingClientRect().top):-9999})()`));
          if (y === -9999) break;
          const d = y - AL / 2;
          if (Math.abs(d) < 80) break;
          await rueda(Math.max(-400, Math.min(400, d))); await T(120);
        }
        await T(300);
        const a = JSON.parse(await ev(`(function(){var e=${busca(o)};if(!e)return 'null';var r=e.getBoundingClientRect();return JSON.stringify({x:r.left+Math.min(r.width/2,120),y:r.top+Math.min(r.height/2,14),top:r.top,sy:scrollY})})()`));
        if (!a) { chk(false, v + ' «' + o.t + '» no está para ' + accion); continue; }
        /* El peor caso, que es el de todos los días: la copia tiene más de 60 s, así que el repintado del toque vuelve a
           pedir a la base y muestra «Copia … · actualizando» (antes, 23 px arriba de todo). */
        await ev(`try{_LIB.t[_libYm(RES.mes)]=Date.now()-120e3;}catch(e){}`);
        await mouse(a.x, a.y);
        await T(150);
        const b = JSON.parse(await ev(`(function(){var e=${busca(o)};if(!e)return 'null';return JSON.stringify({top:e.getBoundingClientRect().top,sy:scrollY})})()`));
        await T(1350);
        /* Abierto: aria-expanded (ECONÓMICO), el <details> o, en FINANCIERO, _eerrAbiertos[data-eg]. Que no se mueva no
           alcanza: también tiene que haberse abierto (antes del 30/11 el FINANCIERO no abría nada en Resultados). */
        const c = JSON.parse(await ev(`(function(){var e=${busca(o)};if(!e)return 'null';var g=e.getAttribute('data-eg');
          var ab=e.hasAttribute('aria-expanded')?e.getAttribute('aria-expanded')==='true':(e.tagName==='SUMMARY'?!!e.parentNode.open:(g?!!_eerrAbiertos[g]:null));
          return JSON.stringify({top:e.getBoundingClientRect().top,sy:scrollY,exp:ab})})()`));
        if (!b || !c) { chk(false, v + ' «' + o.t + '» desapareció al ' + accion); continue; }
        if (accion === 'abrir') o.antes = c.exp; else chk(c.exp !== o.antes, v + ' «' + o.t + '» cambia de estado al tocarlo (' + o.antes + ' → ' + c.exp + ')');
        const d1 = Math.round(b.top - a.top), d2 = Math.round(c.top - a.top);
        chk(Math.abs(d1) <= 2 && Math.abs(d2) <= 2, v + ' ' + accion + ' «' + o.t + '»: se movió ' + d1 + ' / ' + d2 + ' px (scroll ' + Math.round(a.sy) + '→' + Math.round(c.sy) + ', abierto=' + c.exp + ')');
      }
    }
  }
  console.log('\n' + ok + ' ok · ' + mal + ' MAL (' + AN + '×' + AL + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
