#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  deploy.sh — publica las PWAs (GitHub Pages) con los chequeos que faltaban.
#
#  Uso:  ./deploy.sh "que cambiaste"
#
#  El ERP se publica en /app.html — lo genera _tools/build.js a partir de
#  _src/panel.src.html + ruta.html + red.html + busqueda.html.
#
#  Existe porque este repo NO tenia red de contencion, a diferencia de
#  estancias/. Dos formas de romperlo en silencio, ambas ya pasadas:
#    · Otra sesion de Claude pushea y esta trabaja sobre una copia vieja.
#    · Se toca un .html y no se sube el CACHE_NAME del service worker: el push
#      sale "OK" y el celular sigue mostrando la version anterior. (20/08/2026)
#  El push a GitHub ES la publicacion: si algo sale mal, sale mal en produccion.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")"

MSG="${1:-}"
if [ -z "$MSG" ]; then echo "Falta el mensaje.  Uso: ./deploy.sh \"que cambiaste\"" >&2; exit 1; fi

RED=$'\e[31m'; GRN=$'\e[32m'; YEL=$'\e[33m'; RST=$'\e[0m'
fallar(){ echo "${RED}✖ $1${RST}" >&2; exit 1; }

# ── 0. Generar panel.html ────────────────────────────────────────────────────
#  app.html NO se edita: se arma con _tools/build.js a partir de
#  _src/panel.src.html + ruta.html + red.html + busqueda.html. Se regenera
#  SIEMPRE, asi es imposible publicar un ERP viejo despues de tocar una sub-app.
echo "→ [0/8] Armando app.html…"
[ -d node_modules ] || { echo "    faltan dependencias, instalando…"; npm install --no-audit --no-fund >/dev/null; }
node _tools/build.js | sed 's/^/    /' || fallar "El build no compilo — no se publica nada."
# El motor de las jugadas (164): las reglas de Code.js, copiadas. Se regenera SIEMPRE, igual que
# app.html: si Code.js cambio una regla, CRM > Hoy desde la base la tiene que tener.
node _tools/copiar_motor.js ../estancias | sed 's/^/    /'
node _tools/copiar_motor.js --chequear ../estancias >/dev/null 2>&1 || fallar "No pude copiar el motor de las jugadas de ../estancias — no se publica nada."
# (2/12/2026, 995) La tab Flujos (flujos.html) sale de la app local ../flujos. Si la app cambió y nadie la volvió a armar,
# AVISA (no frena: una urgencia no tiene por qué esperar a la pantalla de flujos). Se arma con: node _tools/flujos_armar.js
if [ -f ../flujos/public/index.html ] && ! node _tools/flujos_armar.js --chequear >/dev/null 2>&1; then
  echo "${YEL:-}    AVISO: flujos.html quedó atrás de la app local de flujos (../flujos). Corré: node _tools/flujos_armar.js${RST:-}"
fi

# ── 1. Rama y sincronia con origin ───────────────────────────────────────────
echo "→ [1/8] Sincronia con origin…"
BR="$(git rev-parse --abbrev-ref HEAD)"
[ "$BR" = "main" ] || fallar "Estas en la rama '$BR', no en main."
git fetch -q origin main
DETRAS="$(git rev-list --count HEAD..origin/main)"
if [ "$DETRAS" -gt 0 ]; then
  echo "${YEL}Tu copia esta $DETRAS commit(s) DETRAS de origin/main:${RST}"
  git log --oneline HEAD..origin/main | sed 's/^/    /'
  echo "  Otra sesion publico y vos no lo tenes. Traelo antes de seguir:"
  echo "     git pull --rebase origin main"
  fallar "Publicar ahora seria trabajar sobre una base vieja."
fi
echo "  OK: al dia con origin/main."

# ── 2. Que haya algo que publicar ────────────────────────────────────────────
echo "→ [2/8] Cambios a publicar…"
# (6/11/2026) Tambien lo commiteado y todavia no pusheado: un arreglo commiteado antes del deploy salia sin subir el
# CACHE_NAME (y sin chequear su sintaxis), y los celulares no se enteraban de la version nueva. Paso con la v955.
CAMBIOS="$( { git status --porcelain -- '*.html' '*.js' '*.json' '*.css' | awk '{print $NF}'; git diff --name-only origin/main..HEAD -- '*.html' '*.js' '*.json' '*.css'; } | sort -u)"
if [ -z "$CAMBIOS" ] && [ "$(git rev-list --count origin/main..HEAD)" -eq 0 ]; then
  fallar "No hay nada modificado ni ningun commit pendiente de push."
