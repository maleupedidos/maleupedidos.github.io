# Paridad de Flujos con Miro — v1507

> Armado con `_tools/pruebas/auditar_miro.js` (lo que se prueba en vivo, con clics, teclas y toques reales en una base simulada) y `miro_paridad_armar.js` (lo que se clasifica leyendo el código). Fuente de cada ítem: `miro-checklist.md`, con su URL de help.miro.com. Lo de «Sin fuente oficial» no se audita. Enter = «edita».
> Estados: ✅ igual · ❌ distinto o falta · N/A no aplica a Flujos · ? no se pudo probar · — no corresponde en ese aparato.

## Resumen

| ✅ | ❌ | N/A | ? | total |
|---|---|---|---|---|
| 28 | 134 | 71 | 9 | 242 |

### Los ❌, por prioridad (lo que Tadeo usa todos los días, primero)

**Seleccionar** (8)
- #26 `Ctrl+A` selecciona todo.
- #29 `Backspace` (Win) / `Delete` (Mac) borra.
- #46 `Tab` / `Shift+Tab` recorre objetos de arriba-izquierda a abajo-derecha, y al revés.
- #47 `Ctrl+flechas` va al objeto de arriba/abajo/izquierda/derecha.
- #56 `Ctrl+Alt+Shift+flecha` suma a la selección el objeto en esa dirección
- #64 Shift+clic o Ctrl+clic suma objetos uno por uno
- #65 Clic mantenido (long click) y arrastrar = selección precisa: solo entra lo cubierto en ≥90 %; sirve para no ag
- #69 `Ctrl+A` selecciona todos los objetos del tablero

**Mover** (3)
- #38 Flechas mueven ítems / el lienzo.
- #55 `Shift+flecha` mueve el objeto más lejos que la flecha sola
- #77 Flechas mueven el objeto; Shift+flecha lo mueve más

**Redimensionar** (7)
- #57 `Ctrl+Alt+Shift++` / `-` agranda / achica el objeto seleccionado
- #76 Los objetos seleccionados se mueven y redimensionan juntos
- #84 Shift mientras se redimensiona mantiene la proporción
- #85 Alt mientras se redimensiona escala desde el centro (el centro queda fijo)
- #87 Texto: arrastrar el borde izquierdo o derecho cambia el ancho de la caja; el punto blanco cambia el tamaño de 
- #89 Con «Object dimensions» activado (Menú › View), al crear o redimensionar aparece un rótulo azul con ancho×alto
- #90 Tamaño exacto en px (solo dentro de Formats en Focus mode): ícono Resize del menú › ancho y alto › Enter; en t

**Rotar** (2)
- #94 El ícono de rotar está en la esquina **inferior izquierda** del objeto; se hace clic y se arrastra — ⚠️ choca con lo que usa hoy: Tadeo gira con el círculo de arriba desde el 6/12
- #95 Formas y texto se rotan arrastrando el ícono de flecha

**Guías y alinear** (8)
- #43 `G` muestra/oculta la grilla.
- #91 Mantener Option con objetos seleccionados y pasar sobre otro muestra reglas con la distancia en px
- #97 «Align objects» (Menú › Preferences) activa las guías al mover; se puede apagar
- #99 Grilla: Menú › View › Grid › None / Line grid / Dot grid; `G` la prende/apaga
- #100 «Snap to grid»: clic derecho en un lugar vacío del lienzo › toggle; con grilla visible, lo que se crea o mueve
- #101 Ctrl mientras se arrastra apaga el imán a la grilla temporalmente
- #104 Auto layout: con varios seleccionados, ícono gris arriba a la derecha de la selección; se arrastra en horizont
- #232 Ícono gris de Auto layout arriba a la derecha de la selección múltiple

**Conectores y flechas** (21)
- #7 `L` línea de conexión / flecha.
- #54 `Ctrl+.` con un objeto seleccionado abre la lista de sus conectores (Entrantes / Salientes / Circulares)
- #107 Se crea con la herramienta de línea o `L`
- #108 Al seleccionar un objeto aparecen puntos azules alrededor; arrastrar uno dibuja una línea hasta otro objeto
- #109 Con forma, nota o tarjeta seleccionada, **pasar el mouse** sobre un punto azul muestra una vista previa de lo 
- #110 Si hay otro objeto cerca, el punto propone una línea hacia él; si no hay, propone un objeto igual conectado
- #111 **Clic** en el punto crea la línea o el objeto conectado automáticamente; **arrastrar** el punto conecta a man
- #113 Shift mientras se dibuja fuerza recta horizontal, vertical o diagonal
- #114 Ctrl mientras se dibuja o se mueve la punta apaga el enganche a objetos (línea suelta)
- #115 Con teclado: Tab al primer objeto › `Ctrl+K` › «Create connection to» › Tab al segundo › `Ctrl+K` › «Connect t
- #118 Punta soltada en el **borde** = conexión de anclaje: no se recalcula al mover, y la línea puede cruzar las for
- #123 Doble clic (doble toque en tablet) en los puntos blancos borra quiebres y curvas y resetea la línea
- #124 Menú contextual de la línea: puntas, tipo (recta, ortogonal/codo, curva), grosor, color
- #126 Flecha en los dos extremos: en el menú elegir None en el inicio y agregar la punta
- #127 Grosor: menú › Type › grosor
- #128 «Line jumps» (menú › Type): saltito automático donde se cruzan líneas; solo rectas y ortogonales
- #133 Doble clic en la línea (o clic + `T` desde el menú) empieza a escribir
- #134 La etiqueta se arrastra a lo largo de la línea
- #135 Una línea admite **varias** etiquetas
- #136 Etiqueta: tamaño y color desde el menú; se fija horizontal o sigue la curva de la línea
- #139 Línea seleccionada › «Insert shape» mete una forma/tarjeta/objeto entre los dos conectados; solo si hay lugar 

**Editar texto** (11)
- #2 `T` texto.
- #27 `Enter` edita el ítem seleccionado.
- #37 `Ctrl+Backspace` limpia el contenido del objeto.
- #45 `Ctrl+B` negrita, `Ctrl+I` itálica, `Ctrl+U` subrayado (funcionan al seleccionar o editar texto).
- #49 `Escape` vuelve al menú; `Enter` edita un objeto; `Escape` deja de editar.
- #148 Seleccionar una forma y escribir mete el texto (tope 6.000 caracteres; sin viñetas)
- #152 `T` › clic › escribir; o arrastrar el texto desde la barra
- #154 Texto seleccionado + escribir reemplaza todo
- #156 Guion o número + espacio arranca lista; `Shift+Enter` salto de línea; doble `Enter` termina la lista
- #157 Seleccionar texto y pegar una URL crea el link
- #198 `Ctrl+Backspace` o clic derecho › «Clear content» vacía texto/tags/emojis de notas, formas y tarjetas, conserv

**Duplicar** (4)
- #23 `Alt+arrastrar` duplica.
- #24 `Alt+flechas` duplica en horizontal o vertical.
- #193 `Alt+arrastrar` duplica
- #194 `Alt+flechas` duplica en esa dirección

**Copiar y pegar** (7)
- #21 `Ctrl+C` / `Ctrl+V` copiar / pegar; `Ctrl+X` cortar.
- #52 `Ctrl+Alt+C` / `Ctrl+Alt+V` copian y pegan estilo
- #53 `Ctrl+Shift+C` copia la selección como imagen PNG
- #132 Mismo estilo a todas: «…» › copiar estilo › `Ctrl+A` › Filter: líneas › «…» › Paste style
- #195 `Ctrl+C`/`Ctrl+V` copia y pega objetos, también entre tableros
- #196 `Ctrl+C` sobre objetos también deja su texto en el portapapeles (varios = separados por salto de línea)
- #197 Copiar/pegar estilo: `Ctrl+Alt+C` / `Ctrl+Alt+V` o desde «…»

