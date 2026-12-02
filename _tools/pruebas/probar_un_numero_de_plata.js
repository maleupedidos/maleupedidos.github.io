/* UN SOLO NÚMERO DE PLATA EN TODO EL ERP (2/12/2026, encargo 10).
   Tadeo vio «noviembre $19.395.399» en Inicio cuando el reporte a GM decía $19.655.380: Inicio contaba Red NETO y el
   libro (Resultados, tablero GM) bruto. Esto abre el ERP como Tadeo (solo lectura, `sbses_guarda.js`), pasa Inicio ›
   Total Maleu al mes pedido CON LA FLECHA (como él) y compara AL PESO:
     · la tarjeta Total Maleu (lo que se lee en pantalla)      = el libro (`_libTraer`, R.ventas)
     · `_rtSumar` (Total Maleu, Ventas retail, Comparar, Plan) = el libro
     · Ventas › la lista del mes (VD, `_vCalcular`)           = el libro
     · la comisión de Red de Inicio (`g.com`)                  = `var_comision_red` del libro
     · el resultado del libro                                  = lo que se espera (ESPERA_NETO)
   y saca una captura de la tarjeta.
     SBSES=<sesion.json> BASE=http://localhost:8150/app.html node _tools/pruebas/probar_un_numero_de_plata.js <token> [AAAA-MM] [ancho]
     ESPERA_VENTAS=19655380.04 ESPERA_NETO=698163.44   (opcionales) */