fi
[ -n "$CAMBIOS" ] && echo "$CAMBIOS" | sed 's/^/    /' || echo "    (solo commits ya hechos, pendientes de push)"

# ── 3. Sintaxis de los HTML tocados ──────────────────────────────────────────
echo "→ [3/8] Sintaxis…"
HTMLS="$(echo "${CAMBIOS:-}" | grep -E '\.html$' || true)"
if [ -n "$HTMLS" ]; then
  while IFS= read -r f; do
    [ -f "$f" ] || continue
    OUT="$(node _tools/checkjs.js "$f")"
    echo "    $OUT"
    case "$OUT" in FALLO*) fallar "JS roto en $f — no se publica.";; esac
  done <<< "$HTMLS"
else
  echo "    (ningun .html modificado)"
fi

# ── 3b. Botones muertos ──────────────────────────────────────────────────────
#  La sintaxis puede estar perfecta y el boton no hacer NADA: un onclick que
#  llama a una funcion que el fusionador renombro. No tira error, no aparece en
#  la consola. Fueron 311 botones y me entere semanas despues. (25/08/2026)
# (26/11/2026) Un logout de Supabase sin scope=local cierra la sesión en TODOS los aparatos del usuario (12/11: a Lou).
node _tools/sin_logout_global.js >/dev/null || { node _tools/sin_logout_global.js; fallar "Hay un logout global de Supabase — no se publica."; }
echo "→ [3b/8] Botones muertos…"
if [ -n "$HTMLS" ]; then
  node _tools/verificar.js | sed 's/^/    /' || fallar "Hay botones que no hacen nada — no se publica."
else
  echo "    (ningun .html modificado)"
fi
# ── 3b'. El alias que ve el cliente (21/11/2026) ──────────────────────────────
#  Salió «maleump» a una clienta: cada pantalla armaba el alias de su lista de cuentas y caía a `def`. Una sola fuente
#  (aliasClienteLista → tienda_cuentas). Esto corta si algún texto al cliente vuelve a armarlo de otro lado.
echo "→ Alias al cliente…"
node _tools/verificar_alias.js | sed 's/^/    /'
[ "${PIPESTATUS[0]}" = "0" ] || fallar "Un texto al cliente puede salir con un alias que no es «Para clientes» — no se publica."

# ── 3c. Que arranque de verdad ───────────────────────────────────────────────
echo "→ Login exclusivamente en Supabase…"
node _tools/pruebas/probar_login_solo_base.js || fallar "El login volvió a depender de Apps Script."
echo "→ Apps Script apagado: nada del ERP sale a script.google.com…"
node _tools/pruebas/probar_apps_apagado.js >/dev/null 2>&1 || fallar "El ERP volvió a mandar algo a Apps Script — corré: node _tools/pruebas/probar_apps_apagado.js"
node _tools/pruebas/probar_envio_cargar.js >/dev/null 2>&1 || fallar "Cargar el envío de Red se rompió — corré: node _tools/pruebas/probar_envio_cargar.js"

echo "→ Sincronizacion operativa (sin red ni escrituras reales)…"
node _tools/probar-autopedido-vivo.js || fallar "Fallo la disponibilidad en autopedido."
node _tools/probar-sync-operativo.js | sed 's/^/    /' || fallar "Fallo la sincronizacion operativa — no se publica."
node _tools/probar-representantes-operativo.js | sed 's/^/    /' || fallar "Fallo el armado o los cobros de representantes — no se publica."

#  `node --check` dice que el JS parsea, no que la app arranca. Ya rompi Ruta y
#  Abastecimiento pasando el chequeo de sintaxis. (19/08/2026)
#  Abre el ERP en un Chrome headless y prueba las tres sub-apps. Tarda ~1 min.
#  Si alguna vez hay que saltarlo por una urgencia:  SIN_HUMO=1 ./deploy.sh "…"
echo "→ [3c/8] Arranca en un navegador de verdad…"
if [ -n "${SIN_HUMO:-}" ]; then
  echo "${YEL}    SALTEADO a mano (SIN_HUMO=1). Abri el ERP y miralo vos.${RST}"
elif [ -n "$HTMLS" ]; then
  node _tools/humo.js | sed 's/^/    /' || fallar "El ERP no arranca limpio — no se publica."
else
  echo "    (ningun .html modificado)"
fi