**Zoom y desplazamiento** (15)
- #1 `V` / `H` alterna herramienta Seleccionar / modo Mano.
- #39 `Ctrl++` acerca; `Ctrl+-` aleja; `Ctrl+0` zoom al 100 %.
- #40 `Alt+1` zoom para ajustar (todo el contenido).
- #41 `Alt+2` zoom al ítem seleccionado.
- #60 Con el foco en una barra, `B` manda el foco al tablero; ahí flechas paneán y `Ctrl+`/`Ctrl-` hacen zoom
- #74 Clic en el puntero activa Seleccionar; otro clic pasa a Mano. Seleccionar y Mano no se pueden sacar de la barr
- #92 El zoom llega hasta 2000 %
- #203 Mouse: rueda = zoom
- #204 Mouse: botón derecho + arrastrar = panear
- #206 Trackpad: dos dedos = panear; pellizcar = zoom
- #207 Modo «Trackpad» en Preferencias: la rueda desplaza y **Ctrl+rueda** hace zoom
- #208 Modo «Mouse» con trackpad: deslizar dos dedos hace zoom
- #209 «Auto-switch» por defecto; se cambia en Preferencias o con clic derecho en el tablero › «Mouse or trackpad»
- #211 Clic en el % de zoom (abajo a la derecha): pantalla completa, minimapa, grilla, Object dimensions, «Fit to scr
- #213 `Alt+1` ajusta todo; `Alt+2` va a la selección; `Ctrl+0` 100 %

**Gestos de iPad** (4)
- #214 Tablet: uno o dos dedos desplazan el lienzo
- #216 Tablet: apretar y mover arrastra un objeto
- #218 Tablet: pellizcar = zoom
- #219 Pantalla táctil en navegador: arrastrar el lienzo mueve; pellizcar = zoom; apretar largo y arrastrar = selecci

**Barrita de la selección** (13)
- #19 `F1` abre la lista de atajos (también desde el `?` de la barra de controles, abajo a la derecha).
- #50 Barras: `Tab`/`Shift+Tab` entre barras, flechas entre ítems, `Enter`/`Espacio` activa.
- #58 `Ctrl+Enter` lleva el foco al menú contextual del objeto (después flechas izq/der + `Enter`/`Espacio`)
- #70 Con varios seleccionados, «Filter» en el menú contextual deja solo un tipo de objeto (ej.: solo líneas) y el r
- #229 Aparece en horizontal **arriba** del objeto al seleccionarlo
- #230 Mantener Shift lo oculta
- #231 Con varios seleccionados: Filter (por tipo), Align objects, Group, Lock, Cluster objects
- #233 Forma: Switch type / ícono Shape, «Border style, opacity, corners, and color», texto (tamaño, fuente, estilo, 
- #234 Línea: puntas, Type (recta/ortogonal/curva, grosor, Line jumps), color, Insert shape, texto (`T`)
- #236 Texto: fuente, color, opacidad, alineación, tamaño, resaltado, Insert link, add list, Translate
- #239 «…» (más): Delete, Bring to front / Send to back / Bring forward / Send backward, Copy / Paste, Copy style / P
- #241 Clic derecho sobre objeto: Clear content, Unlock
- #242 Clic derecho en lugar vacío: Snap to grid, Unlock all, Mouse or trackpad

**Agrupar** (5)
- #48 `Ctrl+Shift+↓` / `↑` entra / sale de un contenedor (ej.: frame).
- #59 `Alt+Shift+←` o `Alt+Home` salta al primer objeto del contenedor; `Alt+Shift+→` o `Alt+End` al último
- #72 Doble clic sobre un objeto de un grupo lo selecciona suelto para arrastrarlo
- #177 Doble clic + arrastrar mueve un objeto suelto dentro del grupo
- #180 Con teclado, un grupo es contenedor: `Ctrl+Shift+↓` entra, `Ctrl+Shift+↑` sale

**Capas** (4)
- #33 `PgUp` (Mac: `fn+↑` o `PgUp`) trae al frente; `Shift+PgUp` (Mac: `Shift+fn+↑`) adelanta un lugar.
- #34 `PgDn` (Mac: `fn+↓` o `PgDn`) manda al fondo; `Shift+PgDn` (Mac: `Shift+fn+↓`) atrasa un lugar.
- #187 «…» del menú: Bring to front / Send to back / Bring forward / Send backward
- #188 Atajos PgUp / PgDn (+Shift para un lugar)

**Bloquear** (10)
- #31 `Ctrl+Shift+L` bloquea/desbloquea.
- #32 `Ctrl+Shift+P` bloqueo protegido on/off.
- #71 Un objeto bloqueado no entra en la selección para mover/editar: hay que desbloquearlo antes
- #82 Una forma bloqueada no se puede mover
- #130 Línea bloqueada: no se le cambia tipo, color ni grosor, pero las formas conectadas se siguen moviendo
- #181 Ícono candado del menú o `Ctrl+Shift+L` bloquea uno o varios
- #182 Desbloquear: **mantener apretado** el candado del menú, repetir el atajo, o clic derecho › Unlock
- #183 Clic derecho en lugar vacío › «Unlock all» desbloquea todo
- #184 Bloqueado = no se mueve, no se edita, no se borra por accidente
- #237 Lock (y escudo de bloqueo protegido cuando está bloqueado)

**Fuera de prioridad** (12)
- #4 `S` abre formas en la barra.
- #5 `R` rectángulo. — ⚠️ choca con lo que usa hoy: R = girar 90° hoy
- #6 `O` óvalo.
- #14 Teclas `1`–`9` cambian de herramienta según el orden por defecto de la barra, y **no se pueden remapear** (ej.
- #15 `Ctrl+K` abre la paleta de comandos.
- #36 `Alt+Ctrl+K` agrega/edita link del objeto.
- #44 `Ctrl+F` buscar y reemplazar.
- #62 Los atajos de una sola tecla vienen activados y se pueden apagar en Menú principal › Accesibilidad
- #141 «Switch type» cambia un objeto por otro conservando texto, color y, «donde se pueda», conexiones
- #144 `S` o la barra › elegir forma › clic en el tablero; o arrastrar desde la barra
- #147 Estilo: relleno, borde (color, opacidad, grosor, tipo), opacidad, radio de esquinas 0–100+; se estilan varias 
- #149 Una forma se convierte en tarjeta, texto, nota u otra forma desde el ícono Shape del menú

