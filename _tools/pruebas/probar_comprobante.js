/* EL COMPROBANTE DE LA TRANSFERENCIA, CON TOQUES REALES (1102, 8/12/2026, regla de Lucas).
   QUIEN=rep  SBSES=<sesión de rufo>  [USU=rufo] [NOMBRE="Rufino Ardanaz"] node _tools/pruebas/probar_comprobante.js [390|1440]
   QUIEN=admin SBSES=<sesión de tadeo> [N=2652]                                node _tools/pruebas/probar_comprobante.js [390|1440]
   BASE=http://localhost:8167 por defecto. Las sesiones: `estancias/scripts/migraciones/sesion_prueba.py crear <f> rufo vendedor`.
   SOLO LECTURA (sbses_guarda): la subida al bucket y la directa salen cortadas; se lee el cuerpo ENTERO de cada una en
   window.__cuerpos. Para «Ver comprobante» se sube antes, desde acá y con la sesión de rufo, UNA imagen de prueba real
   (`Red_<n>/PRUEBA-<hora>.jpg`) que se borra al final con SB_SERVICE (archivo con la llave de servicio).
   Lo que marcó el representante se inyecta en la respuesta de red_efectivo_pantalla (como probar_cobro_red_unico.js).
   Representante (Mi Portal › Hoy): «Le transfirió a Maleu» NO avisa todavía: abre «Adjuntar comprobante» y «Avisar sin
   comprobante» (≥ 40 px, nada encima, entran); «Adjuntar» abre la galería (file chooser) y con la foto sube a
   comprobantes/Red_<n>/… y manda redTrAvisar con ESE comprobante; «Avisar sin comprobante» manda redTrAvisar sin él;
   avisado sin comprobante muestra «Sumar comprobante»; con comprobante, «Ver comprobante» abre la imagen.
   Admin (Cobranza): la tarjeta dice «Adjuntó el comprobante» y «Ver comprobante» abre la imagen; sin comprobante, no hay botón. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const W = Number(process.argv[2] || 390), movil = W < 800;
const BASE = process.env.BASE || 'http://localhost:8167';
const QUIEN = process.env.QUIEN || 'rep';
const USU = process.env.USU || (QUIEN === 'admin' ? 'tadeo' : 'rufo'), NOMBRE = process.env.NOMBRE || 'Rufino Ardanaz';
const OUT = process.env.OUT || os.tmpdir();
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); };
const ruta = (p) => p.split('/').map(encodeURIComponent).join('/');

/* Envuelve el fetch YA guardado: anota el cuerpo entero de lo del comprobante y del aviso, e inyecta `window.__iny`
   ({n, comp}) como aviso de Rufino en cada respuesta de red_efectivo_pantalla. */
const ESPIA = `;(function(){var f=window.fetch;window.__cuerpos=[];window.__iny=null;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
  if(/comprobantes|red_aviso_tr_directo/.test(s)){var b=x&&x.body;window.__cuerpos.push(m+' '+s.replace(/^https?:\\/\\/[^/]+/,'')+' '+(typeof b==='string'?b:(b&&b.size!=null?'[blob '+b.size+' '+(b.type||'')+']':'')));}
  var pr=f.apply(this,arguments);
  if(!window.__iny||!/rpc\\/red_efectivo_pantalla/.test(s))return pr;
  return pr.then(function(r){return r.clone().json().then(function(d){var i=window.__iny;if(!i||!d)return r;var k=String(i.n);
    Object.keys(d.avisosTr||{}).forEach(function(rp){var a=d.avisosTr[rp];a.pedidos=(a.pedidos||[]).filter(function(q){return String(q.n).trim()!==k;});});
    d.avisosTr=d.avisosTr||{};(d.avisosTr[${JSON.stringify(NOMBRE)}]=d.avisosTr[${JSON.stringify(NOMBRE)}]||{total:0,pedidos:[]}).pedidos.push({n:k,clave:'Red|'+k,monto:1,at:'08/12 10:00',por:${JSON.stringify(NOMBRE)},comp:i.comp||null});
    return new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}});});});};})();`;