# ── 3c2. El robot de pruebas, sobre lo que se va a publicar (4/11/2026) ─────
#  Entra con el usuario robot por la base, recorre las pantallas en modo ensayo
#  (nada sale a Apps Script) y, con las entidades PRUEBA, escribe y deshace.
#  Prueba el app.html local (ROBOT_LOCAL) contra el backend y la base de verdad.
#  El resultado del deploy no se guarda (el aviso de las 8 es el de la noche).
#  Urgencia: SIN_ROBOT=1 ./deploy.sh "…"
echo "→ [3c2/8] El robot de pruebas…"
if [ -n "${SIN_ROBOT:-}" ] || [ -n "${SIN_HUMO:-}" ]; then
  echo "${YEL}    SALTEADO a mano (SIN_ROBOT/SIN_HUMO). Corré: node _tools/robot/robot.js${RST}"
elif [ -n "$HTMLS" ] || echo "${CAMBIOS:-}" | grep -qE '(^|/)[a-z]+_motor\.js$|^_src/motor_comun_shim\.js$|^lec_arma\.js$|^_tools/robot/'; then
  # (26/11/2026) También con los motores de la base y el robot mismo: arman lo que ven las pantallas aunque no
  # se toque un .html (el redondeo perdido de la Caja era del ca_motor.js y el deploy salteó el robot).
  # (2/12/2026) Nunca a la vez que el robot de GitHub (nocturno o «robot chrome»): se pisan los datos PRUEBA y los dos
  # dan rojos falsos («OC de prueba: pedir y recibir», «hay una corrida andando», «tapado por nada»: 21:42–22:25 del 2/12).
  # Espera hasta 50 min a que termine; si gh no contesta, sigue (no frena un deploy por no poder preguntar).
  if command -v gh >/dev/null 2>&1; then
    ESPERA_R=0
    while [ "$ESPERA_R" -lt 50 ] && gh run list --limit 10 --json workflowName,status 2>/dev/null \
          | grep -qE '"status":"(in_progress|queued|waiting|pending)","workflowName":"robot (nocturno|chrome)|"workflowName":"robot (nocturno|chrome)[^"]*","status":"(in_progress|queued|waiting|pending)"'; do
      [ "$ESPERA_R" = "0" ] && echo "${YEL}    hay un robot corriendo en GitHub: espero a que termine para no pisarnos${RST}"
      sleep 60; ESPERA_R=$((ESPERA_R+1))
    done
  fi
  set +e
  ROBOT_LOCAL=1 ROBOT_SIN_REPORTE=1 node _tools/robot/robot.js 2>&1 | sed 's/^/    /'
  RC=${PIPESTATUS[0]}
  set -e
  if [ "$RC" = "2" ]; then echo "${YEL}    sin credenciales del robot en esta compu: no corrió${RST}"
  elif [ "$RC" = "3" ]; then fallar "El robot NO CORRIÓ (no le arrancó el servidor o reventó antes de terminar) — no se publica sin probar."
  elif [ "$RC" != "0" ]; then fallar "El robot encontró algo roto — no se publica."; fi
else
  echo "    (ningun .html ni motor modificado)"
fi

# ── 3c2b. Las pruebas del robot de las PANTALLAS QUE TOCASTE (7/12/2026) ─────
#  El robot nocturno falló 4 de 5 noches (3 al 7/12) y casi siempre era una
#  pantalla que había cambiado el día anterior con su prueba vieja. Regla: una
#  pantalla que cambia corre (y si hace falta, cambia) su prueba ANTES de
#  publicar. El nocturno queda para lo que se escapó, no para lo que ya se sabía.
#  Qué corre, por archivo tocado:
#    ruta.html               → auditoria_flujos (Cobranza, juntada, cuenta, sin señal),
#                              probar_mi_viernes y probar_un_pedido_un_monto
#    _src/panel.src.html     → probar_un_pedido_un_monto y probar_viernes_vs_representantes
#    una de esas pruebas     → esa prueba (si la cambiaste, tiene que pasar)
#  (robot.js, el de 3c2, ya cubre todas las tabs, Mi Portal y Red.)
#  Contra el app.html local, con la base de verdad y las entidades PRUEBA (como
#  el nocturno). Urgencia: SIN_PANTALLAS=1 ./deploy.sh "…" (o SIN_HUMO=1).
echo "→ [3c2b/8] Las pruebas del robot de las pantallas tocadas…"
PANT=""
echo "${CAMBIOS:-}" | grep -qx 'ruta.html' && PANT="$PANT auditoria_flujos probar_mi_viernes probar_un_pedido_un_monto"
echo "${CAMBIOS:-}" | grep -qx '_src/panel.src.html' && PANT="$PANT probar_un_pedido_un_monto probar_viernes_vs_representantes"
for t in auditoria_flujos probar_mi_viernes probar_un_pedido_un_monto probar_viernes_vs_representantes; do
  echo "${CAMBIOS:-}" | grep -qx "_tools/pruebas/$t.js" && PANT="$PANT $t"
