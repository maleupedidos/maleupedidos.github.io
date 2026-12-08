/* SESION=<archivo de estancias/scripts/migraciones/sesion_prueba.py> [FOTOS=<dir>] node probar_hist_crm.js <390|1440>  (servidor local en :8080) */
/* La ficha del CRM y Personas con el histórico (8/12/2026, 1098). Sesión real de la base, solo lectura.
   node probar_hist_crm.js <ancho> */
'use strict';
const fs = require('fs'), path = require('path');
const R = __dirname + '/';
const cdp = require(R + 'cdp.js');
const W = Number(process.argv[2] || 1440);
const OUT = process.env.FOTOS || path.join(require('os').tmpdir(), 'fotos_historico'); if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
const ses = JSON.parse(fs.readFileSync(process.env.SESION, 'utf8'));
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const PREP = `try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const cli = await cdp.abrir();
  const ev = async (js) => { let r = await cdp.evaluar(cli, js); try { return typeof r === 'string' ? JSON.parse(r) : r; } catch (e) { return r; } };
  const foto = async (nombre, selector) => {
    const shot = await cli.enviar('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, nombre + '_' + W + '.png'), Buffer.from(shot.data, 'base64'));
  };
  const out = { difs: [] };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: W < 600 ? 844 : 1000, deviceScaleFactor: 1, mobile: W < 600 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: 'http://localhost:8080/app.html' });
    for (let i = 0; i < 120; i++) { try { if (await cdp.evaluar(cli, "typeof go==='function'&&!!window.D")) break; } catch (e) {} await pausa(500); }
    /* 1. Ficha de un cliente con histórico (Carolina Ageitos, 38 pedidos de antes, primera 23/2/2024) */
    await ev("(function(){ try{ go('estancias'); }catch(e){} try{ estSwitch('clientes'); }catch(e){} })()");
    await pausa(6000);
    await ev("crmOpenCliente(encodeURIComponent('1160218834'))");
    let ok = false;
    for (let i = 0; i < 40; i++) { await pausa(500); const t = await ev("(document.getElementById('crmHistBox')||{}).innerText||''"); if (t && t.length > 20) { ok = true; break; } }
    const f = await ev(`JSON.stringify({caja:(document.getElementById('crmHistBox')||{}).innerText,
      primera:[].map.call(document.querySelectorAll('#crmDrawerBody .crm-row'),function(r){return r.innerText;}).filter(function(t){return /Primera compra/.test(t);}),
      frec:[].map.call(document.querySelectorAll('#crmDrawerBody .crm-kpi'),function(r){return r.innerText;}).filter(function(t){return /Frecuencia/.test(t);}),
      abierto:document.getElementById('crmDrawer').classList.contains('on')})`);
    out.ficha = f;
    if (!ok) out.difs.push('la caja del histórico no se pintó');
    if (!/23\/02\/2024/.test(JSON.stringify(f.primera))) out.difs.push('primera compra real no dice 23/02/2024');
    if (!/con el histórico/.test(JSON.stringify(f.frec))) out.difs.push('la frecuencia no dice «con el histórico»');
    await ev("(function(){var b=document.getElementById('crmHistBox');if(b){var d=b.querySelector('details');if(d)d.open=true;b.scrollIntoView();}})()");
    await pausa(400); await foto('ficha');
    /* 2. Personas: el bloque del histórico */
    await ev('crmCloseDrawer()');
    await ev("(function(){ var b=document.getElementById('cliHistBlk'); if(b)b.scrollIntoView(); cliHistAbrir(); })()");
    let n = 0;
    for (let i = 0; i < 30; i++) { await pausa(500); n = await ev("document.querySelectorAll('#cliHistBlk .hog-card').length"); if (n) break; }
    out.histClientes = n;
    out.cabecera = await ev("(document.querySelector('#cliHistBlk .cli-hist-btn')||{}).innerText");
    if (n !== 183) out.difs.push('clientes del histórico: ' + n + ' (esperado 183)');
    /* La lista viva NO tiene a los históricos */
    out.vivoConHist = await ev("(function(){ var l=(window.estClientesSync&&window.estClientesSync())||[]; return l.filter(function(c){ return String(c.key||'').indexOf('hist:')===0; }).length; })()");
    if (out.vivoConHist) out.difs.push('la lista viva trae ' + out.vivoConHist + ' históricos');
    await ev("(function(){ var b=document.getElementById('cliHistBlk'); if(b)b.scrollIntoView(); })()");
    await pausa(300); await foto('personas');
    await ev("cliHistBuscar('honorio')"); await pausa(200);
    await ev("(function(){ var c=document.querySelector('#cliHistBlk .hog-card'); if(c)c.click(); })()");
    for (let i = 0; i < 20; i++) { await pausa(500); const t = await ev("(document.getElementById('crmHistBox')||{}).innerText||''"); if (t && t.length > 20) break; }
    out.fichaHist = await ev("document.getElementById('crmDrawerBody').innerText.slice(0,600)");
    await foto('fichahist');
    out.err = await ev('JSON.stringify(window.__err.slice(0,5))');
    console.log(JSON.stringify(out, null, 1).slice(0, 4000));
    process.exitCode = out.difs.length ? 1 : 0;
  } finally { try { cli.matar(); } catch (e) {} }
})();