## 1. Atajos de teclado (la tabla oficial completa)

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 1 | `V` / `H` alterna herramienta Seleccionar / modo Mano. | ❌ | — | ❌ | No hay herramienta Seleccionar/Mano: el mouse siempre selecciona y el vacío arma el rectángulo · compu: no hace nada / no hace nada |
| 2 | `T` texto. | ❌ | — | ❌ | Texto se agrega desde «+ Agregar › Anotaciones»; la T no hace nada · compu: no hace nada |
| 3 | `N` abre notas adhesivas en la barra. | N/A | N/A | N/A | Flujos no tiene notas adhesivas |
| 4 | `S` abre formas en la barra. | ❌ | — | ❌ | Las formas están en «+ Agregar»; la S no la abre · compu: no hace nada |
| 5 | `R` rectángulo. | ❌ | — | ❌ | Sin herramienta rectángulo. Ojo: en Flujos la R con algo elegido gira 90° (choca) · compu: no hace nada ⚠️ choca: R = girar 90° hoy |
| 6 | `O` óvalo. | ❌ | — | ❌ | Sin herramienta óvalo · compu: no hace nada |
| 7 | `L` línea de conexión / flecha. | ❌ | — | ❌ | La flecha libre se crea desde «+ Agregar › Flecha»; la L no hace nada · compu: no hace nada |
| 8 | `D` tarjeta (card). | N/A | N/A | N/A | No hay tarjetas |
| 9 | `P` lápiz. | N/A | N/A | N/A | No hay lápiz |
| 10 | `E` goma. | N/A | N/A | N/A | No hay goma |
| 11 | `C` comentario. | N/A | N/A | N/A | No hay comentarios |
| 12 | `F` frame. | N/A | N/A | N/A | No hay frames (la «caja» de anotación cumple el papel) |
| 13 | `M` minimapa. | N/A | N/A | N/A | No hay minimapa |
| 14 | Teclas `1`–`9` cambian de herramienta según el orden por defecto de la barra, y **no se pueden remapear** (ej.: `2` siempre abre plantillas) | ❌ | — | ❌ | Los números no cambian de herramienta (Flujos no tiene barra de herramientas numerada) · compu: no hace nada / no hace nada |
| 15 | `Ctrl+K` abre la paleta de comandos. | ❌ | — | ❌ | No hay paleta de comandos (Ctrl+K) |
| 16 | `Enter` crea nota nueva en modo bulk; `Esc` sale del modo bulk. | N/A | N/A | N/A | Modo bulk de notas: no hay notas |
| 17 | `Ctrl+Shift+Enter` abre el panel de la tarjeta. | N/A | N/A | N/A | No hay tarjetas |
| 18 | `Shift+C` muestra/oculta comentarios. | N/A | N/A | N/A | No hay comentarios |
| 19 | `F1` abre la lista de atajos (también desde el `?` de la barra de controles, abajo a la derecha). | ❌ | — | ❌ | No hay lista de atajos (F1 / «?») |
| 20 | `Ctrl+Z` deshacer; `Ctrl+Shift+Z` rehacer. | ✅ | — | ✅ | Deshacer/rehacer con teclado · compu: mover c3, deshacer, rehacer (y Ctrl+Y): [[620,120],[870,269],[620,120],[870,269],[870,269]] |
| 21 | `Ctrl+C` / `Ctrl+V` copiar / pegar; `Ctrl+X` cortar. | ❌ | — | ❌ | Copiar/pegar y cortar · compu: paso elegido: 4 → 5 / cortar: 4 → 4, pegar → 4 |
| 22 | `Ctrl+D` duplica. | ✅ | — | ✅ | Duplicar · compu: paso: 4 → 5 |
| 23 | `Alt+arrastrar` duplica. | ❌ | — | ❌ | Alt+arrastrar · compu: pasos 4 → 4, c3 [620,120] → [1060,461] |
| 24 | `Alt+flechas` duplica en horizontal o vertical. | ❌ | — | ❌ | Alt+flechas · compu: pasos 4 → 4 |
| 25 | `Ctrl+clic` suma ítems a la selección. | ✅ | — | ✅ | Ctrl+clic · compu: elegidas: a:T c:c3 c:c4 |
| 26 | `Ctrl+A` selecciona todo. | ❌ | — | ❌ | Seleccionar todo · compu: elegidas: ninguna |
| 27 | `Enter` edita el ítem seleccionado. | ❌ | — | ❌ | Enter edita · compu: paso elegido + Enter: foco en BODY / texto elegido + Enter: foco en BODY |
| 28 | `Esc` deselecciona, sale de edición y vuelve al cursor. | ✅ | — | ✅ | Esc · compu: uno: null · varios:  |
| 29 | `Backspace` (Win) / `Delete` (Mac) borra. | ❌ | — | ❌ | Backspace no borra nada (solo una flecha elegida). Supr borra la anotación, pero un paso no se borró en la prueba (el «Borrar» del panel pide un segundo toque) · compu: paso 4 → 4 · anotación 4 → 4 |
| 30 | `Ctrl+G` agrupa; `Ctrl+Shift+G` desagrupa. | ✅ | — | ✅ | Agrupar con teclado · compu: agrupados 2, después 0 |
| 31 | `Ctrl+Shift+L` bloquea/desbloquea. | ❌ | — | ❌ | No hay bloqueo (la prueba mira si el objeto queda quieto) · compu: después del atajo c3 se movió igual |
| 32 | `Ctrl+Shift+P` bloqueo protegido on/off. | ❌ | — | ❌ | No hay bloqueo protegido |
| 33 | `PgUp` (Mac: `fn+↑` o `PgUp`) trae al frente; `Shift+PgUp` (Mac: `Shift+fn+↑`) adelanta un lugar. | ❌ | — | ❌ | Traer al frente / adelantar · compu: orden de anotaciones: K,T,L,F → K,T,L,F → K,T,L,F |
| 34 | `PgDn` (Mac: `fn+↓` o `PgDn`) manda al fondo; `Shift+PgDn` (Mac: `Shift+fn+↓`) atrasa un lugar. | ❌ | — | ❌ | Mandar al fondo / atrasar · compu: orden de anotaciones: K,T,L,F → K,T,L,F → K,T,L,F |
| 35 | `Ctrl+Shift+K` crea tablero en pestaña nueva. | N/A | N/A | N/A | Crear tablero nuevo: no aplica |
| 36 | `Alt+Ctrl+K` agrega/edita link del objeto. | ❌ | — | ❌ | No hay links en los objetos |
| 37 | `Ctrl+Backspace` limpia el contenido del objeto. | ❌ | — | ❌ | Limpiar contenido · compu: texto después: «Nota suelta» |
| 38 | Flechas mueven ítems / el lienzo. | ❌ | — | ❌ | Flechas del teclado mueven lo elegido · compu: c3 [[620,120],[620,120],[620,120]] · scroll 305,305 |
| 39 | `Ctrl++` acerca; `Ctrl+-` aleja; `Ctrl+0` zoom al 100 %. | ❌ | — | ❌ | Zoom con teclado (hoy solo los botones − / +) · compu: zoom 0.504 → 0.504 → 0.504 → 0.504 |
| 40 | `Alt+1` zoom para ajustar (todo el contenido). | ❌ | — | ❌ | Ajustar con teclado (hoy el botón del %) · compu: zoom 0.504 → 0.504 → 0.504 |
| 41 | `Alt+2` zoom al ítem seleccionado. | ❌ | — | ❌ | Zoom a la selección · compu: zoom 0.504 → 0.504 → 0.504 |
| 42 | `Espacio+arrastrar` mueve el lienzo. | ✅ | — | ✅ | Espacio + arrastrar panea · compu: scroll 305,404 → 505,448 |
| 43 | `G` muestra/oculta la grilla. | ❌ | — | ❌ | Grilla de puntos siempre visible; sin atajo para ocultarla · compu: no hace nada |
| 44 | `Ctrl+F` buscar y reemplazar. | ❌ | — | ❌ | No hay buscar en el lienzo (Ctrl+F abre el del navegador) · compu: foco BODY# (el buscador de flujos de la izquierda no es buscar en el lienzo) |
| 45 | `Ctrl+B` negrita, `Ctrl+I` itálica, `Ctrl+U` subrayado (funcionan al seleccionar o editar texto). | ❌ | — | ❌ | Texto plano: no hay negrita/itálica/subrayado (cambiaría el modelo de datos) |
| 46 | `Tab` / `Shift+Tab` recorre objetos de arriba-izquierda a abajo-derecha, y al revés. | ❌ | — | ❌ | Tab no recorre los objetos · compu: después de Tab: elegido null, foco BUTTON |
| 47 | `Ctrl+flechas` va al objeto de arriba/abajo/izquierda/derecha. | ❌ | — | ❌ | Ctrl+flechas no salta entre objetos |
| 48 | `Ctrl+Shift+↓` / `↑` entra / sale de un contenedor (ej.: frame). | ❌ | — | ❌ | Sin navegación por contenedores (grupos) con teclado |
| 49 | `Escape` vuelve al menú; `Enter` edita un objeto; `Escape` deja de editar. | ❌ | — | ❌ | Enter edita / Esc sale · compu: paso elegido + Enter: foco en BODY / uno: null · varios:  |
| 50 | Barras: `Tab`/`Shift+Tab` entre barras, flechas entre ítems, `Enter`/`Espacio` activa. | ❌ | — | ❌ | Las barras no se recorren con Tab/flechas como en Miro (son botones sueltos) |
| 51 | `Ctrl+R` recarga, `Ctrl+W` cierra pestaña, `Ctrl+Q` sale, `Ctrl+Shift+L` copia link del tablero. | N/A | N/A | N/A | App de escritorio de Miro |
| 52 | `Ctrl+Alt+C` / `Ctrl+Alt+V` copian y pegan estilo | ❌ | — | ❌ | Copiar/pegar estilo · compu: no hay copiar estilo en el código (sin manejador) |
| 53 | `Ctrl+Shift+C` copia la selección como imagen PNG | ❌ | — | ❌ | No copia la selección como imagen |
| 54 | `Ctrl+.` con un objeto seleccionado abre la lista de sus conectores (Entrantes / Salientes / Circulares) | ❌ | — | ❌ | Sin lista de conectores (Ctrl+.) |
| 55 | `Shift+flecha` mueve el objeto más lejos que la flecha sola | ❌ | — | ❌ | Shift+flecha mueve más · compu: c3 [[620,120],[620,120],[620,120]] · scroll 305,305 |
| 56 | `Ctrl+Alt+Shift+flecha` suma a la selección el objeto en esa dirección | ❌ | — | ❌ | Ctrl+Alt+Shift+flecha no suma a la selección |
| 57 | `Ctrl+Alt+Shift++` / `-` agranda / achica el objeto seleccionado | ❌ | — | ❌ | Ctrl+Alt+Shift+± no agranda/achica lo elegido |
| 58 | `Ctrl+Enter` lleva el foco al menú contextual del objeto (después flechas izq/der + `Enter`/`Espacio`) | ❌ | — | ❌ | Ctrl+Enter no lleva al menú contextual |
| 59 | `Alt+Shift+←` o `Alt+Home` salta al primer objeto del contenedor; `Alt+Shift+→` o `Alt+End` al último | ❌ | — | ❌ | Sin saltos al primero/último del contenedor |
| 60 | Con el foco en una barra, `B` manda el foco al tablero; ahí flechas paneán y `Ctrl+`/`Ctrl-` hacen zoom | ❌ | — | ❌ | Sin foco de teclado en el tablero (B) |
| 61 | `Alt+C` agrega comentario al objeto actual | N/A | N/A | N/A | No hay comentarios |
| 62 | Los atajos de una sola tecla vienen activados y se pueden apagar en Menú principal › Accesibilidad | ❌ | — | ❌ | No hay atajos de una tecla que apagar |