done
PANT="$(for t in $PANT; do echo "$t"; done | awk 'NF && !v[$0]++' | tr '\n' ' ')"
if [ -z "${PANT// /}" ]; then
  echo "    (ninguna pantalla con prueba del robot tocada)"
elif [ -n "${SIN_PANTALLAS:-}" ] || [ -n "${SIN_HUMO:-}" ]; then
  echo "${YEL}    SALTEADO a mano: $PANT— corrélas vos antes de la noche.${RST}"
elif [ ! -f "$HOME/.maleu/robot.json" ] && [ -z "${ROBOT_USUARIO:-}" ]; then
  echo "${YEL}    sin credenciales del robot en esta compu: no corrieron ($PANT)${RST}"
else
  PTO=$((8900 + RANDOM % 80))
  node _tools/servir.js "$PTO" >/dev/null 2>&1 & SRV=$!
  for i in $(seq 1 120); do curl -s -o /dev/null "http://localhost:$PTO/app.html" && break; sleep 0.5; done
  export PW="${PW:-$(node _tools/pw_buscar.js)}"
  URLP="http://localhost:$PTO/app.html"
  MALP=""
  for t in $PANT; do
    echo "    · $t"
    set +e
    case "$t" in
      auditoria_flujos)  BASE="$URLP" MOTOR=chromium FLUJO=todo node _tools/pruebas/auditoria_flujos.js 2>&1 | grep -E '  MAL  |ok · ' | sed 's/^/      /'; RC=${PIPESTATUS[0]} ;;
      probar_mi_viernes) BASE="$URLP" MODO=prueba ANCHOS=390 node _tools/pruebas/probar_mi_viernes.js 2>&1 | tail -3 | sed 's/^/      /'; RC=${PIPESTATUS[0]} ;;
      probar_viernes_vs_representantes) BASE="$URLP" node _tools/pruebas/probar_viernes_vs_representantes.js 2>&1 | tail -3 | sed 's/^/      /'; RC=${PIPESTATUS[0]}; [ "$RC" = "2" ] && RC=0 ;;
      *)                 BASE="$URLP" ANCHO=390 node "_tools/pruebas/$t.js" 2>&1 | tail -3 | sed 's/^/      /'; RC=${PIPESTATUS[0]} ;;
    esac
    set -e
    [ "$RC" = "0" ] || MALP="$MALP $t"
  done
  kill "$SRV" 2>/dev/null || true
  [ -z "$MALP" ] || fallar "Dio mal la prueba del robot de una pantalla que tocaste:$MALP — no se publica.
    Si la pantalla cambió a propósito, cambiá la prueba en este mismo commit."
fi

# ── 3c3. En el iPhone nada se pisa (15/11/2026) ──────────────────────────────
#  Tadeo: «Lo que hace Backend, desde el celular pone mal los tamaños y se pisa todo». La v1218 dejó «Entregado» encima
#  de la fecha en la venta abierta y se dio por probado sin mirar el detalle abierto. Sobre las pantallas que toca este
#  commit (_tools/pisadas_tabs.js, por el diff), el detector abre cada tab, sus sub-tabs y sus detalles en WebKit a 390 px
#  con una sesión temporal (toda escritura cortada) y frena si hay texto encimado o scroll de costado. Deja una captura
#  por pantalla. Urgencia: SIN_PISADAS=1 ./deploy.sh "…"
echo "→ [3c3/8] En el iPhone nada se pisa…"
TABS_PIS=$(node _tools/pisadas_tabs.js 2>/dev/null || true)
PW_DIR=$(node _tools/pw_buscar.js 2>/dev/null || true)
if [ -n "${SIN_PISADAS:-}" ] || [ -n "${SIN_HUMO:-}" ]; then
  echo "${YEL}    SALTEADO a mano (SIN_PISADAS/SIN_HUMO). Corré _tools/pruebas/pisadas.js y mirá las capturas.${RST}"
elif [ -z "$TABS_PIS" ]; then
  echo "    (no se tocó ninguna pantalla)"
