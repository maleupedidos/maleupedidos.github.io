/* (1129, 9/12/2026) Las condiciones del proveedor, VISTAS como las ve Tadeo: Abastecimiento › Compras (las tarjetas con sus
   condiciones y el aviso de Cuverry), el modal de Categoría (las condiciones y el porqué) y Pagos (el plazo de pago).
     SBSES=<sesion.json> ANCHO=390|1440 node _tools/pruebas/ver_condiciones_proveedor.js [base]
   Con la guarda de solo lectura: no escribe nada. Deja capturas en el scratchpad (CAPS=<carpeta>) y sale con 1 si algo
   que tiene que estar no está. */
'use strict';
const fs = require('fs'), path = require('path');
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const BASE = process.argv[2] || 'http://localhost:8157';
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844, USU = process.env.USU || 'tadeo';
const CAPS = process.env.CAPS || '.';
const pausa = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  let mal = 0; const ok = (n, c, d) => { console.log((c ? 'OK  ' : 'MAL ') + n + (c ? '' : ' → ' + JSON.stringify(d))); if (!c) mal++; };
  const foto = async (n) => { const r = await cli.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(CAPS, 'cond_' + W + '_' + n + '.png'), Buffer.from(r.data, 'base64')); };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 800 });
    /* La ficha LEE el ideal con producto_ideal_directo, que el prep corta como escritura: solo la LECTURA (sin «ideal» en
       el cuerpo) va a la base, con el fetch de verdad. Guardar un ideal sigue cortado. */
    const leeIdeal = ';(function(){var g=window.fetch;window.fetch=function(u,x){var s=String((u&&u.url)||u||""),b=String((x&&x.body)||"");'
      + 'if(/\\/rpc\\/producto_ideal_directo/.test(s)&&!/"ideal"/.test(b))return window.__fetchNativo(u,x);return g.apply(this,arguments);};})();';
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__fetchNativo=window.fetch;' + prep('prueba') + sbses(process.env.SBSES, USU, ['producto_ideal_directo']) + leeIdeal
      + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};' });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(2500);
    await ev(`go('busqueda'); 1`);
    for (let i = 0; i < 120; i++) { try { if (await ev(`typeof abaClaDe!=='undefined'||(typeof _abaClaDe==='function'&&!!_abaClaDe('Cuverry')&&!!window.busqueda)`)) break; } catch (e) {} await pausa(500); }
    const cuv = await ev(`JSON.stringify(_abaClaDe('Cuverry'))`);
    const ben = await ev(`JSON.stringify(_abaClaDe('Claudia Benedetti'))`);
    console.log('    Cuverry:', cuv); console.log('    Benedetti:', ben);
    ok('la pantalla recibe el tramo de Cuverry', /"tramoMinimo":25/.test(cuv || ''), cuv);
    ok('la pantalla recibe la caja de Benedetti', /"unidadMinima":24/.test(ben || ''), ben);

    // Compras: la tarjeta de cada proveedor (la sub-tab de proveedores).
    await ev(`abaSwitchTab('proveedores'); 1`); await pausa(2500);
    const txt = await ev(`(document.getElementById('p-busqueda')||document.body).innerText`);
    // Solo hay tarjeta de los proveedores con algo para pedir esta semana: se mira
    // que CADA tarjeta con categoría diga sus condiciones (todos tienen plazo).
    const tarj = await ev(`(function(){var t=[].filter.call(document.querySelectorAll('#p-busqueda .pc-clase'),function(e){return e.offsetParent;});var sin=t.filter(function(e){var c=e.closest('.card,.prov-card,[class*=card]')||e.parentNode.parentNode;return !c.querySelector('.pc-cond');});return {n:t.length,sin:sin.length};})()`);
    ok('cada tarjeta con categoría dice sus condiciones (' + tarj.n + ' tarjetas)', tarj.n > 0 && tarj.sin === 0, tarj);
    ok('Compras avisa el tramo de Cuverry si va por debajo', /Este mes van \d+ de 25/.test(txt) || /"mesUnidades":(2[5-9]|[3-9]\d)/.test(cuv), '');
    // Benedetti y Estilo Oliva: por el modal, que existe aunque no tengan tarjeta.
    await ev(`abaClaAbrir('Claudia Benedetti'); 1`); await pausa(400);
    const mBen = await ev(`document.getElementById('claUnidad').value`);
    await ev(`abaClaCerrar(); 1`); await pausa(200);
    ok('el modal de Benedetti dice caja de 24', mBen === '24', mBen);
    await ev(`abaClaAbrir('Estilo Oliva'); 1`); await pausa(400);
    const mOli = await ev(`document.getElementById('claConsig').checked`);
    await ev(`abaClaCerrar(); 1`); await pausa(200);
    ok('el modal de Estilo Oliva dice consignación', mOli === true, mOli);
    await ev(`(function(){var e=[].find.call(document.querySelectorAll('.pc-cond'),function(x){return /Por caja/.test(x.textContent);});if(e)e.scrollIntoView({block:'center'});})()`); await pausa(400);
    await foto('compras');

    // El modal de Categoría (Le Unike): condiciones y porqué.
    await ev(`abaClaAbrir('Le Unike'); 1`); await pausa(600);
    const modal = await ev(`(function(){var o=document.getElementById('claOverlay');return {abierto:o.classList.contains('show'),plazo:document.getElementById('claPlazo').value,cond:!!document.getElementById('claCond'),habil:!document.getElementById('claPlazo').disabled};})()`);
    ok('el modal muestra las condiciones (plazo 7) y un admin las puede editar', modal.abierto && modal.plazo === '7' && modal.habil, modal);
    await ev(`abaClaElegir('A'); 1`); await pausa(300);
    ok('cambiar la clase pide el porqué', await ev(`!document.getElementById('claMotivoBox').hidden`), '');
    await foto('modal');
    const ancho = await ev(`(function(){var s=document.querySelector('#claOverlay .prog-sheet');return s?s.scrollWidth-s.clientWidth:0;})()`);
    ok('el modal no desborda a lo ancho', ancho <= 1, ancho);
    await ev(`abaClaCerrar(); 1`);

    // Pagos: el plazo de pago (si hoy hay alguna deuda pasada de plazo, se ve).
    await ev(`abaSwitchTab('pagos'); 1`); await pausa(2500);
    const viejas = await ev(`(busqueda.deudas||[]).map(function(d){var c=_abaClaDe(d.n);var v=_abaDeudaVieja(d,c?c.plazoPago:null,new Date(Date.now()-3*3600e3).toISOString().slice(0,10));return v?d.n+': '+v.dias+' días, $'+Math.round(v.monto):null;}).filter(Boolean)`);
    console.log('    deudas pasadas de plazo hoy:', JSON.stringify(viejas));
    const nVis = await ev(`document.querySelectorAll('.deuda-vieja').length`);
    ok('Pagos muestra un aviso por cada deuda pasada de plazo', nVis === viejas.length, { nVis, viejas: viejas.length });
    await ev(`(function(){var e=document.querySelector('.deuda-vieja');if(e)e.scrollIntoView({block:'center'});})()`); await pausa(400);
    await foto('pagos');

    // (1130) Le Unike: cambiada a mano el 3/12 → 8 semanas sin avisos, y el porqué a la vista.
    await ev(`abaSwitchTab('proveedores'); abaClaAbrir('Le Unike'); 1`); await pausa(500);
    const infoLu = await ev(`document.getElementById('claInfo').textContent`);
    ok('Le Unike dice su porqué y hasta cuándo no avisa', /estacional/.test(infoLu) && /No te aviso nada de este proveedor hasta el \d\d\/\d\d/.test(infoLu), infoLu);
    await ev(`abaClaCerrar(); 1`);

    // (1130) El sugerido de Sevuchitas es al ideal (sin guardar nada: solo se pinta).
    await ev(`abaSwitchTab('nuevo'); 1`); await pausa(800);
    await ev(`(function(){var v=document.getElementById('npVendedor');if(![].some.call(v.options,function(o){return o.value==='Tadeo — Stock';})){var o=document.createElement('option');o.value=o.textContent='Tadeo — Stock';v.appendChild(o);}v.value='Tadeo — Stock';var p=document.getElementById('npProv');if(![].some.call(p.options,function(o){return o.value==='Sevuchitas';})){var q=document.createElement('option');q.value=q.textContent='Sevuchitas';p.appendChild(q);}p.value='Sevuchitas';_npPintarProductos('Sevuchitas');return 1;})()`);
    await pausa(1500);
    const sug = await ev(`(function(){var b=document.querySelector('#npProductsList .np-sug-bar, .np-sug-bar');var t=[].map.call(document.querySelectorAll('.np-prod-sug[title]'),function(e){return e.title;});var sin=t.filter(function(x){return !/ideal \\d/.test(x);});return {bar:b?b.innerText:'',titulos:t.length,conIdeal:t.length-sin.length,sin:sin};})()`);
    console.log('    sugerido Sevuchitas:', JSON.stringify(sug));
    ok('el sugerido de Sevuchitas dice que es al ideal', (/Para llegar al ideal/.test(sug.bar) || sug.titulos === 0) && sug.conIdeal === sug.titulos, sug);
    await foto('sugerido');

    // (1130) La ficha de PPM: el ideal se calcula solo, con su cuenta, sin campo para editarlo.
    await ev(`crmOpenProducto('PPM'); 1`);
    let fic = '';
    for (let i = 0; i < 20 && !/Se calcula solo|No pude/.test(fic); i++) { await pausa(500); fic = await ev(`(document.getElementById('pfIdeal')||{}).innerText||''`); }
    ok('la ficha de PPM dice que el ideal se calcula solo y no se edita', /Se calcula solo/.test(fic) && /Home vendió/.test(fic) && !(await ev(`!!document.getElementById('pfIdealIn')`)), fic.slice(0, 200));
    await ev(`(function(){var e=document.getElementById('pfIdeal');if(e)e.scrollIntoView({block:'center'});})()`); await pausa(400);
    await foto('ficha');
    const err = await ev('window.__err||[]');
    ok('sin errores de JS', !err.length, err.slice(0, 5));
  } catch (e) { console.log('ERROR', e.message); mal++; }
  finally { cli.matar(); }
  console.log(mal ? 'FALLAN ' + mal : 'TODO OK');
  process.exit(mal ? 1 : 0);
})();