## 2. Seleccionar

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 63 | Con Seleccionar (`V`) activo, arrastrar sobre el lienzo dibuja un rectángulo que selecciona **todo objeto que toque** (excepción: USM, Kanba | ✅ | ✅ | ✅ | Rectángulo: toma todo lo que toca (la caja de anotación, solo si queda adentro) · compu: rectángulo sobre media caja: la toma / eligió: a:T c:c3 · iPad: eligió: c:c3 c:c4 |
| 64 | Shift+clic o Ctrl+clic suma objetos uno por uno | ✅ | ❌ | ❌ | Shift/Ctrl+clic suman; en el iPad no hay forma de sumar de a uno · compu: elegidas: c:c3 c:c4 / elegidas: a:T c:c3 c:c4 |
| 65 | Clic mantenido (long click) y arrastrar = selección precisa: solo entra lo cubierto en ≥90 %; sirve para no agarrar la forma de fondo | ❌ | — | ❌ | Mantener y arrastrar = selección precisa (≥90 %) · compu: mantener y arrastrar sobre media caja: la toma igual |
| 66 | «Selección precisa» viene **activada** por defecto (clic en cualquier parte del objeto lo selecciona); al desactivarla en Menú › Accesibilid | ✅ | ✅ | ✅ | Un clic en cualquier parte del objeto lo elige (por código: mousedown en [data-caja] / [data-anot]) |
| 67 | El Lazo selecciona solo objetos cubiertos al menos 90 % por el área | N/A | N/A | N/A | No hay lazo |
| 68 | El Lazo es herramienta persistente: no vuelve sola a Seleccionar; se sale cambiando de herramienta | N/A | N/A | N/A | No hay lazo |
| 69 | `Ctrl+A` selecciona todos los objetos del tablero | ❌ | — | ❌ | Seleccionar todo · compu: elegidas: ninguna |
| 70 | Con varios seleccionados, «Filter» en el menú contextual deja solo un tipo de objeto (ej.: solo líneas) y el recuadro de selección se ajusta | ❌ | ❌ | ❌ | No hay «Filtrar» por tipo en la barrita · compu: botones: Agrupar · Alinear ▾ · Duplicar · Borrar · Izquierda · Centro · Derecha · Arriba · Medio · Abajo · Distribuir en vertical · Distribuir en horizontal |
| 71 | Un objeto bloqueado no entra en la selección para mover/editar: hay que desbloquearlo antes | ❌ | ❌ | ❌ | No hay bloqueo |
| 72 | Doble clic sobre un objeto de un grupo lo selecciona suelto para arrastrarlo | ❌ | ? | ❌ | Doble clic sobre un miembro lo elige suelto y se arrastra solo · compu: doble clic elige c4; arrastrar después mueve c4 [[620,320],[820,440]] c3 [[620,120],[820,240]] |
| 73 | Si no se puede arrastrar el rectángulo de selección, es porque no está la herramienta Seleccionar (en modo Mano arrastrar panea) | N/A | N/A | N/A | No hay modo Mano (el arrastre del vacío siempre selecciona) |
| 74 | Clic en el puntero activa Seleccionar; otro clic pasa a Mano. Seleccionar y Mano no se pueden sacar de la barra | ❌ | ❌ | ❌ | No hay herramientas Seleccionar/Mano en la barra |
| 75 | Toda herramienta es de un solo uso (vuelve a Seleccionar después de usarla), salvo lápiz, goma, lazo y comentario | ✅ | ✅ | ✅ | Por código: «+ Agregar» crea una y vuelve a seleccionar; la flecha libre termina con el segundo clic |

## 3. Mover

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 76 | Los objetos seleccionados se mueven y redimensionan juntos | ❌ | ? | ❌ | Mover varios juntos sí; redimensionar varios juntos no (con 2 elegidas no hay tiradores) · compu: c3, c4 y el texto: se movieron los tres / con dos elegidas hay 0 tiradores visibles |
| 77 | Flechas mueven el objeto; Shift+flecha lo mueve más | ❌ | — | ❌ | Flechas del teclado · compu: c3 [[620,120],[620,120],[620,120]] · scroll 305,305 |
| 78 | Un frame se mueve arrastrando su borde o su título | N/A | N/A | N/A | No hay frames |
| 79 | Mover el frame mueve todo lo que tiene adentro (incluidos frames anidados) | N/A | N/A | N/A | No hay frames |
| 80 | Soltar un frame sobre otro lo anida; Ctrl mientras se arrastra lo apoya encima sin anidar | N/A | N/A | N/A | No hay frames |
| 81 | Si un objeto no queda pegado a un frame, moverlo apenas lo engancha | N/A | N/A | N/A | No hay frames |
| 82 | Una forma bloqueada no se puede mover | ❌ | ❌ | ❌ | No hay bloqueo |

## 4. Redimensionar

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 83 | Los nodos blancos de las esquinas cambian el tamaño de la forma | ✅ | ✅ | ✅ | Tiradores de esquina · compu: K [[900,520,200,120,0],[900,520,360,200,0]] · iPad: K [[900,520,200,120,0],[900,520,380,230,0]] |
| 84 | Shift mientras se redimensiona mantiene la proporción | ❌ | — | ❌ | Shift al estirar · compu: proporción 1.67 → 2.86 |
| 85 | Alt mientras se redimensiona escala desde el centro (el centro queda fijo) | ❌ | — | ❌ | Alt al estirar · compu: centro [[1000,580],[1080,620]] |
| 86 | Arrastrar un **lado** cambia solo el ancho o el alto de una forma o tarjeta | ✅ | ? | ? | Tirador del lado · compu: ancho en pantalla 111 → 192 |
| 87 | Texto: arrastrar el borde izquierdo o derecho cambia el ancho de la caja; el punto blanco cambia el tamaño de letra | ❌ | ❌ | ❌ | El texto tiene un solo tirador (derecha) y no hay punto de tamaño de letra · compu: tiradores del texto: e |
| 88 | Frame: se selecciona por borde o título y se arrastran los bordes; la proporción se elige en «…» | N/A | N/A | N/A | No hay frames |
| 89 | Con «Object dimensions» activado (Menú › View), al crear o redimensionar aparece un rótulo azul con ancho×alto en px y guías azules cuando e | ❌ | ❌ | ❌ | Sin rótulo ancho×alto ni guías de tamaño al estirar |
| 90 | Tamaño exacto en px (solo dentro de Formats en Focus mode): ícono Resize del menú › ancho y alto › Enter; en texto solo el ancho | ❌ | ❌ | ❌ | Sin tamaño exacto en px (la llave/caja tienen Giro numérico, no tamaño) |
| 91 | Mantener Option con objetos seleccionados y pasar sobre otro muestra reglas con la distancia en px | ❌ | — | ❌ | Alt + pasar por encima no muestra distancias (sí salen al arrastrar) |
| 92 | El zoom llega hasta 2000 % | ❌ | ❌ | ❌ | El zoom llega a 400 % (Miro 2000 %) |
| 93 | Varias imágenes: ícono Resize › «Match height» / «Match width» | N/A | N/A | N/A | No hay imágenes |

## 5. Rotar

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 94 | El ícono de rotar está en la esquina **inferior izquierda** del objeto; se hace clic y se arrastra | ❌ | ❌ | ❌ | El círculo de girar está arriba al medio; en Miro abajo a la izquierda · compu: el círculo de girar está arriba al medio (Miro: abajo a la izquierda) ⚠️ choca: Tadeo gira con el círculo de arriba desde el 6/12 |
| 95 | Formas y texto se rotan arrastrando el ícono de flecha | ❌ | ❌ | ❌ | Llave y caja de anotación giran; el texto no; los pasos no giran a propósito (romperían las flechas) · compu: el texto no gira (solo llave y caja de anotación) |
| 96 | Kanban, mind map y tablas no se pueden rotar | N/A | N/A | N/A | No hay Kanban/mind map/tablas |

## 6. Guías inteligentes, imán, alinear y distribuir

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 97 | «Align objects» (Menú › Preferences) activa las guías al mover; se puede apagar | ❌ | ❌ | ❌ | Las guías siempre están prendidas: no hay preferencia para apagarlas |
| 98 | Al mover o colocar un objeto aparecen guías azules verticales/horizontales para alinearlo con otros **y para marcar espaciado igual** | ✅ | ? | ? | Guías de alineación y de espacio igual (v1506/v1507); en el iPad no se pudo probar arrastrando anotaciones · compu: c4 a 5 del borde de c1 → x 260 (c1 260) |
| 99 | Grilla: Menú › View › Grid › None / Line grid / Dot grid; `G` la prende/apaga | ❌ | ❌ | ❌ | Grilla de puntos fija: no se elige ninguna/líneas/puntos · compu: no hace nada |
| 100 | «Snap to grid»: clic derecho en un lugar vacío del lienzo › toggle; con grilla visible, lo que se crea o mueve se pega a líneas/puntos | ❌ | ❌ | ❌ | El imán a la grilla está siempre (sin interruptor ni clic derecho) |
| 101 | Ctrl mientras se arrastra apaga el imán a la grilla temporalmente | ❌ | — | ❌ | Ctrl al arrastrar · compu: c3 cayó en [660,120] (múltiplo de 20 = la grilla sigue) |
| 102 | Botón «Align objects» del menú contextual alinea la selección en horizontal, vertical, izquierda o derecha (sirve para notas, imágenes, fram | ✅ | ✅ | ✅ | Alinear ▾ en la barrita (v1505); en el iPad probado por probar_flujos_alinear.js · compu: botón Alinear ▾ en la barrita con 3 elegidos |
| 103 | No se alinean objetos agrupados ni dentro de tablas | ✅ | ✅ | ✅ | Un grupo entero cuenta como una sola unidad: no se desarma al alinear (unidadesAlinear) |
| 104 | Auto layout: con varios seleccionados, ícono gris arriba a la derecha de la selección; se arrastra en horizontal para alinear y distribuir | ❌ | ❌ | ❌ | No hay ícono de Auto layout (Distribuir está adentro de Alinear ▾) |
| 105 | Las notas adhesivas se ponen en fila o columna con «Align» del menú | N/A | N/A | N/A | No hay notas |
| 106 | «Cluster objects» (menú contextual) ordena notas en contenedores por color, tag, autor o palabras clave, o en un solo cluster | N/A | N/A | N/A | No hay notas |

## 7. Conectores / flechas

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 107 | Se crea con la herramienta de línea o `L` | ❌ | ❌ | ❌ | Sin herramienta/tecla de línea: la flecha libre sale de «+ Agregar» · compu: no hace nada |
| 108 | Al seleccionar un objeto aparecen puntos azules alrededor; arrastrar uno dibuja una línea hasta otro objeto | ❌ | ? | ❌ | Los «+» de la caja crean, no conectan: arrastrar el «+» hasta otra caja no dibuja la flecha · compu: arrastrar el «+» de c3 hasta c4: siguientes [], pasos 4 → 4 |
| 109 | Con forma, nota o tarjeta seleccionada, **pasar el mouse** sobre un punto azul muestra una vista previa de lo que se va a crear | ❌ | — | ❌ | Pasar el mouse por el «+» no muestra vista previa |
| 110 | Si hay otro objeto cerca, el punto propone una línea hacia él; si no hay, propone un objeto igual conectado | ❌ | ❌ | ❌ | El «+» no propone una línea hacia el objeto cercano |
| 111 | **Clic** en el punto crea la línea o el objeto conectado automáticamente; **arrastrar** el punto conecta a mano con otro objeto | ❌ | ? | ❌ | Clic en el «+» crea la caja conectada; arrastrarlo no conecta · compu: clic en «+» de abajo: pasos 4 → 5, flechas de c3 1 / arrastrar el «+» de c3 hasta c4: siguientes [], pasos 4 → 4 |
| 112 | Se conectan formas, tarjetas, notas, textos y otros objetos, **pero no frames** | ✅ | ✅ | ✅ | La flecha libre se engancha a pasos y anotaciones (objetoBajo) |
| 113 | Shift mientras se dibuja fuerza recta horizontal, vertical o diagonal | ❌ | — | ❌ | Shift al dibujar · compu: nuevaFlechaClic (index.html ~2782) no mira shiftKey: dos clics, sin forzar horizontal/vertical |
| 114 | Ctrl mientras se dibuja o se mueve la punta apaga el enganche a objetos (línea suelta) | ❌ | — | ❌ | Ctrl al mover la punta no evita el enganche |
| 115 | Con teclado: Tab al primer objeto › `Ctrl+K` › «Create connection to» › Tab al segundo › `Ctrl+K` › «Connect to this object» | ❌ | — | ❌ | Sin conectar con teclado |
| 116 | Punta soltada sobre el **cuerpo** del objeto hasta que aparece contorno azul = conexión centro-a-centro: busca siempre el camino más corto a | ✅ | ? | ? | Punta de flecha libre soltada sobre el cuerpo → se engancha a la caja y la sigue (por código y probar_flujos_anotaciones) |
| 117 | Si no se suelta, el contorno azul desaparece a los pocos segundos; hay que retirar y volver a arrastrar | N/A | N/A | N/A | Detalle visual del contorno azul de Miro |
| 118 | Punta soltada en el **borde** = conexión de anclaje: no se recalcula al mover, y la línea puede cruzar las formas | ❌ | ❌ | ❌ | No hay conexión de anclaje al borde: siempre se recalcula |
| 119 | Conectada al punto azul del centro, la línea no cruza los objetos al moverlos | ✅ | ✅ | ✅ | Las flechas entre pasos se trazan de borde a borde y no cruzan las cajas |
| 120 | La conexión se mantiene aunque se muevan los objetos | ✅ | ✅ | ✅ | Las flechas siguen a las cajas al moverlas (probado en v1505/v1506) |
| 121 | Arrastrar la punta de la línea la desconecta y la pega a otro objeto | ✅ | ? | ? | Elegir la flecha y arrastrar su punta a otra caja · compu: flecha c1→c2 elegida (c1:0), punta llevada a c4: ["c4"] |
| 122 | La línea tiene puntos azules y blancos para darle el recorrido que se quiera | ✅ | ? | ? | Arrastrar la flecha corre su codo (un punto de recorrido, no varios) |
| 123 | Doble clic (doble toque en tablet) en los puntos blancos borra quiebres y curvas y resetea la línea | ❌ | ? | ❌ | No hay doble clic para resetear el recorrido (el doble clic escribe la etiqueta) · iPad: doble toque: flecha elegida c1:0, foco BODY (Miro resetea los quiebres; acá no hay quiebres que resetear salvo el codo) |
| 124 | Menú contextual de la línea: puntas, tipo (recta, ortogonal/codo, curva), grosor, color | ❌ | ❌ | ❌ | Flecha libre: recta/codo y sólida/punteada en el panel; sin curva, grosor, color ni puntas; las de pasos no tienen menú |
| 125 | El tamaño de la punta cambia con el grosor de la línea (no tiene control propio) | N/A | N/A | N/A | Sin control de grosor |
| 126 | Flecha en los dos extremos: en el menú elegir None en el inicio y agregar la punta | ❌ | ❌ | ❌ | Sin punta en los dos extremos («Dar vuelta» invierte) |
| 127 | Grosor: menú › Type › grosor | ❌ | ❌ | ❌ | Sin grosor |
| 128 | «Line jumps» (menú › Type): saltito automático donde se cruzan líneas; solo rectas y ortogonales | ❌ | ❌ | ❌ | Sin saltos en los cruces |
| 129 | Borrar: «…» › Delete, o Backspace/Delete | ✅ | ? | ? | Backspace/Supr borra la flecha elegida · compu: flechas de c1 después de Backspace: 0 |
| 130 | Línea bloqueada: no se le cambia tipo, color ni grosor, pero las formas conectadas se siguen moviendo | ❌ | ❌ | ❌ | No hay bloqueo |
| 131 | Las líneas no se pueden ocultar, solo borrar | ✅ | ✅ | ✅ | Las flechas no se ocultan, solo se borran |
| 132 | Mismo estilo a todas: «…» › copiar estilo › `Ctrl+A` › Filter: líneas › «…» › Paste style | ❌ | ❌ | ❌ | Sin copiar estilo ni filtro por tipo |
| 133 | Doble clic en la línea (o clic + `T` desde el menú) empieza a escribir | ❌ | ? | ❌ | Doble clic en la flecha escribe la etiqueta · compu: doble clic sobre la flecha entre pasos (elegida o no): solo llega el mousedown (empezarFlecha corta la propagación y redibuja), nunca el dblclick → editarEtiqueta no se abre. Probable bug |
| 134 | La etiqueta se arrastra a lo largo de la línea | ❌ | ❌ | ❌ | La etiqueta queda fija en su lugar: no se arrastra a lo largo |
| 135 | Una línea admite **varias** etiquetas | ❌ | ❌ | ❌ | Una sola etiqueta por flecha |
| 136 | Etiqueta: tamaño y color desde el menú; se fija horizontal o sigue la curva de la línea | ❌ | ❌ | ❌ | Etiqueta sin tamaño ni color |
| 137 | Borrar etiqueta: seleccionarla y Delete | ? | ? | ? | La etiqueta se borra vaciándola en el doble clic; no se elige sola |
| 138 | No se puede cambiar fuente ni alineación de la etiqueta | ✅ | ✅ | ✅ | Tampoco se cambia fuente ni alineación (igual que Miro) |
| 139 | Línea seleccionada › «Insert shape» mete una forma/tarjeta/objeto entre los dos conectados; solo si hay lugar entre ambos | ❌ | ❌ | ❌ | No hay «Insertar forma» en una flecha |
| 140 | `Enter` con una forma seleccionada la duplica (contradice «Enter = editar» de la tabla de atajos: verificar en vivo) | — | — | N/A | Contradicción de la ayuda: se usa «Enter edita» (ítem 27) |
| 141 | «Switch type» cambia un objeto por otro conservando texto, color y, «donde se pueda», conexiones | ❌ | ❌ | ❌ | La forma de un paso se cambia en su panel, no con «Switch type» |
| 142 | «Wrap as diagram» convierte formas conectadas en un Diagram sin perder conexiones | N/A | N/A | N/A | No hay Diagrams |
| 143 | La cola de un Callout conectada a un objeto queda pegada cuando se mueve cualquiera de los dos | N/A | N/A | N/A | No hay Callouts |

## 8. Formas

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 144 | `S` o la barra › elegir forma › clic en el tablero; o arrastrar desde la barra | ❌ | ✅ | ❌ | «+ Agregar» › elegir forma crea la caja; no se arrastra desde la barra ni hay tecla S · compu: no hace nada |
| 145 | «More shapes» / «All shapes» abre el panel Diagramming; «Manage shapes» agrega packs (Basic, Flowchart, Connectors, Callouts gratis) | N/A | N/A | N/A | Packs de formas de Miro |
| 146 | Al pasar el mouse por una forma del panel muestra su nombre (ej.: «Predefined Process») | ✅ | — | ✅ | Las formas de «+ Agregar» muestran su nombre al pasar el mouse (title) |
| 147 | Estilo: relleno, borde (color, opacidad, grosor, tipo), opacidad, radio de esquinas 0–100+; se estilan varias juntas | ❌ | ❌ | ❌ | Estilo por estado (amarillo/verde/rojo) y color de anotación; sin borde, opacidad ni radio |
| 148 | Seleccionar una forma y escribir mete el texto (tope 6.000 caracteres; sin viñetas) | ❌ | — | ❌ | Elegir y empezar a escribir · compu: título después de escribir: «Tres» / texto después de escribir: «Nota suelta» |
| 149 | Una forma se convierte en tarjeta, texto, nota u otra forma desde el ícono Shape del menú | ❌ | ❌ | ❌ | Sin convertir una forma en texto/nota |
| 150 | «Divider» es solo visual: no se conecta, a diferencia de la línea | N/A | N/A | N/A | No hay divisor |
| 151 | Temas de diagrama arriba de los packs (Basic y Flowchart) | N/A | N/A | N/A | No hay temas |

## 9. Texto

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 152 | `T` › clic › escribir; o arrastrar el texto desde la barra | ❌ | ✅ | ❌ | El texto sale de «+ Agregar › Texto» (se escribe ahí mismo); sin T ni arrastrar desde la barra · compu: no hace nada |
| 153 | Doble clic (o un clic con la herramienta texto) edita y permite formatear una parte | ✅ | ? | ? | Doble clic: el texto se edita en el lugar; el paso se edita en el panel (no en la caja) · compu: texto: TEXTAREA (en el lugar) · paso: INPUT#e_titulo (el paso se escribe en el panel, no en la caja) |
| 154 | Texto seleccionado + escribir reemplaza todo | ❌ | — | ❌ | Elegido + escribir · compu: texto después de escribir: «Nota suelta» |
| 155 | Cambiar fuente o tamaño afecta a toda la caja | N/A | N/A | N/A | Texto plano sin fuente ni tamaño |
| 156 | Guion o número + espacio arranca lista; `Shift+Enter` salto de línea; doble `Enter` termina la lista | ❌ | ❌ | ❌ | Sin listas automáticas |
| 157 | Seleccionar texto y pegar una URL crea el link | ❌ | ❌ | ❌ | Sin links |
| 158 | Tope 6.000 caracteres; si se pega más, Miro crea un Doc | N/A | N/A | N/A | Sin tope ni Docs |

## 10. Notas adhesivas

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 159 | `N`, clic en la barra, arrastrar desde la barra, o clic+arrastrar en el tablero | N/A | N/A | N/A | No hay notas |
| 160 | Seleccionar y escribir agrega texto (~3.000 caracteres); «Auto font size» desde el menú | N/A | N/A | N/A | No hay notas |
| 161 | 24 colores por defecto + colores personalizados compartidos con otros objetos | N/A | N/A | N/A | No hay notas |
| 162 | Borrar: «…» › Delete, o Backspace | N/A | N/A | N/A | No hay notas |
| 163 | Hasta 8 tags por nota; emojis de reacción; etiqueta de autor (apagada por defecto) | N/A | N/A | N/A | No hay notas |
| 164 | Pegar celdas de una planilla ofrece «Paste as sticky notes» (1 nota por celda) | N/A | N/A | N/A | No hay notas |
| 165 | Mismos puntos azules de creación rápida que las formas | N/A | N/A | N/A | No hay notas |

## 11. Frames

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 166 | `F` + clic, arrastrar desde la barra, o clic y arrastrar para dibujarlo | N/A | N/A | N/A | No hay frames |
| 167 | Objetos seleccionados › «…» › «Create frame» los encierra en un frame | N/A | N/A | N/A | No hay frames |
| 168 | Doble clic en el título lo renombra | N/A | N/A | N/A | No hay frames |
| 169 | Clic en el título + Backspace/Delete lo borra | N/A | N/A | N/A | No hay frames |
| 170 | `Ctrl+D` duplica el frame y, si el nombre tiene fecha, la avanza (día +1, año +1) | N/A | N/A | N/A | No hay frames |
| 171 | Copiar y pegar entre frames deja el contenido en la misma posición relativa (desde la esquina superior izquierda) | N/A | N/A | N/A | No hay frames |
| 172 | Los frames siempre quedan detrás de los objetos; no aplican traer al frente / mandar atrás | N/A | N/A | N/A | No hay frames |
| 173 | Color por defecto blanco | N/A | N/A | N/A | No hay frames |
| 174 | Los frames no se conectan con líneas | N/A | N/A | N/A | No hay frames |

## 12. Agrupar / desagrupar

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 175 | `Ctrl+G` o el botón del menú agrupa; el grupo se comporta como un solo objeto pero cada parte sigue editable | ✅ | ✅ | ✅ | Agrupar (atajo y botón de la barrita; en el iPad por probar_flujos_grupos.js) · compu: agrupados 2, después 0 |
| 176 | `Ctrl+Shift+G` desagrupa | ✅ | ✅ | ✅ | Desagrupar · compu: agrupados 2, después 0 |
| 177 | Doble clic + arrastrar mueve un objeto suelto dentro del grupo | ❌ | ? | ❌ | Doble clic + arrastrar mueve uno suelto · compu: doble clic elige c4; arrastrar después mueve c4 [[620,320],[820,440]] c3 [[620,120],[820,240]] |
| 178 | No se agrupan objetos en frames distintos, en tablas, nodos de mind map, Kanban ni USM | N/A | N/A | N/A | No hay frames/tablas |
| 179 | Grupo › «…» › «Save as template» | N/A | N/A | N/A | No hay plantillas |
| 180 | Con teclado, un grupo es contenedor: `Ctrl+Shift+↓` entra, `Ctrl+Shift+↑` sale | ❌ | — | ❌ | Sin navegación de grupos con teclado |

## 13. Bloquear

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 181 | Ícono candado del menú o `Ctrl+Shift+L` bloquea uno o varios | ❌ | ❌ | ❌ | No hay bloqueo · compu: después del atajo c3 se movió igual |
| 182 | Desbloquear: **mantener apretado** el candado del menú, repetir el atajo, o clic derecho › Unlock | ❌ | ❌ | ❌ | No hay bloqueo |
| 183 | Clic derecho en lugar vacío › «Unlock all» desbloquea todo | ❌ | — | ❌ | No hay bloqueo |
| 184 | Bloqueado = no se mueve, no se edita, no se borra por accidente | ❌ | ❌ | ❌ | No hay bloqueo |
| 185 | Bloqueo protegido (escudo, `Ctrl+Shift+P`): solo el dueño/co-dueño que lo puso lo saca; los demás ven un aviso | N/A | N/A | N/A | Bloqueo protegido por dueño: un solo editor |
| 186 | No se bloquea contenido de tablas, Kanban, mind maps, USM ni swimlanes | N/A | N/A | N/A | No hay tablas/Kanban |

## 14. Capas y orden

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 187 | «…» del menú: Bring to front / Send to back / Bring forward / Send backward | ❌ | ❌ | ❌ | Sin traer al frente/mandar atrás (orden fijo: cajas de anotación atrás, el resto adelante) |
| 188 | Atajos PgUp / PgDn (+Shift para un lugar) | ❌ | — | ❌ | PgUp/PgDn · compu: orden de anotaciones: K,T,L,F → K,T,L,F → K,T,L,F |
| 189 | Panel Layers: mover selección a capa nueva o existente, ocultar (ojo), bloquear (candado), duplicar, renombrar con doble clic, reordenar arr | N/A | N/A | N/A | Panel de capas |
| 190 | Con una capa activa, lo nuevo cae en esa capa; la capa Default no se oculta ni se bloquea | N/A | N/A | N/A | Panel de capas |
| 191 | «…» del menú contextual › «Move to Layer» | N/A | N/A | N/A | Panel de capas |

## 15. Duplicar, copiar/pegar, deshacer

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 192 | `Ctrl+D` duplica | ✅ | ✅ | ✅ | Ctrl+D (en el iPad, botón Duplicar del panel/barrita) · compu: paso: 4 → 5 |
| 193 | `Alt+arrastrar` duplica | ❌ | — | ❌ | Alt+arrastrar · compu: pasos 4 → 4, c3 [620,120] → [1060,461] |
| 194 | `Alt+flechas` duplica en esa dirección | ❌ | — | ❌ | Alt+flechas · compu: pasos 4 → 4 |
| 195 | `Ctrl+C`/`Ctrl+V` copia y pega objetos, también entre tableros | ❌ | ❌ | ❌ | Copiar/pegar uno, una anotación y varios; entre flujos el portapapeles es de la pestaña (S.porta) · compu: paso elegido: 4 → 5 / texto elegido: 4 → 5 / dos elegidos (c:c3 c:c4): 4 → 4 |
| 196 | `Ctrl+C` sobre objetos también deja su texto en el portapapeles (varios = separados por salto de línea) | ❌ | — | ❌ | Ctrl+C no deja el texto en el portapapeles del sistema |
| 197 | Copiar/pegar estilo: `Ctrl+Alt+C` / `Ctrl+Alt+V` o desde «…» | ❌ | ❌ | ❌ | Sin copiar/pegar estilo · compu: no hay copiar estilo en el código (sin manejador) |
| 198 | `Ctrl+Backspace` o clic derecho › «Clear content» vacía texto/tags/emojis de notas, formas y tarjetas, conservando estilo | ❌ | ❌ | ❌ | Sin «limpiar contenido» · compu: texto después: «Nota suelta» / no hay menú propio (sale el del navegador) |
| 199 | Deshacer `Ctrl+Z`, rehacer `Ctrl+Shift+Z`, también botones bajo la barra de creación | ✅ | ✅ | ✅ | Atajos y botones ↶ ↷ de la barra de abajo · compu: mover c3, deshacer, rehacer (y Ctrl+Y): [[620,120],[870,269],[620,120],[870,269],[870,269]] |
| 200 | Hasta **30 acciones**, solo de la sesión actual; al recargar se pierde el historial | ✅ | ✅ | ✅ | Historial de la sesión (100 pasos, Miro 30); se pierde al recargar (HIST en memoria) |
| 201 | Solo deshace acciones propias, no las de otros colaboradores | ✅ | ✅ | ✅ | Un solo editor por vez: solo deshace lo propio |
| 202 | Los botones se activan recién después de la primera acción | ✅ | ✅ | ✅ | Botones apagados hasta la primera acción · compu: al abrir, deshacer/rehacer apagados: [true,true] |

## 16. Zoom y desplazamiento

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 203 | Mouse: rueda = zoom | ❌ | — | ❌ | La rueda sola no hace nada: el lienzo tiene overflow:hidden a ≥900 px (CSS línea ~123) y el manejador de rueda solo actúa con Ctrl o Espacio. No choca con nada que Tadeo use · compu: rueda sola: zoom 0.504 → 0.504, scroll 404,404 (la rueda sola no hace nada; Ctrl+rueda hace zoom) |
| 204 | Mouse: botón derecho + arrastrar = panear | ❌ | — | ❌ | Botón derecho + arrastrar · compu: scroll 305,404 → 305,404 |
| 205 | Mouse: Espacio + botón izquierdo = panear; rueda apretada + arrastrar en algunos mouse | ✅ | — | ✅ | Espacio + arrastrar · compu: scroll 305,404 → 505,448 |
| 206 | Trackpad: dos dedos = panear; pellizcar = zoom | ❌ | — | ❌ | Trackpad: pellizcar llega como Ctrl+rueda → zoom; deslizar dos dedos no panea (rueda sin Ctrl = nada) · compu: zoom 0.504 → 3.727 / rueda sola: zoom 0.504 → 0.504, scroll 404,404 (la rueda sola no hace nada; Ctrl+rueda hace zoom) |
| 207 | Modo «Trackpad» en Preferencias: la rueda desplaza y **Ctrl+rueda** hace zoom | ❌ | — | ❌ | Ctrl+rueda hace zoom, pero la rueda sola no desplaza (modo Trackpad a medias) · compu: zoom 0.504 → 3.727 / rueda sola: zoom 0.504 → 0.504, scroll 404,404 (la rueda sola no hace nada; Ctrl+rueda hace zoom) |
| 208 | Modo «Mouse» con trackpad: deslizar dos dedos hace zoom | ❌ | — | ❌ | No hay modo Mouse (dos dedos = zoom) |
| 209 | «Auto-switch» por defecto; se cambia en Preferencias o con clic derecho en el tablero › «Mouse or trackpad» | ❌ | — | ❌ | Sin auto-switch mouse/trackpad |
| 210 | Modo Mano: arrastrar panea sin mover objetos | N/A | N/A | N/A | No hay modo Mano |
| 211 | Clic en el % de zoom (abajo a la derecha): pantalla completa, minimapa, grilla, Object dimensions, «Fit to screen», acercar/alejar, % actual | ❌ | ❌ | ❌ | El % hace «Ajustar» directo, sin menú · compu: el % hace «Ajustar» directo (zoom 0.504 → 0.504); Miro abre un menú (pantalla completa, grilla, ajustar, ±) |
| 212 | Minimapa con `M` o desde los controles; se puede navegar por él y fijarlo | N/A | N/A | N/A | No hay minimapa |
| 213 | `Alt+1` ajusta todo; `Alt+2` va a la selección; `Ctrl+0` 100 % | ❌ | — | ❌ | Alt+1 / Alt+2 / Ctrl+0 · compu: zoom 0.504 → 0.504 → 0.504 / zoom 0.504 → 0.504 → 0.504 → 0.504 |

## 17. Tablet / iPad y táctil

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 214 | Tablet: uno o dos dedos desplazan el lienzo | — | ❌ | ❌ | Con CDP ni uno ni dos dedos desplazan: el lienzo tiene overflow:hidden a ≥900 px (el iPad mide 1024) y no hay paneo propio con el dedo. Confirmar en el iPad real · iPad: scroll 278,416 → 278,416 / scroll 278,416 → 278,416 |
| 215 | Tablet: un toque selecciona un objeto | — | ✅ | ✅ | Un toque elige · iPad: paso c3 · anotación T |
| 216 | Tablet: apretar y mover arrastra un objeto | — | ❌ | ❌ | Apretar y mover arrastra: el paso pide 350 ms quieto antes; la anotación no se arrastra con el dedo · iPad: c3 [[620,120],[620,120]] · scroll 416,416 (hoy hay que dejar apretado 350 ms; si no, scrollea) / K [[900,520,200,120,0],[900,520,200,120,0]] (las anotaciones solo se arrastran con mouse) |
| 217 | Tablet: toque largo y arrastrar sobre el lienzo = selección múltiple | — | ✅ | ✅ | Toque largo + arrastrar = rectángulo (v1504) · iPad: eligió: c:c3 c:c4 |
| 218 | Tablet: pellizcar = zoom | — | ❌ | ❌ | Pellizcar · iPad: zoom del lienzo 0.457 → 0.457 (escala de la página 4) |
| 219 | Pantalla táctil en navegador: arrastrar el lienzo mueve; pellizcar = zoom; apretar largo y arrastrar = seleccionar; Miro distingue táctil de | — | ❌ | ❌ | Táctil en navegador: arrastrar / pellizcar / mantener · iPad: scroll 278,416 → 278,416 / zoom del lienzo 0.457 → 0.457 (escala de la página 4) / eligió: c:c3 c:c4 |
| 220 | En tablet, doble toque en los puntos blancos de una línea la resetea | — | ? | ? | Doble toque en la línea · iPad: doble toque: flecha elegida c1:0, foco BODY (Miro resetea los quiebres; acá no hay quiebres que resetear salvo el codo) |
| 221 | Lápiz (Apple Pencil, etc.) se reconoce como lápiz: con el lápiz se dibuja y con los dedos se selecciona y mueve; se cambia en «Only draw wit | N/A | N/A | N/A | No hay lápiz para dibujar |
| 222 | Palm rejection soportado con Apple Pencil en iPad y S Pen en Android | N/A | N/A | N/A | No hay lápiz |
| 223 | En táctil no se pueden reordenar herramientas de la barra ni frames del panel | N/A | N/A | N/A | No hay barra reordenable |
| 224 | Celular: abre en modo solo-vista; deslizar panea; toque largo + arrastrar selecciona varios; pellizcar zoom; doble toque acerca; doble toque | N/A | N/A | N/A | Celular solo-vista: Flujos se usa en compu y iPad |
| 225 | Celular: seleccionar + «Edit» edita; doble toque agrega texto; toque largo sobre un objeto lo mueve al instante | N/A | N/A | N/A | Celular |
| 226 | Celular: conector = seleccionar › Edit › arrastrar el punto azul de abajo hasta el otro objeto; borrar con la papelera de la barra inferior | N/A | N/A | N/A | Celular |
| 227 | Celular: opciones del objeto (Copy, Lock…) en los tres puntos verticales de la barra inferior; pegar desde «+» › Paste | N/A | N/A | N/A | Celular |
| 228 | Pantallas interactivas: un solo punto de contacto; con lápiz activo pasa a herramienta Lápiz y se navega con el dedo | N/A | N/A | N/A | Pantallas interactivas |

## 18. Menú contextual de la selección (barrita flotante)

| # | Ítem | Compu | iPad | Estado | Nota |
|---|---|---|---|---|---|
| 229 | Aparece en horizontal **arriba** del objeto al seleccionarlo | ❌ | ? | ❌ | La barrita sale arriba con varios; con uno solo se usa el panel de la derecha (no hay barrita) · compu: barrita flotante con un paso: false, con una anotación: false (con uno se usa el panel de la derecha) / la barrita queda arriba de la selección |
| 230 | Mantener Shift lo oculta | ❌ | — | ❌ | Shift oculta la barrita · compu: barrita false → con Shift apretado false |
| 231 | Con varios seleccionados: Filter (por tipo), Align objects, Group, Lock, Cluster objects | ❌ | ? | ❌ | Hay Agrupar, Alinear, Duplicar, Borrar; faltan Filtrar y Bloquear (Cluster N/A) · compu: botones: Agrupar · Alinear ▾ · Duplicar · Borrar · Izquierda · Centro · Derecha · Arriba · Medio · Abajo · Distribuir en vertical · Distribuir en horizontal |
| 232 | Ícono gris de Auto layout arriba a la derecha de la selección múltiple | ❌ | ❌ | ❌ | Sin ícono de Auto layout |
| 233 | Forma: Switch type / ícono Shape, «Border style, opacity, corners, and color», texto (tamaño, fuente, estilo, alineación, color, resaltado) | ❌ | ❌ | ❌ | La forma y el estilo del paso se cambian en el panel, no en una barrita |
| 234 | Línea: puntas, Type (recta/ortogonal/curva, grosor, Line jumps), color, Insert shape, texto (`T`) | ❌ | ❌ | ❌ | La flecha no tiene barrita (flecha de pasos: nada; libre: panel) |
| 235 | Nota: forma de la nota, color, tag, emoji, show author, Auto font size, Align | N/A | N/A | N/A | No hay notas |
| 236 | Texto: fuente, color, opacidad, alineación, tamaño, resaltado, Insert link, add list, Translate | ❌ | ❌ | ❌ | El texto no tiene barrita de formato |
| 237 | Lock (y escudo de bloqueo protegido cuando está bloqueado) | ❌ | ❌ | ❌ | Sin candado |
| 238 | Varias formas conectadas: «Wrap as diagram» | N/A | N/A | N/A | No hay Diagrams |
| 239 | «…» (más): Delete, Bring to front / Send to back / Bring forward / Send backward, Copy / Paste, Copy style / Paste style, Copy as image, Cre | ❌ | ❌ | ❌ | Sin menú «…»: borrar/duplicar están; faltan orden, copiar/pegar, estilo, imagen |
| 240 | Frame: color, tamaño, ojo para ocultar, Styles | N/A | N/A | N/A | No hay frames |
| 241 | Clic derecho sobre objeto: Clear content, Unlock | ❌ | — | ❌ | Clic derecho sobre objeto: menú del navegador · compu: no hay menú propio (sale el del navegador) |
| 242 | Clic derecho en lugar vacío: Snap to grid, Unlock all, Mouse or trackpad | ❌ | — | ❌ | Clic derecho en el vacío: menú del navegador · compu: no hay menú propio (sale el del navegador) |