elif [ -z "$PW_DIR" ] || [ ! -f ../estancias/scripts/migraciones/sesion_prueba.py ]; then
  echo "${YEL}    sin WebKit o sin sesion_prueba.py en esta compu: no corrió. Corré _tools/pruebas/pisadas.js a mano.${RST}"
else
  PIS_TMP=$(mktemp -d)
  PIS_SES="$PIS_TMP/ses_admin.json"; PIS_EXTRA=""
  python ../estancias/scripts/migraciones/sesion_prueba.py crear "$PIS_SES" tadeo admin >/dev/null 2>&1 || true
  if echo ",$TABS_PIS," | grep -q ",ruta,"; then python ../estancias/scripts/migraciones/sesion_prueba.py crear "$PIS_TMP/ses_rep.json" alfonso repartidor >/dev/null 2>&1 && PIS_EXTRA="$PIS_EXTRA SES_REPARTIDOR=$PIS_TMP/ses_rep.json"; fi
  # (15/11/2026, 722) el rol «equipo» (Tatu): en Pedidos y Ruta, sin costos
  if echo ",$TABS_PIS," | grep -qE ",(ruta|pedidos|inicio),"; then python ../estancias/scripts/migraciones/sesion_prueba.py crear "$PIS_TMP/ses_eq.json" santos equipo >/dev/null 2>&1 && PIS_EXTRA="$PIS_EXTRA SES_EQUIPO=$PIS_TMP/ses_eq.json"; fi
  if echo ",$TABS_PIS," | grep -q ",miportal,"; then python ../estancias/scripts/migraciones/sesion_prueba.py crear "$PIS_TMP/ses_ven.json" marcos vendedor >/dev/null 2>&1 && PIS_EXTRA="$PIS_EXTRA SES_VENDEDOR=$PIS_TMP/ses_ven.json"; fi
  node _tools/servir.js 8094 >/dev/null 2>&1 & PIS_SRV=$!
  # (18/11/2026) Con la máquina cargada 2 s no alcanzaban: el detector arrancaba sin servidor, reventaba sin mirar nada y frenaba el deploy como «texto encimado». Se espera a que conteste (hasta 60 s).
  for _i in $(seq 1 60); do curl -s -o /dev/null -m 5 http://localhost:8094/app.html && break; sleep 1; done
  echo "    pantallas: $TABS_PIS"
  set +e
  env PW="$PW_DIR" BASE=http://localhost:8094/app.html OUT="$PIS_TMP/capturas" MEDIDAS=w390 SOLO="$TABS_PIS" CAPTURAS=1 SES_ADMIN="$PIS_SES" $PIS_EXTRA \
    node _tools/pruebas/pisadas.js 2>&1 | grep -E "^(MAL|ok|PANTALLAS)" | sed 's/^/    /'
  RC=${PIPESTATUS[0]}
  set -e
  kill $PIS_SRV 2>/dev/null || true
  for f in "$PIS_SES" "$PIS_TMP/ses_rep.json" "$PIS_TMP/ses_eq.json" "$PIS_TMP/ses_ven.json"; do [ -f "$f" ] && python ../estancias/scripts/migraciones/sesion_prueba.py borrar "$f" >/dev/null 2>&1 || true; done
  echo "    capturas a 390 px: $PIS_TMP/capturas  (mirá la del lugar que tocaste, con lo desplegable abierto)"
  if [ "$RC" != "0" ]; then fallar "En el iPhone hay texto encimado o scroll de costado — no se publica."; fi
fi

# ── 3d. Que se pueda LEER en la computadora ──────────────────────────────────
#  El 3/9/2026 se publico el desglose de una venta probado solo a 390px: en el
#  celular se veia bien y en la computadora era ilegible (el label a 1189px de
#  su numero, medido). Ninguna otra red lo agarra: parsea, arranca, no tira un
#  error. Esto mide el hueco entre cada label y su valor a 1440, 1180 y 390px.
echo "→ [3d/8] Se lee en la computadora…"
if [ -n "${SIN_HUMO:-}" ]; then
  echo "${YEL}    SALTEADO a mano (SIN_HUMO=1). Abrilo en la compu y miralo vos.${RST}"
elif [ -n "$HTMLS" ]; then
  node _tools/escritorio.js | sed 's/^/    /' || fallar "En escritorio hay datos que no se pueden leer — no se publica."
else
  echo "    (ningun .html modificado)"
fi

