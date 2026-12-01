/* DE QUIÉN ES LA LENTITUD (30/11/2026, encargo 4 del Organizador). El robot frenaba de a ratos por tiempos (Cobranza en
   2,45 s contra un tope de 2 s, «la página no contestó en 30 s») y no se sabía si era la máquina que corre el robot, el
   navegador o la base. Medido ese día con los logs del gateway de Supabase (ver la bitácora): en las corridas rojas las
   MISMAS funciones que en las verdes tardan 100 ms tardaron 0,5 a 18 s en la base, porque la API estaba saturada
   (12:29–12:36 una migración trabada; 14:12–14:15 una ráfaga de pantallas pesadas; y siempre, cada escritura del robot
   hacía que cada ERP abierto bajara de nuevo los 1,6 MB de `pedidos_light_pantalla`).

   `medir(ev)` devuelve, en ~1,5 s y sin escribir nada:
     · api: lo que tarda una RPC trivial (`_soy_robot`) ida y vuelta, desde la página del robot (3 veces, la del medio).
       Es el pulso de la base y su pool de conexiones: con la base quieta da 150-400 ms desde la compu de Tadeo.
     · pagina: cuánto se atrasa un setTimeout(0) en la página (el hilo del navegador ocupado).
     · node: cuánto se atrasa un setTimeout(0) en node (el proceso que maneja el robot).
     · cpu: el % de CPU de la máquina entera en ese segundo (Windows no tiene loadavg).
   `veredicto(m)` dice de quién es: 'la base (API saturada)', 'la máquina', 'el navegador' o 'nada raro'.
   `esperarCalma(ev)`: antes del reintento, si la API está saturada o la CPU de la máquina al tope, espera (hasta 90 s)
   a que se calme. */
'use strict';
const os = require('os');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const TOPE_API = 900, TOPE_PAGINA = 300, TOPE_NODE = 200, TOPE_CPU = 90;

function cpuTotales() { return os.cpus().reduce((a, c) => { const t = c.times; a.ocup += t.user + t.nice + t.sys + t.irq; a.tot += t.user + t.nice + t.sys + t.irq + t.idle; return a; }, { ocup: 0, tot: 0 }); }
function lagNode() { return new Promise((r) => { const t0 = Date.now(); setTimeout(() => r(Date.now() - t0), 0); }); }

async function medir(ev) {
  const c0 = cpuTotales(), n0 = await lagNode();
  let api = null, pagina = null;
  try {
    const r = await ev(`(async function(){ var sb=await _sbPermiso(true); if(!sb)return null; var ts=[];
      for(var i=0;i<3;i++){ var t=performance.now(); try{ await fetch(sb.url+'/rest/v1/rpc/_soy_robot',{method:'POST',headers:{apikey:sb.key,Authorization:'Bearer '+sb.token,'Content-Type':'application/json'},body:'{}'}); ts.push(Math.round(performance.now()-t)); }catch(e){ ts.push(99999); } }
      var lp=0; for(var j=0;j<3;j++){ var t1=performance.now(); await new Promise(function(z){setTimeout(z,0);}); lp=Math.max(lp,Math.round(performance.now()-t1)); }
      ts.sort(function(a,b){return a-b;}); return {api:ts[1], pagina:lp}; })()`, 45000);
    if (r) { api = r.api; pagina = r.pagina; }
  } catch (e) { api = 99999; }
  await pausa(300);
  const c1 = cpuTotales(), n1 = await lagNode();
  const cpu = c1.tot > c0.tot ? Math.round(100 * (c1.ocup - c0.ocup) / (c1.tot - c0.tot)) : null;
  return { api, pagina, node: Math.max(n0, n1), cpu, hora: new Date().toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour12: false }) };
}

function veredicto(m) {
  if (!m) return 'sin medir';
  const q = [];
  if (m.api == null || m.api > TOPE_API) q.push('la base (API saturada: ' + (m.api == null ? 'no contestó' : m.api + ' ms') + ')');
  if ((m.cpu || 0) >= TOPE_CPU || m.node > TOPE_NODE) q.push('la máquina (CPU ' + m.cpu + '%, node ' + m.node + ' ms)');
  if (m.pagina > TOPE_PAGINA) q.push('el navegador (hilo ocupado ' + m.pagina + ' ms)');
  return q.length ? q.join(' + ') : 'nada raro';
}

function texto(m) { return m ? 'API ' + m.api + ' ms · página ' + m.pagina + ' ms · node ' + m.node + ' ms · CPU ' + m.cpu + '% (' + m.hora + ')' : ''; }

/* Espera a que la API vuelva a contestar rápido. Devuelve la última medición y cuánto esperó. */
async function esperarCalma(ev, hasta) {
  const t0 = Date.now(); let m = await medir(ev);
  const ahogado = (x) => x && (x.api == null || x.api > TOPE_API || (x.cpu || 0) >= TOPE_CPU);
  while (ahogado(m) && Date.now() - t0 < (hasta || 90000)) { await pausa(5000); m = await medir(ev); }
  return { m, espero: Date.now() - t0 };
}

module.exports = { medir, veredicto, texto, esperarCalma, TOPE_API };