(async () => {
  if (!process.env.SBSES) { console.log('Falta SBSES'); process.exit(1); }
  const tokRep = JSON.parse(fs.readFileSync(process.env.SES_REP || process.env.SBSES, 'utf8')).access_token;
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  let prueba = '';
  const eventos = []; cli.escuchar((m, p) => { if (m === 'Page.fileChooserOpened') eventos.push(p); });
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable'); await cli.enviar('DOM.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: movil ? 844 : 900, deviceScaleFactor: movil ? 2 : 1, mobile: movil });
    if (movil) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    let src;
    if (QUIEN === 'admin') {
      src = prep('x', sbses(process.env.SBSES, USU) + ESPIA + ';window.confirm=function(){return true;};window.alert=function(){};');
    } else {
      process.env.PREP_SESION = JSON.stringify({ usuario: USU, rol: 'vendedor', nombre: NOMBRE, ts: Date.now(), tabs: ['miportal'] });
      const red = JSON.stringify({ ok: true, nombre: NOMBRE, usuario: USU, wa: '', aliasMp: '', comision: 17, barrios: [], partido: '', localidad: '' });
      src = prep('prueba') + sbses(process.env.SBSES, USU) + ESPIA
        + `;try{localStorage.setItem('maleu_red_session',${JSON.stringify(red)});}catch(e){}`
        + ';window.__conf=[];window.confirm=function(m){window.__conf.push(String(m));return true;};window.alert=function(){};window.prompt=function(){return null;};';
    }
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: src });
    await cli.enviar('Page.setInterceptFileChooserDialog', { enabled: true });
    console.log('\n=== Comprobante · ' + (QUIEN === 'admin' ? 'Tadeo en Cobranza' : NOMBRE + ' en Mi Portal') + ' · ' + W + ' px ===');
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    const medir = async (sel) => JSON.parse(await ev(`(function(){var b=${sel};if(!b)return 'null';b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return JSON.stringify({x:q.left+q.width/2,y:q.top+q.height/2,w:Math.round(q.width),h:Math.round(q.height),l:q.left,r:q.right,
      arriba:!!(e&&(e===b||b.contains(e))),dis:!!b.disabled});})()`));
    const tocar = async (sel) => {
      const r = await medir(sel); if (!r) return null;
      if (movil) { await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] }); await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else { await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); }
      await pausa(900); return r;
    };
    const esperar = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch (e) {} await pausa(300); } return false; };
    const visor = async () => {
      await esperar(`(function(){var i=document.querySelector('#compVisor img');return !!(i&&i.complete&&i.naturalWidth>0)||/No se pudo/.test((document.getElementById('compVisorCuerpo')||{}).textContent||'');})()`, 15000);
      return JSON.parse(await ev(`(function(){var v=document.getElementById('compVisor'),i=v&&v.querySelector('img');return JSON.stringify({vis:!!(v&&v.style.display!=='none'&&v.getClientRects().length),
        img:!!(i&&i.naturalWidth>0),txt:(document.getElementById('compVisorCuerpo')||{}).textContent||'',tit:(document.getElementById('compVisorTit')||{}).textContent||''});})()`));
    };
    const cerrarVisor = async () => { const c = await tocar(`document.getElementById('compVisorCerrar')`); await pausa(300);
      return { c, cerrado: await ev(`(function(){var v=document.getElementById('compVisor');return !v||v.style.display==='none';})()`) }; };
    const subirPrueba = async (n) => {
      const p = 'Red_' + n + '/PRUEBA-' + Date.now() + '.jpg';
      const r = await fetch(SB + '/storage/v1/object/comprobantes/' + ruta(p), { method: 'POST', headers: { apikey: PUB, Authorization: 'Bearer ' + tokRep, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: PNG });
      if (r.status !== 200) throw new Error('no pude subir la imagen de prueba (' + r.status + ' ' + (await r.text()).slice(0, 120) + ')');
      return p;
    };

    if (QUIEN !== 'admin') {
      for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
      await pausa(3000);
      try { await ev(`go('miportal'); 1`); } catch (e) {}
      try { await ev(`setMainTab('hoy'); 1`); } catch (e) {}
      const hay = await esperar(`!!document.querySelector('#pg-miportal #cb-card .cb-fila .cb-bt')`, 60000);
      chk('Mi Portal › Hoy muestra pedidos sin cobrar con botones', hay);
      if (!hay) throw new Error('sin filas');
      const n = await ev(`(function(){var f=Array.from(document.querySelectorAll('#pg-miportal #cb-card .cb-fila')).find(function(f){return Array.from(f.querySelectorAll('button')).some(function(b){return /Le transfirió a Maleu|Me dijo que transfirió/.test(b.textContent);});});return f?f.getAttribute('data-n'):'';})()`);
      chk('hay un pedido con «Le transfirió a Maleu» (#' + n + ')', !!n);
      const FILA = `document.querySelector('#pg-miportal #cb-card .cb-fila[data-n="${n}"]')`;
      const BT = (re) => `(function(){var f=${FILA};return f&&Array.from(f.querySelectorAll('button,label')).find(function(b){return ${re}.test(b.textContent.trim());});})()`;
      const cuerpos = () => ev(`window.__cuerpos.slice()`);
      const limpiar = () => ev(`window.__cuerpos.length=0;window.__bloqueados.length=0;1`);
      // A. el primer toque no avisa: abre las dos opciones
      await limpiar();
      await tocar(BT(/^(Le transfirió a Maleu|Me dijo que transfirió)$/));
      let c = await cuerpos();
      chk('«Le transfirió a Maleu» todavía no avisa (no salió nada a la base)', !c.some(x => /red_aviso_tr_directo/.test(x)), c);
      const rA = await medir(BT(/^Adjuntar comprobante$/)), rS = await medir(BT(/^Avisar sin comprobante$/));
      chk('abre «Adjuntar comprobante» (' + (rA ? rA.w + '×' + rA.h : '—') + ') · ≥ 40 px, nada encima, entra en ' + W, !!rA && rA.h >= 40 && rA.arriba && rA.l >= 0 && rA.r <= W, rA);
      chk('y «Avisar sin comprobante» (' + (rS ? rS.w + '×' + rS.h : '—') + ') · ≥ 40 px, nada encima, entra', !!rS && rS.h >= 40 && rS.arriba && rS.l >= 0 && rS.r <= W, rS);
      const txt1 = await ev(`(${FILA}||{}).innerText||''`);
      chk('la fila explica para qué («¿Te mandó el comprobante?»)', /Te mandó el comprobante/.test(txt1), txt1.slice(0, 200));
      if (OUT) { const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, 'comprobante_rep_opciones_' + W + '.png'); fs.writeFileSync(f, Buffer.from(a.data, 'base64')); console.log('       ' + f); }
      // B. Adjuntar → galería → foto → sube y avisa CON el comprobante
      const fotoArch = path.join(OUT, 'comprobante_prueba.png'); fs.writeFileSync(fotoArch, PNG);
      eventos.length = 0;
      await tocar(BT(/^Adjuntar comprobante$/));
      for (let i = 0; i < 20 && !eventos.length; i++) await pausa(200);
      chk('«Adjuntar comprobante» abre la galería (el selector de archivos del sistema)', eventos.length === 1, eventos);
      if (eventos.length) {
        await cli.enviar('DOM.setFileInputFiles', { files: [fotoArch], backendNodeId: eventos[0].backendNodeId });
        await esperar(`window.__cuerpos.some(function(x){return /red_aviso_tr_directo/.test(x);})`, 15000);
        c = await cuerpos();
        const sube = c.find(x => /^POST \/storage\/v1\/object\/comprobantes\//.test(x)) || '';
        const pth = (/comprobantes\/([^ ]+)/.exec(sube) || [])[1] || '';
        chk('sube la foto a comprobantes/Red_' + n + '/… como JPEG (' + sube.replace(/^POST /, '').slice(0, 90) + ')', new RegExp('^Red_' + n + '/\\d+\\.jpg$').test(decodeURIComponent(pth)) && /\[blob [1-9]\d* image\/jpeg\]/.test(sube), c);
        const av = c.find(x => /red_aviso_tr_directo/.test(x)) || '';
        chk('y avisa redTrAvisar del #' + n + ' CON ese comprobante', /"action":"redTrAvisar"/.test(av) && av.indexOf('"n":"' + n + '"') >= 0 && av.indexOf('"comprobante":"' + decodeURIComponent(pth) + '"') >= 0, av);
      }
      await pausa(2500);
      // C. Avisar sin comprobante
      await limpiar();
      await tocar(BT(/^(Le transfirió a Maleu|Me dijo que transfirió)$/));
      await tocar(BT(/^Avisar sin comprobante$/));
      await esperar(`window.__cuerpos.some(function(x){return /red_aviso_tr_directo/.test(x);})`, 8000);
      c = await cuerpos();
      const av2 = c.find(x => /red_aviso_tr_directo/.test(x)) || '';
      chk('«Avisar sin comprobante» manda redTrAvisar del #' + n + ' sin comprobante y sin subir nada', /"action":"redTrAvisar"/.test(av2) && av2.indexOf('"n":"' + n + '"') >= 0 && !/comprobante/.test(av2) && !c.some(x => /storage/.test(x)), c);
      await pausa(2500);
      // D. Avisado sin comprobante: «Sumar comprobante»
      await ev(`window.__iny={n:${JSON.stringify(n)},comp:null};_redEfLeer(true).then(_redCobRepintar);1`);
      await esperar(`/Avisaste que transfirió/.test((${FILA}||{}).innerText||'')`, 15000);
      const rSu = await medir(BT(/^Sumar comprobante$/));
      chk('avisado sin comprobante: «Sumar comprobante» (' + (rSu ? rSu.w + '×' + rSu.h : '—') + ') ≥ 40 px, nada encima', !!rSu && rSu.h >= 40 && rSu.arriba && rSu.r <= W, rSu);
      // E. Avisado con comprobante (una imagen real del bucket, subida como rufo): «Ver comprobante» la abre
      prueba = await subirPrueba(n);
      await ev(`window.__iny={n:${JSON.stringify(n)},comp:${JSON.stringify(prueba)}};_redEfLeer(true).then(_redCobRepintar);1`);
      await esperar(`/con el comprobante/.test((${FILA}||{}).innerText||'')`, 15000);
      const txtE = await ev(`(${FILA}||{}).innerText||''`);
      chk('la fila dice «Avisaste que transfirió, con el comprobante»', /Avisaste que transfirió, con el comprobante/.test(txtE), txtE.slice(0, 200));
      const rV = await tocar(BT(/^Ver comprobante$/));
      chk('«Ver comprobante» (' + (rV ? rV.w + '×' + rV.h : '—') + ') ≥ 40 px, nada encima', !!rV && rV.h >= 40 && rV.arriba, rV);
      const vi = await visor();
      chk(NOMBRE.split(' ')[0] + ' ve SU comprobante: el visor muestra la imagen («' + vi.tit + '»)', vi.vis && vi.img, vi);
      if (OUT) { const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, 'comprobante_rep_visor_' + W + '.png'); fs.writeFileSync(f, Buffer.from(a.data, 'base64')); console.log('       ' + f); }
      const cv = await cerrarVisor();
      chk('«Cerrar» cierra el visor', cv.cerrado, cv);
      await ev(`window.__iny=null;1`);
      chk('sin scroll de costado', await ev(`document.documentElement.scrollWidth<=innerWidth+1`));
    } else {
      if (!await esperar(`typeof go==='function'&&document.documentElement.classList.contains('listo')`, 120000)) throw new Error('el ERP no arrancó');
      await ev(`go('cobranza')`);
      if (!await esperar(`typeof _rutCVLista==='function'&&_rutCVLista().length>0`, 90000)) throw new Error('Cobranza no trajo clientes de Red');
      await pausa(2500);
      const N = process.env.N || '';
      const x = JSON.parse(await ev(`(function(){var l=_rutCVLista().filter(function(y){return y.p.ep!=='Cobrado'&&String(y.v.nombre||'')===${JSON.stringify(NOMBRE)}&&${N ? `String(y.p.n)===${JSON.stringify(N)}` : 'true'};});var y=l[0];
        return JSON.stringify(y?{k:y.k,n:String(y.p.n),c:y.p.c}:null);})()`));
      chk('Cobranza trae un cliente de ' + NOMBRE + ' sin cobrar' + (x ? ' (#' + x.n + ' · ' + x.c + ')' : ''), !!x);
      if (!x) throw new Error('sin pedido');
      const CARD = `document.querySelector('.cobro-red-cli[data-cv="${x.k}"]')`;
      const recargar = async (comp) => {
        await ev(`window.__iny={n:${JSON.stringify(x.n)},comp:${JSON.stringify(comp)}};_rutEnManoCargar().then(function(ok){var el=document.getElementById('cobrosContent');if(el)el.__sig=null;if(typeof renderCobrosFromServer==='function')renderCobrosFromServer();});1`);
        await esperar(`(function(){var c=${CARD};return !!c&&/le transfirió a Maleu/.test(c.textContent)&&${comp ? '/Adjuntó el comprobante/' : '/Galicia/'}.test(c.textContent);})()`, 20000);
        await ev(`(function(){var c=${CARD};for(var d=c&&c.parentNode;d&&d.tagName;d=d.parentNode){if(d.tagName==='DETAILS'&&!d.open)d.open=true;}return 1;})()`);
        return ev(`(${CARD}||{}).textContent||''`);
      };
      // sin comprobante: como siempre, sin botón
      const t0 = await recargar(null);
      chk('avisado SIN comprobante: «Falta verlo en Galicia» y no hay «Ver comprobante»', /Falta verlo en Galicia|buscalo en Galicia/.test(t0) && !/Ver comprobante/.test(t0), t0.replace(/\s+/g, ' ').slice(0, 300));
      // con comprobante real
      prueba = await subirPrueba(x.n);
      const t1 = await recargar(prueba);
      chk('avisado CON comprobante: «Adjuntó el comprobante: miralo y, si está bien, tocá «Ya le transfirió a Maleu»»', /Adjuntó el comprobante: miralo/.test(t1), t1.replace(/\s+/g, ' ').slice(0, 300));
      const VER = `(function(){var c=${CARD};return c&&c.querySelector('.cobro-comp-ver');})()`;
      const rV = await tocar(VER);
      chk('«Ver comprobante» (' + (rV ? rV.w + '×' + rV.h : '—') + ') ≥ 40 px, nada encima, entra en ' + W, !!rV && rV.h >= 40 && rV.arriba && rV.l >= 0 && rV.r <= W, rV);
      const vi = await visor();
      chk('Tadeo ve el comprobante de un pedido de ' + NOMBRE.split(' ')[0] + ': el visor muestra la imagen («' + vi.tit + '»)', vi.vis && vi.img, vi);
      if (OUT) { const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, 'comprobante_admin_visor_' + W + '.png'); fs.writeFileSync(f, Buffer.from(a.data, 'base64')); console.log('       ' + f); }
      const cv = await cerrarVisor();
      chk('«Cerrar» cierra el visor y la tarjeta sigue ahí', cv.cerrado && await ev(`!!${CARD}`), cv);
      const yaBt = await medir(`(function(){var c=${CARD};return c&&Array.from(c.querySelectorAll('button')).find(function(b){return /Ya (le )?transfiri/.test(b.textContent);});})()`);
      chk('«Ya le transfirió a Maleu» sigue a mano para confirmar', !!yaBt && yaBt.arriba, yaBt);
      if (OUT) { await ev(`(${CARD}).scrollIntoView({block:'center'});1`); await pausa(300); const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, 'comprobante_admin_tarjeta_' + W + '.png'); fs.writeFileSync(f, Buffer.from(a.data, 'base64')); console.log('       ' + f); }
      await ev(`window.__iny=null;1`);
      chk('sin scroll de costado', await ev(`document.documentElement.scrollWidth<=innerWidth+1`));
    }
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  if (prueba) {
    const svc = process.env.SB_SERVICE && fs.existsSync(process.env.SB_SERVICE) ? fs.readFileSync(process.env.SB_SERVICE, 'utf8').trim() : '';
    if (svc) { const r = await fetch(SB + '/storage/v1/object/comprobantes', { method: 'DELETE', headers: { apikey: svc, Authorization: 'Bearer ' + svc, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [prueba] }) }); console.log('       borrada la imagen de prueba: ' + r.status); }
    else console.log('       quedó la imagen de prueba ' + prueba + ' (sin SB_SERVICE)');
  }
  try { cli.matar(); } catch (e) {}
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})();