# ── 3e. Los precios del AUTOPEDIDO, contra la hoja Productos ─────────────────
#  La tab AUTOPEDIDO decide el precio del pedido con la tabla escrita adentro de
#  ruta.html, y el backend guarda el total que le manda el celular: no recalcula.
#  Esa tabla se refresca por `action=precios`, pero eso viaja 3-7 s y puede
#  fallar; mientras tanto vale lo del archivo. El 3/9/2026 la Margarita decia
#  $11.200 y la hoja $11.500: un mes desfasada, sin un solo error en consola.
#  Si no hay internet, el chequeo se saltea solo — no frena un arreglo urgente.
echo "→ [3e/8] Precios del AUTOPEDIDO…"
if echo "$HTMLS" | grep -q "ruta.html" || [ -n "${PRECIOS_SIEMPRE:-}" ]; then
  node _tools/precios.js | sed 's/^/    /' || fallar "Los precios del AUTOPEDIDO no coinciden con la hoja — corre: node _tools/precios.js --escribir"
else
  echo "    (no se toco ruta.html)"
fi

# ── 3f. El reparto entre depositos, en las dos pantallas que lo deciden ──────
#  De ese numero sale el ORIGEN del pedido, y la regla vive DOS veces:
#  npDispDep() en busqueda.html y npDepStock() en ruta.html. No se pueden
#  compartir —fusionadas en un documento, dos nombres iguales se pisan— asi que
#  lo unico que evita que se despeguen es este test.
#  Si se despegan, una pantalla dice "sale del freezer" y la otra "hay que
#  comprarlo" sobre el mismo producto, y con Origen: Deposito el backend
#  descuenta stock que no existe sin dar ningun error.
echo "→ [3f/8] Reparto entre depositos…"
if echo "$HTMLS" | grep -qE "ruta.html|busqueda.html"; then
  node _tools/probar-depositos.js | sed 's/^/    /' || fallar "El AUTOPEDIDO y Abastecimiento reparten distinto entre depositos — corre: npm run depositos"
else
  echo "    (no se tocaron ruta.html ni busqueda.html)"
fi

# ── 3f2. El conteo del deposito ─────────────────────────────────
#  Al descargar el auto, corregir un conteo cambia el Costo Total de una OC, o
#  sea lo que despues se le paga al proveedor. La pantalla muestra el producto
#  SUMADO, pero atras pueden ser dos ordenes distintas (27 = 15 + 12): repartir
#  mal no rompe nada visible, descuadra la deuda.
echo "→ [3f2/8] El conteo del deposito y su reparto entre OC…"
if echo "$HTMLS" | grep -qE "ruta.html"; then
  node _tools/pruebas/probar_conteo_descarga.js | sed 's/^/    /' || fallar "El conteo del deposito reparte mal entre las OC — corre: node _tools/pruebas/probar_conteo_descarga.js"
  # El confirm dice cuanto suma de verdad (4/10/2026): con todo ya recibido
  # decia "suma el stock" y Tadeo no se animaba a tocar el boton.
  node _tools/pruebas/probar_confirm_descarga.js | sed 's/^/    /' || fallar "El confirm de Descargue todo no dice lo que suma — corre: node _tools/pruebas/probar_confirm_descarga.js"
else
  echo "    (no se toco ruta.html)"
fi

# ── 3f3. La card de la descarga, DIBUJADA ──────────────────────────
#  Los otros dos tests prueban la logica sin navegador. Este contesta lo unico
#  que ninguno puede: si la card SE DIBUJA. Un error al renderizar deja la
#  parada en blanco sin tirar nada —ya paso con los 14 ids repetidos— y ahi
#  Tadeo llega al deposito y no tiene la lista.
#  Levanta su propio Chrome y stubbea el backend: no toca produccion.
echo "→ [3f3/8] La card «Descargar el auto» se dibuja…"
if echo "$HTMLS" | grep -qE "ruta.html"; then
  if curl -s -o /dev/null --max-time 2 http://localhost:8080/app.html; then
    node _tools/pruebas/ver_descarga_auto.js | sed 's/^/    /' || fallar "La card de la descarga no se dibuja — corre: node _tools/pruebas/ver_descarga_auto.js"
  else
    echo "    (sin \`npm run dev\` levantado: se saltea)"
  fi
else
  echo "    (no se toco ruta.html)"
fi

