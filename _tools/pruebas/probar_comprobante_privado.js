/* EL COMPROBANTE ES PRIVADO, PROBADO CONTRA STORAGE DE VERDAD (1102, 8/12/2026).
   SES_REP=<sesión del representante> SES_OTRO=<sesión de otro representante> SES_ADMIN=<sesión admin> CLAVE="Red|2652"
     node _tools/pruebas/probar_comprobante_privado.js
   Las sesiones: `estancias/scripts/migraciones/sesion_prueba.py crear <f> rufo vendedor` (y rama, y tadeo admin).
   Sube UNA imagen chica de prueba como el representante en la carpeta de SU pedido (`PRUEBA-<hora>.jpg`, no la referencia
   ningún aviso), y mide: él la firma; el admin la firma; el otro representante NO la firma ni puede subir en esa carpeta;
   sin sesión tampoco. Al final se borra con la llave de servicio (SB_SERVICE=<archivo con la llave>, opcional: si no está,
   el archivo queda y se dice cuál). */
'use strict';
const fs = require('fs');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const CLAVE = process.env.CLAVE || 'Red|2652';
const carpeta = CLAVE.replace(/[^A-Za-z0-9-]/g, '_');
const tok = (f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return j.access_token || j.access; };
const ruta = (p) => p.split('/').map(encodeURIComponent).join('/');
/* JPEG de 1×1 (el bucket acepta solo image/jpeg) */
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64');
let ok = 0, mal = 0; const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 400))); };
async function subir(t, path) {
  const h = { apikey: PUB, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }; if (t) h.Authorization = 'Bearer ' + t;
  const r = await fetch(SB + '/storage/v1/object/comprobantes/' + ruta(path), { method: 'POST', headers: h, body: JPG });
  return { st: r.status, t: (await r.text()).slice(0, 160) };
}
async function firmar(t, path) {
  const h = { apikey: PUB, 'Content-Type': 'application/json' }; if (t) h.Authorization = 'Bearer ' + t;
  const r = await fetch(SB + '/storage/v1/object/sign/comprobantes/' + ruta(path), { method: 'POST', headers: h, body: JSON.stringify({ expiresIn: 60 }) });
  const j = await r.json().catch(() => null);
  const s = j && (j.signedURL || j.signedUrl);
  let img = 0;
  if (s) { const g = await fetch(SB + '/storage/v1' + (s[0] === '/' ? '' : '/') + s); img = g.status === 200 ? (await g.arrayBuffer()).byteLength : -g.status; }
  return { st: r.status, firmada: !!s, bytes: img, msg: j && (j.message || j.error) };
}
(async () => {
  for (const v of ['SES_REP', 'SES_OTRO', 'SES_ADMIN']) if (!process.env[v]) { console.log('Falta ' + v); process.exit(1); }
  const rep = tok(process.env.SES_REP), otro = tok(process.env.SES_OTRO), adm = tok(process.env.SES_ADMIN);
  const path = carpeta + '/PRUEBA-' + Date.now() + '.jpg';
  console.log('\n=== Comprobante privado · ' + CLAVE + ' · ' + path + ' ===');
  const s1 = await subir(rep, path);
  chk('el representante del pedido SUBE el comprobante en la carpeta de su pedido (' + s1.st + ')', s1.st === 200, s1);
  const f1 = await firmar(rep, path);
  chk('el representante lo VE: firma la URL y baja la imagen (' + f1.bytes + ' bytes)', f1.firmada && f1.bytes === JPG.length, f1);
  const f2 = await firmar(adm, path);
  chk('el admin lo VE (' + f2.bytes + ' bytes)', f2.firmada && f2.bytes === JPG.length, f2);
  const f3 = await firmar(otro, path);
  chk('OTRO representante NO lo ve: Storage no le firma la URL (' + f3.st + ' · «' + f3.msg + '»)', !f3.firmada && f3.st >= 400, f3);
  const s3 = await subir(otro, carpeta + '/PRUEBA-otro-' + Date.now() + '.jpg');
  chk('OTRO representante NO puede subir en esa carpeta (' + s3.st + ')', s3.st === 403 || (s3.st === 400 && /row-level|security|Unauthorized/i.test(s3.t)), s3);
  const s4 = await subir(rep, 'Red_1/PRUEBA-' + Date.now() + '.jpg');
  chk('el representante NO puede subir en la carpeta de un pedido que no es suyo (' + s4.st + ')', s4.st === 403 || (s4.st === 400 && /row-level|security/i.test(s4.t)), s4);
  const f5 = await firmar('', path);
  chk('sin sesión NO lo ve (' + f5.st + ')', !f5.firmada, f5);
  // limpieza
  const svc = process.env.SB_SERVICE && fs.existsSync(process.env.SB_SERVICE) ? fs.readFileSync(process.env.SB_SERVICE, 'utf8').trim() : '';
  if (svc) {
    const r = await fetch(SB + '/storage/v1/object/comprobantes', { method: 'DELETE', headers: { apikey: svc, Authorization: 'Bearer ' + svc, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [path] }) });
    console.log('       limpieza: ' + r.status + ' ' + (await r.text()).slice(0, 120));
  } else console.log('       quedó el archivo de prueba ' + path + ' (sin SB_SERVICE para borrarlo)');
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('  MAL  se cortó: ' + e.message); process.exit(1); });