'use strict';
const fs = require('fs');
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, MES_A, ANCHO_A] = process.argv.slice(2);
const URL = process.env.BASE || process.env.BASE_URL || 'http://localhost:8080/app.html';
const ANCHO = Number(ANCHO_A || 393);
if (!TOKEN) { console.error('falta el token'); process.exit(2); }
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, process.env.USUARIO || 'tadeo');
let ok = 0, mal = 0;
const chk = (c, m, extra) => { if (c === true) { ok++; console.log('  ok  ', m); } else { mal++; console.log('  MAL ', m, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } };
const num = (s) => Number(String(s || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0;

(async () => {
  const hoy = new Date();
  const ant = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const MES = MES_A || (ant.getFullYear() + '-' + String(ant.getMonth() + 1).padStart(2, '0'));
  const [y, m] = MES.split('-').map(Number);
  const pasos = (y - hoy.getFullYear()) * 12 + (m - 1 - hoy.getMonth());
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: 900, deviceScaleFactor: 1, mobile: ANCHO < 700 });
  await cli.enviar('Page.navigate', { url: URL });
  /* Que estén los pedidos COMPLETOS y las ventas: con el adelanto, Total Maleu cuenta una historia cortada. */
  let listo = false;
  for (let i = 0; i < 180 && !listo; i++) {
    await T(1000);
    listo = await evaluar(cli, `(function(){try{return !!(window.D&&D.pedidos&&D.pedidos.length&&(typeof _pedidosCompletos!=='function'||_pedidosCompletos())&&document.getElementById('hRetail')&&document.getElementById('hRetail').innerText.length>20);}catch(e){return false}})()`).catch(() => false);
  }
  chk(listo, 'el ERP cargó los pedidos completos y pintó Total Maleu');
  await evaluar(cli, `(function(){try{if(typeof loadVentas==='function')loadVentas();}catch(e){}})()`);
  for (let i = 0; i < 90; i++) { await T(1000); if (await evaluar(cli, `!!(typeof VD!=='undefined'&&VD&&VD.length)`).catch(() => false)) break; }
  /* La flecha, como Tadeo: el botón que llama a mtMover. */
  for (let k = 0; k < Math.abs(pasos); k++) {
    const toco = await evaluar(cli, `(function(){var b=[].slice.call(document.querySelectorAll('#hRetail [onclick]')).filter(function(x){return /mtMover\\(${pasos < 0 ? '-1' : '1'}\\)/.test(x.getAttribute('onclick'));})[0];if(!b)return false;b.click();return true;})()`);
    chk(toco, 'toqué la flecha de Total Maleu (' + (k + 1) + '/' + Math.abs(pasos) + ')');
    await T(400);
  }
  const r = await evaluar(cli, `(async function(){
    var y=${y},m=${m},d=y+'-'+String(m).padStart(2,'0')+'-01',h=y+'-'+String(m).padStart(2,'0')+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0');
    var box=document.getElementById('hRetail'), k=box&&box.querySelector('.mt-kv');
    var g=_rtSumar(d,h);
    var LB=await _libTraer('${MES}',true), L=(LB&&LB.L)||{}, R=L.R||{}, com=0;
    (L.cuentas||[]).forEach(function(c){ if(c&&c.c==='var_comision_red')com+=Number(c.v)||0; });
    var lv=(_vCalcular({d:d,h:h}).lista||[]), vSum=lv.reduce(function(a,v){return a+(+v.$||0);},0);
    var redV=lv.filter(function(v){return v.canal==='Red';});
    return {titulo:(box&&box.querySelector('.mt-t')?box.querySelector('.mt-t').innerText:''),sub:(box?box.innerText.split('\\n').slice(0,4).join(' | '):''),
      tarjeta:(k?k.innerText:''),kvs:(box?[].map.call(box.querySelectorAll('.mt-kv'),function(x){return x.innerText;}):[]),libMb:Number(R.mb)||0,libCmv:Number(R.cmv)||0,libDif:Number(R.dif)||0,difTxt:(box&&box.querySelector('.mt-k:nth-child(3) .mt-pend')?box.querySelector('.mt-k:nth-child(3) .mt-pend').innerText:''),rol:(window.SESSION&&SESSION.rol)||'',rt:g.tot.f+g.cat.f,rtCom:g.com,redF:g.red.f,
      libVentas:Number(R.ventas)||0,libNeto:Number(R.neto)||0,libCom:com,ventasLista:vSum,
      redFilas:redV.length,redSinNeto:redV.filter(function(v){return v.neto==null;}).length,
      err:(window.__err||[]).slice(0,3),bloq:(window.__bloqueados||[]).length,bloqQue:(window.__bloqueados||[]).slice(0,3).map(function(x){return String(x).slice(0,140);})};
  })()`);
  console.log(JSON.stringify(r, null, 1));
  const EV = Number(process.env.ESPERA_VENTAS || r.libVentas), EN = process.env.ESPERA_NETO ? Number(process.env.ESPERA_NETO) : null;
  chk(Math.abs(r.libVentas - EV) < 0.01, 'el libro de ' + MES + ' vende ' + EV, r.libVentas);
  if (EN !== null) chk(Math.abs(r.libNeto - EN) < 0.01, 'el resultado del libro de ' + MES + ' es ' + EN, r.libNeto);
  chk(Math.abs(r.rt - r.libVentas) <= 1, 'Total Maleu (_rtSumar, con catering) = el libro', { inicio: r.rt, libro: r.libVentas });
  chk(Math.abs(num(r.tarjeta) - Math.round(r.libVentas)) <= 1, 'la TARJETA de Total Maleu dice lo del libro', { tarjeta: r.tarjeta, libro: Math.round(r.libVentas) });
  /* (2/12/2026) El costo y el margen bruto de la tarjeta = los del libro (Resultados resta las diferencias de inventario). */
  const kv = (i) => num(String((r.kvs || [])[i] || '').split(' ')[0]);
  chk(Math.abs(kv(1) - Math.round(-r.libCmv)) <= 1, 'la TARJETA: Costo = el costo de la mercadería del libro', { tarjeta: r.kvs && r.kvs[1], libro: Math.round(-r.libCmv) });
  chk(Math.abs(kv(2) - Math.round(r.libMb)) <= 1, 'la TARJETA: Margen bruto = el del libro', { tarjeta: r.kvs && r.kvs[2], libro: Math.round(r.libMb) });
  if (Math.round(r.libDif) !== 0) chk(/diferencias de inventario/.test(r.difTxt) && num(r.difTxt) === Math.abs(Math.round(r.libDif)), 'la TARJETA dice cuánto de diferencias de inventario incluye el margen', { txt: r.difTxt, dif: r.libDif });
  chk(Math.abs(r.ventasLista - r.libVentas) <= 1, 'Ventas › la lista del mes = el libro', { ventas: r.ventasLista, libro: r.libVentas });
  chk(Math.abs(r.rtCom + r.libCom) <= 1, 'la comisión de Red de Inicio = la del libro', { inicio: r.rtCom, libro: r.libCom });
  chk(r.redFilas > 0 && r.redSinNeto === 0, 'cada venta de Red de VD trae su neto (la 992 llegó)', { filas: r.redFilas, sinNeto: r.redSinNeto });
  console.log('  (la guarda cortó ' + r.bloq + ' escritura/s: ' + JSON.stringify(r.bloqQue) + ')');
  /* La captura de la tarjeta. */
  try {
    /* La pantalla como la ve él, con la tarjeta arriba (el clip con getBoundingClientRect mezclaba ventana y página). */
    await evaluar(cli, `(function(){var b=document.getElementById('hRetail');b.scrollIntoView({block:'start'});})()`);
    await T(500);
    const shot = await cli.enviar('Page.captureScreenshot', { format: 'png' });
    const f = (process.env.CAPTURAS || '.') + '/total_maleu_' + MES + '_' + ANCHO + '.png';
    fs.writeFileSync(f, Buffer.from(shot.data, 'base64'));
    console.log('  captura:', f);
  } catch (e) { console.log('  (sin captura: ' + e.message + ')'); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