# ── 3g. El bloque de carne de Inicio ─────────────────────────────────────────
#  Ese cartel decide si Tadeo llama a Lucas un martes. Hasta el 10/9/2026
#  afirmaba "el pedido ya tendria que estar hecho" mirando SOLO el dia de la
#  semana, con la ultima compra cargada de hace 16 dias. Corre la funcion real
#  con el reloj congelado, asi el resultado no depende del dia del deploy.
echo "→ [3g/8] Bloque de carne de Inicio…"
if echo "$HTMLS" | grep -qE "panel.src.html|app.html"; then
  node _tools/probar-carne-repo.js | sed 's/^/    /' || fallar "El bloque de carne no dice la verdad sobre la reposicion — corre: npm run carne"
else
  echo "    (no se toco el panel)"
fi

# ── 3h. Maleu - Lectura: el resultado oficial, igual en la copia ────────────
#  El resultado oficial de Maleu es el del panel (rEERR_dual, rEERR_financiero,
#  _gastoLinea, _porCobrar, _cajaCuentas, Planificacion). El exportador de la copia
#  de solo lectura que consulta Claude las tiene COPIADAS en el Code.js del backend
#  (_mlReglasPanel_). Si se cambia una aca y no alla, Claude y el panel darian
#  numeros distintos sin ningun error. Contrato de Datos de Maleu v0.2 (15/9/2026).
echo "→ [3h/8] Reglas del resultado copiadas en Maleu - Lectura…"
LECTURA_REGLAS="../estancias/_tools/probar_lectura_reglas.js"
if echo "$HTMLS" | grep -qE "panel.src.html|app.html"; then
  if [ -f "$LECTURA_REGLAS" ]; then
    node "$LECTURA_REGLAS" | sed 's/^/    /' || fallar "Cambiaste una regla del resultado que Maleu - Lectura copia — la sesion Backend tiene que regenerar _mlReglasPanel_ (node _tools/lectura_copiar_reglas.js en estancias) y publicar el backend antes."
  else
    echo "    (sin el repo estancias al lado: se saltea)"
  fi
else
  echo "    (no se toco el panel)"
fi

# ── 4. Service worker al dia ─────────────────────────────────────────────────
#  Si cambio el HTML de una PWA, su CACHE_NAME tiene que cambiar tambien, o el
#  celular que ya tiene ese nombre cacheado no invalida nada.
echo "→ [4/8] Service workers…"
# Ruta, Mi Portal y Abastecimiento ya no son PWAs aparte: se compilan adentro
# de panel.html. Entonces tocar CUALQUIERA de las cuatro fuentes obliga a subir
# el CACHE_NAME de sw-panel.js — es el unico service worker que queda vivo.
sw_de(){ case "$1" in app.html|_src/panel.src.html|ruta.html|red.html|busqueda.html) echo sw-panel.js;;
                       *) echo "";; esac; }
if [ -n "$HTMLS" ]; then
  VISTOS=""
  while IFS= read -r f; do
    SW="$(sw_de "$f")"; [ -n "$SW" ] || continue
    case " $VISTOS " in *" $SW "*) continue;; esac
    VISTOS="$VISTOS $SW"
    ACT="$(grep -oE "maleu-[a-z]+-v[0-9]+" "$SW" | head -1)"
    PUB="$(git show "origin/main:$SW" 2>/dev/null | grep -oE "maleu-[a-z]+-v[0-9]+" | head -1 || echo "")"
    if [ "$ACT" = "$PUB" ]; then
      fallar "Tocaste $f pero $SW sigue en $ACT (igual que lo publicado).
    Subile la version, si no el celular sirve la copia vieja:
       sed -i 's/$ACT/maleu-XXX-vNN/' $SW"
    fi
    echo "    $f → $SW: $PUB → ${GRN}$ACT${RST}"
  done <<< "$HTMLS"
else
  echo "    (nada que revisar)"
fi

# ── 4b. Nunca publicar con un robot de GitHub corriendo (7/12/2026) ──────────
#  SIEMPRE, aunque sea SIN_HUMO/SIN_ROBOT y aunque no se toque el ERP: el 7/12 a
#  las 03:48 se publicó la v1524 (solo Flujos, con SIN_HUMO) en medio del robot
#  nocturno; al ERP del robot le saltó «Hay una versión nueva» encima de GUARDAR
#  y la noche dio 3 MAL que no eran del ERP. Espera hasta 50 min; si sigue
#  corriendo, NO publica. Urgencia de verdad: SIN_ESPERA_ROBOT=1 ./deploy.sh "…"
#  (y entonces el MAL de esa noche hay que leerlo sabiendo que se publicó encima).
echo "→ [4b/8] ¿Hay un robot corriendo en GitHub?"
if [ -n "${SIN_ESPERA_ROBOT:-}" ]; then
  echo "${YEL}    SALTEADO a mano (SIN_ESPERA_ROBOT=1): si hay un robot corriendo, esta publicación le puede dar MAL falsos.${RST}"
elif command -v gh >/dev/null 2>&1; then
  robot_andando(){ gh run list --repo maleupedidos/maleupedidos.github.io --limit 10 --json workflowName,status 2>/dev/null \
    | grep -qE '"status":"(in_progress|queued|waiting|pending)","workflowName":"robot (nocturno|chrome)|"workflowName":"robot (nocturno|chrome)[^"]*","status":"(in_progress|queued|waiting|pending)"'; }
  ESPERA_P=0
  while robot_andando; do
    [ "$ESPERA_P" = "0" ] && echo "${YEL}    hay un robot corriendo: espero a que termine para no ensuciarle la corrida${RST}"
    [ "$ESPERA_P" -ge 50 ] && fallar "Hace 50 min que hay un robot corriendo en GitHub — no se publica encima. Esperá o, si es urgente, SIN_ESPERA_ROBOT=1."
    sleep 60; ESPERA_P=$((ESPERA_P+1))
  done
  echo "    ninguno"
else
  echo "${YEL}    sin gh en esta compu: no pude mirar si hay un robot corriendo${RST}"
fi

# ── 5. Commit + push ─────────────────────────────────────────────────────────
echo "→ [5/8] Publicando…"
git add -A
git diff --cached --quiet || git -c commit.gpgsign=false commit -q -m "$MSG

Co-Authored-By: ${CO_AUTHOR:-Claude Opus 5 (1M context)} <noreply@anthropic.com>"
# El helper es Git Credential Manager y la identidad la decide la carpeta via
# includeIf en ~/.gitconfig (Trabajo\ -> maleupedidos). No hace falta forzar
# token ni correr `gh auth switch`: un push que falla NO es por la cuenta activa.
# Diagnostico completo en C:\Tadeo Ustariz\CLAUDE.md, "Dos cuentas de GitHub".
git push -q origin main
echo "${GRN}✅ Publicado — $MSG${RST}"
echo "   GitHub Pages tarda ~1 min. Publicar y verificar son dos cosas distintas."
echo ""
# OJO: el curl a app.maleu.com.ar NO devuelve el ERP. Desde el 25/08/2026 esta
# detras de Cloudflare Access y contesta 302 a la pantalla de login. El comando
# que estaba aca antes no podia funcionar y daba una falsa sensacion de chequeo.
if [ -n "${CF_ACCESS_CLIENT_ID:-}" ] && [ -n "${CF_ACCESS_CLIENT_SECRET:-}" ]; then
  echo "   Verificando contra lo PUBLICADO…"
  sleep 60
  node _tools/verificar.js --vivo | sed 's/^/   /' || true
else
  echo "   ${YEL}El ERP publicado no se puede leer por app.maleu.com.ar: pide login.${RST}"
  echo "   Pero el repo es publico, asi que se verifica sin ninguna credencial:"
  echo ""
  echo "     L=\$(tr -d '\\r' < app.html | sha256sum | cut -c1-16)"
  echo "     R=\$(curl -s https://raw.githubusercontent.com/maleupedidos/maleupedidos.github.io/main/app.html | sha256sum | cut -c1-16)"
  echo "     [ \"\$L\" = \"\$R\" ] && echo COINCIDE || echo NO-coincide"
  echo ""
  echo "   El 'tr -d' no es opcional: la copia local es CRLF y git guarda LF."
  echo "   Sin eso los hashes difieren y parece un deploy fallado."
  echo "   Y que el CDN lo entregue se confirma aparte, con un archivo que NO"
  echo "   esta protegido, CON la version en la direccion (como lo registra el ERP):"
  echo "     curl -s \"https://app.maleu.com.ar/sw-panel.js?v=$(sed -n 's/^var CN='\''\(.*\)'\'';.*/\1/p' sw-panel.js | head -1)&comprobar=\$RANDOM\" | grep -o 'maleu-panel-v[0-9]*'"
  echo "   Sin el ?v= Cloudflare devuelve una copia de hasta 4 h: parece que no se publico y no es asi (13/11/2026)."
  echo "   OJO: nunca pidas la direccion EXACTA ?v=<version> antes de que Pages termine: Cloudflare guarda la VIEJA"
  echo "   bajo esa clave hasta 4 h y los celulares quedan pegados (paso con la v1166). Por eso el &comprobar=."
fi
