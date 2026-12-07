// Arma _tools/pruebas/miro-paridad.md: une lo probado en vivo (la salida JSON de auditar_miro.js) con lo clasificado
// leyendo el código. Uso:
//   node _tools/pruebas/auditar_miro.js > /tmp/r.json   (con FLUJOS_HTML=… para una versión congelada)
//   node _tools/pruebas/miro_paridad_armar.js /tmp/r.json v1507
// Cada ítem del checklist (en orden, 1..242) tiene: c = compu, i = iPad. Un estado fijo ('✅' '❌' 'N/A' '?' '—') o una
// clave de la auditoría en vivo ('@clave' o varias '@a|@b': ❌ si alguna da ❌). '—' = no corresponde en ese aparato
// (por ejemplo, un atajo de teclado en el iPad). p = categoría de prioridad; x = choca con algo que Tadeo ya usa.
const fs = require('fs'), path = require('path');
const R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), VER = process.argv[3] || '';
const lineas = fs.readFileSync(path.join(__dirname, 'miro-checklist.md'), 'utf8').split(/\r?\n/);
const NA = (n, p) => ({ c: 'N/A', i: 'N/A', n, p: p || 'fue' });
const K = (c, n, p, x) => ({ c, i: '—', n, p, x });          // de teclado: en el iPad no corresponde
const C = {
  1: K('@tecla V|@tecla H', 'No hay herramienta Seleccionar/Mano: el mouse siempre selecciona y el vacío arma el rectángulo', 'zoo'),
  2: K('@tecla T', 'Texto se agrega desde «+ Agregar › Anotaciones»; la T no hace nada', 'tex'),
  3: NA('Flujos no tiene notas adhesivas'), 4: K('@tecla S', 'Las formas están en «+ Agregar»; la S no la abre', 'fue'),
  5: K('@tecla R', 'Sin herramienta rectángulo. Ojo: en Flujos la R con algo elegido gira 90° (choca)', 'fue', 'R = girar 90° hoy'),
  6: K('@tecla O', 'Sin herramienta óvalo', 'fue'),
  7: K('@tecla L', 'La flecha libre se crea desde «+ Agregar › Flecha»; la L no hace nada', 'con'),
  8: NA('No hay tarjetas'), 9: NA('No hay lápiz'), 10: NA('No hay goma'), 11: NA('No hay comentarios'), 12: NA('No hay frames (la «caja» de anotación cumple el papel)'), 13: NA('No hay minimapa'),
  14: K('@tecla 1|@tecla 2', 'Los números no cambian de herramienta (Flujos no tiene barra de herramientas numerada)', 'fue'),
  15: K('❌', 'No hay paleta de comandos (Ctrl+K)', 'fue'), 16: NA('Modo bulk de notas: no hay notas'), 17: NA('No hay tarjetas'), 18: NA('No hay comentarios'),
  19: K('❌', 'No hay lista de atajos (F1 / «?»)', 'bar'),
  20: K('@Ctrl+Z / Ctrl+Shift+Z', 'Deshacer/rehacer con teclado', 'des'),
  21: K('@Ctrl+C / Ctrl+V|@Ctrl+X', 'Copiar/pegar y cortar', 'cop'),
  22: K('@Ctrl+D', 'Duplicar', 'dup'), 23: K('@Alt+arrastrar', 'Alt+arrastrar', 'dup'), 24: K('@Alt+flechas', 'Alt+flechas', 'dup'),
  25: K('@Ctrl+clic suma', 'Ctrl+clic', 'sel'), 26: K('@Ctrl+A', 'Seleccionar todo', 'sel'), 27: K('@Enter edita|@Enter edita anotación', 'Enter edita', 'tex'),
  28: K('@Esc deselecciona', 'Esc', 'sel'), 29: K('@Backspace borra', 'Backspace no borra nada (solo una flecha elegida). Supr borra la anotación, pero un paso no se borró en la prueba (el «Borrar» del panel pide un segundo toque)', 'sel'),
  30: K('@Ctrl+G / Ctrl+Shift+G', 'Agrupar con teclado', 'agr'),
  31: K('@Ctrl+Shift+L', 'No hay bloqueo (la prueba mira si el objeto queda quieto)', 'blo'), 32: K('❌', 'No hay bloqueo protegido', 'blo'),
  33: K('@PgUp / PgDn', 'Traer al frente / adelantar', 'cap'), 34: K('@PgUp / PgDn', 'Mandar al fondo / atrasar', 'cap'),
  35: NA('Crear tablero nuevo: no aplica'), 36: K('❌', 'No hay links en los objetos', 'fue'), 37: K('@Ctrl+Backspace', 'Limpiar contenido', 'tex'),
  38: K('@Flechas mueven', 'Flechas del teclado mueven lo elegido', 'mov'),
  39: K('@Ctrl+± / Ctrl+0', 'Zoom con teclado (hoy solo los botones − / +)', 'zoo'), 40: K('@Alt+1 / Alt+2', 'Ajustar con teclado (hoy el botón del %)', 'zoo'), 41: K('@Alt+1 / Alt+2', 'Zoom a la selección', 'zoo'),
  42: K('@Espacio+arrastrar', 'Espacio + arrastrar panea', 'zoo'),
  43: K('@tecla G', 'Grilla de puntos siempre visible; sin atajo para ocultarla', 'gui'),
  44: K('@Ctrl+F', 'No hay buscar en el lienzo (Ctrl+F abre el del navegador)', 'fue'),
  45: K('❌', 'Texto plano: no hay negrita/itálica/subrayado (cambiaría el modelo de datos)', 'tex'),
  46: K('@Tab recorre', 'Tab no recorre los objetos', 'sel'), 47: K('❌', 'Ctrl+flechas no salta entre objetos', 'sel'),
  48: K('❌', 'Sin navegación por contenedores (grupos) con teclado', 'agr'),
  49: K('@Enter edita|@Esc deselecciona', 'Enter edita / Esc sale', 'tex'),
  50: K('❌', 'Las barras no se recorren con Tab/flechas como en Miro (son botones sueltos)', 'bar'), 51: NA('App de escritorio de Miro'),
  52: K('@Ctrl+Alt+C / V estilo', 'Copiar/pegar estilo', 'cop'), 53: K('❌', 'No copia la selección como imagen', 'cop'), 54: K('❌', 'Sin lista de conectores (Ctrl+.)', 'con'),
  55: K('@Flechas mueven', 'Shift+flecha mueve más', 'mov'), 56: K('❌', 'Ctrl+Alt+Shift+flecha no suma a la selección', 'sel'),
  57: K('❌', 'Ctrl+Alt+Shift+± no agranda/achica lo elegido', 'red'), 58: K('❌', 'Ctrl+Enter no lleva al menú contextual', 'bar'),
  59: K('❌', 'Sin saltos al primero/último del contenedor', 'agr'), 60: K('❌', 'Sin foco de teclado en el tablero (B)', 'zoo'), 61: NA('No hay comentarios'), 62: K('❌', 'No hay atajos de una tecla que apagar', 'fue'),
  63: { c: '@rectángulo toca|@rectángulo anotaciones', i: '@iPad: mantener y arrastrar = rectángulo', n: 'Rectángulo: toma todo lo que toca (la caja de anotación, solo si queda adentro)', p: 'sel' },
  64: { c: '@Shift+clic suma|@Ctrl+clic suma', i: '❌', n: 'Shift/Ctrl+clic suman; en el iPad no hay forma de sumar de a uno', p: 'sel' },
  65: { c: '@clic largo = precisa', i: '—', n: 'Mantener y arrastrar = selección precisa (≥90 %)', p: 'sel' },
  66: { c: '✅', i: '✅', n: 'Un clic en cualquier parte del objeto lo elige (por código: mousedown en [data-caja] / [data-anot])', p: 'sel' },
  67: NA('No hay lazo', 'sel'), 68: NA('No hay lazo', 'sel'),
  69: { c: '@Ctrl+A', i: '—', n: 'Seleccionar todo', p: 'sel' },
  70: { c: '@barrita: Filtrar / Bloquear', i: '❌', n: 'No hay «Filtrar» por tipo en la barrita', p: 'bar' },
  71: { c: '❌', i: '❌', n: 'No hay bloqueo', p: 'blo' },
  72: { c: '@doble clic en grupo', i: '?', n: 'Doble clic sobre un miembro lo elige suelto y se arrastra solo', p: 'agr' },
  73: NA('No hay modo Mano (el arrastre del vacío siempre selecciona)', 'zoo'),
  74: { c: '❌', i: '❌', n: 'No hay herramientas Seleccionar/Mano en la barra', p: 'zoo' },
  75: { c: '✅', i: '✅', n: 'Por código: «+ Agregar» crea una y vuelve a seleccionar; la flecha libre termina con el segundo clic', p: 'fue' },
  76: { c: '@varios se mueven juntos|@varios se redimensionan juntos', i: '?', n: 'Mover varios juntos sí; redimensionar varios juntos no (con 2 elegidas no hay tiradores)', p: 'red' },
  77: { c: '@Flechas mueven', i: '—', n: 'Flechas del teclado', p: 'mov' },
  78: NA('No hay frames'), 79: NA('No hay frames'), 80: NA('No hay frames'), 81: NA('No hay frames'),
  82: { c: '❌', i: '❌', n: 'No hay bloqueo', p: 'blo' },
  83: { c: '@esquina estira', i: '@iPad: estirar con el dedo', n: 'Tiradores de esquina', p: 'red' },
  84: { c: '@Shift mantiene proporción', i: '—', n: 'Shift al estirar', p: 'red' },
  85: { c: '@Alt desde el centro', i: '—', n: 'Alt al estirar', p: 'red' },
  86: { c: '@lado estira un eje', i: '?', n: 'Tirador del lado', p: 'red' },
  87: { c: '@texto: bordes izq y der', i: '❌', n: 'El texto tiene un solo tirador (derecha) y no hay punto de tamaño de letra', p: 'red' },
  88: NA('No hay frames'),
  89: { c: '❌', i: '❌', n: 'Sin rótulo ancho×alto ni guías de tamaño al estirar', p: 'red' },
  90: { c: '❌', i: '❌', n: 'Sin tamaño exacto en px (la llave/caja tienen Giro numérico, no tamaño)', p: 'red' },
  91: { c: '❌', i: '—', n: 'Alt + pasar por encima no muestra distancias (sí salen al arrastrar)', p: 'gui' },
  92: { c: '❌', i: '❌', n: 'El zoom llega a 400 % (Miro 2000 %)', p: 'zoo' },
  93: NA('No hay imágenes'),
  94: { c: '@girar: dónde está', i: '❌', n: 'El círculo de girar está arriba al medio; en Miro abajo a la izquierda', p: 'rot', x: 'Tadeo gira con el círculo de arriba desde el 6/12' },
  95: { c: '@girar: texto', i: '❌', n: 'Llave y caja de anotación giran; el texto no; los pasos no giran a propósito (romperían las flechas)', p: 'rot' },
  96: NA('No hay Kanban/mind map/tablas'),
  97: { c: '❌', i: '❌', n: 'Las guías siempre están prendidas: no hay preferencia para apagarlas', p: 'gui' },
  98: { c: '@guías: alinear', i: '?', n: 'Guías de alineación y de espacio igual (v1506/v1507); en el iPad no se pudo probar arrastrando anotaciones', p: 'gui' },
  99: { c: '@tecla G', i: '❌', n: 'Grilla de puntos fija: no se elige ninguna/líneas/puntos', p: 'gui' },
  100: { c: '❌', i: '❌', n: 'El imán a la grilla está siempre (sin interruptor ni clic derecho)', p: 'gui' },
  101: { c: '@Ctrl apaga la grilla', i: '—', n: 'Ctrl al arrastrar', p: 'gui' },
  102: { c: '@Alinear del menú', i: '✅', n: 'Alinear ▾ en la barrita (v1505); en el iPad probado por probar_flujos_alinear.js', p: 'gui' },
  103: { c: '✅', i: '✅', n: 'Un grupo entero cuenta como una sola unidad: no se desarma al alinear (unidadesAlinear)', p: 'gui' },
  104: { c: '❌', i: '❌', n: 'No hay ícono de Auto layout (Distribuir está adentro de Alinear ▾)', p: 'gui' },
  105: NA('No hay notas'), 106: NA('No hay notas'),
  107: { c: '@tecla L', i: '❌', n: 'Sin herramienta/tecla de línea: la flecha libre sale de «+ Agregar»', p: 'con' },
  108: { c: '@flecha: arrastrar el punto a otro objeto', i: '?', n: 'Los «+» de la caja crean, no conectan: arrastrar el «+» hasta otra caja no dibuja la flecha', p: 'con' },
  109: { c: '❌', i: '—', n: 'Pasar el mouse por el «+» no muestra vista previa', p: 'con' },
  110: { c: '❌', i: '❌', n: 'El «+» no propone una línea hacia el objeto cercano', p: 'con' },
  111: { c: '@flecha: clic en el punto crea conectado|@flecha: arrastrar el punto a otro objeto', i: '?', n: 'Clic en el «+» crea la caja conectada; arrastrarlo no conecta', p: 'con' },
  112: { c: '✅', i: '✅', n: 'La flecha libre se engancha a pasos y anotaciones (objetoBajo)', p: 'con' },
  113: { c: '@flecha libre: Shift recta', i: '—', n: 'Shift al dibujar', p: 'con' },
  114: { c: '❌', i: '—', n: 'Ctrl al mover la punta no evita el enganche', p: 'con' },
  115: { c: '❌', i: '—', n: 'Sin conectar con teclado', p: 'con' },
  116: { c: '✅', i: '?', n: 'Punta de flecha libre soltada sobre el cuerpo → se engancha a la caja y la sigue (por código y probar_flujos_anotaciones)', p: 'con' },
  117: NA('Detalle visual del contorno azul de Miro', 'con'),
  118: { c: '❌', i: '❌', n: 'No hay conexión de anclaje al borde: siempre se recalcula', p: 'con' },
  119: { c: '✅', i: '✅', n: 'Las flechas entre pasos se trazan de borde a borde y no cruzan las cajas', p: 'con' },
  120: { c: '✅', i: '✅', n: 'Las flechas siguen a las cajas al moverlas (probado en v1505/v1506)', p: 'con' },
  121: { c: '@flecha: mover la punta', i: '?', n: 'Elegir la flecha y arrastrar su punta a otra caja', p: 'con' },
  122: { c: '✅', i: '?', n: 'Arrastrar la flecha corre su codo (un punto de recorrido, no varios)', p: 'con' },
  123: { c: '❌', i: '@iPad: doble toque en la línea', n: 'No hay doble clic para resetear el recorrido (el doble clic escribe la etiqueta)', p: 'con' },
  124: { c: '❌', i: '❌', n: 'Flecha libre: recta/codo y sólida/punteada en el panel; sin curva, grosor, color ni puntas; las de pasos no tienen menú', p: 'con' },
  125: NA('Sin control de grosor', 'con'), 126: { c: '❌', i: '❌', n: 'Sin punta en los dos extremos («Dar vuelta» invierte)', p: 'con' },
  127: { c: '❌', i: '❌', n: 'Sin grosor', p: 'con' }, 128: { c: '❌', i: '❌', n: 'Sin saltos en los cruces', p: 'con' },
  129: { c: '@flecha: Supr / Backspace', i: '?', n: 'Backspace/Supr borra la flecha elegida', p: 'con' },
  130: { c: '❌', i: '❌', n: 'No hay bloqueo', p: 'blo' }, 131: { c: '✅', i: '✅', n: 'Las flechas no se ocultan, solo se borran', p: 'con' },
  132: { c: '❌', i: '❌', n: 'Sin copiar estilo ni filtro por tipo', p: 'cop' },
  133: { c: '@flecha: doble clic escribe', i: '?', n: 'Doble clic en la flecha escribe la etiqueta', p: 'con' },
  134: { c: '❌', i: '❌', n: 'La etiqueta queda fija en su lugar: no se arrastra a lo largo', p: 'con' },
  135: { c: '❌', i: '❌', n: 'Una sola etiqueta por flecha', p: 'con' },
  136: { c: '❌', i: '❌', n: 'Etiqueta sin tamaño ni color', p: 'con' },
  137: { c: '?', i: '?', n: 'La etiqueta se borra vaciándola en el doble clic; no se elige sola', p: 'con' },
  138: { c: '✅', i: '✅', n: 'Tampoco se cambia fuente ni alineación (igual que Miro)', p: 'con' },
  139: { c: '❌', i: '❌', n: 'No hay «Insertar forma» en una flecha', p: 'con' },
  140: { c: '—', i: '—', n: 'Contradicción de la ayuda: se usa «Enter edita» (ítem 27)', p: 'tex' },
  141: { c: '❌', i: '❌', n: 'La forma de un paso se cambia en su panel, no con «Switch type»', p: 'fue' },
  142: NA('No hay Diagrams'), 143: NA('No hay Callouts'),
  144: { c: '@tecla S', i: '✅', n: '«+ Agregar» › elegir forma crea la caja; no se arrastra desde la barra ni hay tecla S', p: 'fue' },
  145: NA('Packs de formas de Miro'), 146: { c: '✅', i: '—', n: 'Las formas de «+ Agregar» muestran su nombre al pasar el mouse (title)', p: 'fue' },
  147: { c: '❌', i: '❌', n: 'Estilo por estado (amarillo/verde/rojo) y color de anotación; sin borde, opacidad ni radio', p: 'fue' },
  148: { c: '@elegir paso y escribir|@elegir y escribir reemplaza', i: '—', n: 'Elegir y empezar a escribir', p: 'tex' },
  149: { c: '❌', i: '❌', n: 'Sin convertir una forma en texto/nota', p: 'fue' }, 150: NA('No hay divisor'), 151: NA('No hay temas'),
  152: { c: '@tecla T', i: '✅', n: 'El texto sale de «+ Agregar › Texto» (se escribe ahí mismo); sin T ni arrastrar desde la barra', p: 'tex' },
  153: { c: '@doble clic edita', i: '?', n: 'Doble clic: el texto se edita en el lugar; el paso se edita en el panel (no en la caja)', p: 'tex' },
  154: { c: '@elegir y escribir reemplaza', i: '—', n: 'Elegido + escribir', p: 'tex' },
  155: NA('Texto plano sin fuente ni tamaño', 'tex'), 156: { c: '❌', i: '❌', n: 'Sin listas automáticas', p: 'tex' }, 157: { c: '❌', i: '❌', n: 'Sin links', p: 'tex' }, 158: NA('Sin tope ni Docs', 'tex'),
  159: NA('No hay notas'), 160: NA('No hay notas'), 161: NA('No hay notas'), 162: NA('No hay notas'), 163: NA('No hay notas'), 164: NA('No hay notas'), 165: NA('No hay notas'),
  166: NA('No hay frames'), 167: NA('No hay frames'), 168: NA('No hay frames'), 169: NA('No hay frames'), 170: NA('No hay frames'), 171: NA('No hay frames'), 172: NA('No hay frames'), 173: NA('No hay frames'), 174: NA('No hay frames'),
  175: { c: '@Ctrl+G / Ctrl+Shift+G', i: '✅', n: 'Agrupar (atajo y botón de la barrita; en el iPad por probar_flujos_grupos.js)', p: 'agr' },
  176: { c: '@Ctrl+G / Ctrl+Shift+G', i: '✅', n: 'Desagrupar', p: 'agr' },
  177: { c: '@doble clic en grupo', i: '?', n: 'Doble clic + arrastrar mueve uno suelto', p: 'agr' },
  178: NA('No hay frames/tablas'), 179: NA('No hay plantillas'), 180: { c: '❌', i: '—', n: 'Sin navegación de grupos con teclado', p: 'agr' },
  181: { c: '@Ctrl+Shift+L', i: '❌', n: 'No hay bloqueo', p: 'blo' }, 182: { c: '❌', i: '❌', n: 'No hay bloqueo', p: 'blo' }, 183: { c: '❌', i: '—', n: 'No hay bloqueo', p: 'blo' },
  184: { c: '❌', i: '❌', n: 'No hay bloqueo', p: 'blo' }, 185: NA('Bloqueo protegido por dueño: un solo editor', 'blo'), 186: NA('No hay tablas/Kanban', 'blo'),
  187: { c: '❌', i: '❌', n: 'Sin traer al frente/mandar atrás (orden fijo: cajas de anotación atrás, el resto adelante)', p: 'cap' },
  188: { c: '@PgUp / PgDn', i: '—', n: 'PgUp/PgDn', p: 'cap' }, 189: NA('Panel de capas', 'cap'), 190: NA('Panel de capas', 'cap'), 191: NA('Panel de capas', 'cap'),
  192: { c: '@Ctrl+D', i: '✅', n: 'Ctrl+D (en el iPad, botón Duplicar del panel/barrita)', p: 'dup' },
  193: { c: '@Alt+arrastrar', i: '—', n: 'Alt+arrastrar', p: 'dup' }, 194: { c: '@Alt+flechas', i: '—', n: 'Alt+flechas', p: 'dup' },
  195: { c: '@Ctrl+C / Ctrl+V|@Ctrl+C / Ctrl+V anotación|@Ctrl+C / Ctrl+V varios', i: '❌', n: 'Copiar/pegar uno, una anotación y varios; entre flujos el portapapeles es de la pestaña (S.porta)', p: 'cop' },
  196: { c: '❌', i: '—', n: 'Ctrl+C no deja el texto en el portapapeles del sistema', p: 'cop' },
  197: { c: '@Ctrl+Alt+C / V estilo', i: '❌', n: 'Sin copiar/pegar estilo', p: 'cop' },
  198: { c: '@Ctrl+Backspace|@clic derecho', i: '❌', n: 'Sin «limpiar contenido»', p: 'tex' },
  199: { c: '@Ctrl+Z / Ctrl+Shift+Z', i: '✅', n: 'Atajos y botones ↶ ↷ de la barra de abajo', p: 'des' },
  200: { c: '✅', i: '✅', n: 'Historial de la sesión (100 pasos, Miro 30); se pierde al recargar (HIST en memoria)', p: 'des' },
  201: { c: '✅', i: '✅', n: 'Un solo editor por vez: solo deshace lo propio', p: 'des' },
  202: { c: '@botones de deshacer', i: '✅', n: 'Botones apagados hasta la primera acción', p: 'des' },
  203: { c: '@rueda = zoom', i: '—', n: 'La rueda sola no hace nada: el lienzo tiene overflow:hidden a ≥900 px (CSS línea ~123) y el manejador de rueda solo actúa con Ctrl o Espacio. No choca con nada que Tadeo use', p: 'zoo' },
  204: { c: '@botón derecho panea', i: '—', n: 'Botón derecho + arrastrar', p: 'zoo' },
  205: { c: '@Espacio+arrastrar', i: '—', n: 'Espacio + arrastrar', p: 'zoo' },
  206: { c: '@Ctrl+rueda = zoom|@rueda = zoom', i: '—', n: 'Trackpad: pellizcar llega como Ctrl+rueda → zoom; deslizar dos dedos no panea (rueda sin Ctrl = nada)', p: 'zoo' },
  207: { c: '@Ctrl+rueda = zoom|@rueda = zoom', i: '—', n: 'Ctrl+rueda hace zoom, pero la rueda sola no desplaza (modo Trackpad a medias)', p: 'zoo' },
  208: { c: '❌', i: '—', n: 'No hay modo Mouse (dos dedos = zoom)', p: 'zoo' }, 209: { c: '❌', i: '—', n: 'Sin auto-switch mouse/trackpad', p: 'zoo' },
  210: NA('No hay modo Mano', 'zoo'),
  211: { c: '@clic en el %', i: '❌', n: 'El % hace «Ajustar» directo, sin menú', p: 'zoo' }, 212: NA('No hay minimapa'),
  213: { c: '@Alt+1 / Alt+2|@Ctrl+± / Ctrl+0', i: '—', n: 'Alt+1 / Alt+2 / Ctrl+0', p: 'zoo' },
  214: { c: '—', i: '@iPad: un dedo en el vacío desplaza|@iPad: dos dedos desplazan', n: 'Con CDP ni uno ni dos dedos desplazan: el lienzo tiene overflow:hidden a ≥900 px (el iPad mide 1024) y no hay paneo propio con el dedo. Confirmar en el iPad real', p: 'ipa' },
  215: { c: '—', i: '@iPad: un toque elige', n: 'Un toque elige', p: 'ipa' },
  216: { c: '—', i: '@iPad: apretar y mover (paso, sin esperar)|@iPad: mover anotación', n: 'Apretar y mover arrastra: el paso pide 350 ms quieto antes; la anotación no se arrastra con el dedo', p: 'ipa' },
  217: { c: '—', i: '@iPad: mantener y arrastrar = rectángulo', n: 'Toque largo + arrastrar = rectángulo (v1504)', p: 'ipa' },
  218: { c: '—', i: '@iPad: pellizcar = zoom', n: 'Pellizcar', p: 'ipa' },
  219: { c: '—', i: '@iPad: un dedo en el vacío desplaza|@iPad: pellizcar = zoom|@iPad: mantener y arrastrar = rectángulo', n: 'Táctil en navegador: arrastrar / pellizcar / mantener', p: 'ipa' },
  220: { c: '—', i: '@iPad: doble toque en la línea', n: 'Doble toque en la línea', p: 'ipa' },
  221: NA('No hay lápiz para dibujar'), 222: NA('No hay lápiz'), 223: NA('No hay barra reordenable'), 224: NA('Celular solo-vista: Flujos se usa en compu y iPad'), 225: NA('Celular'), 226: NA('Celular'), 227: NA('Celular'), 228: NA('Pantallas interactivas'),
  229: { c: '@barrita con uno|@barrita: arriba', i: '?', n: 'La barrita sale arriba con varios; con uno solo se usa el panel de la derecha (no hay barrita)', p: 'bar' },
  230: { c: '@Shift oculta la barrita', i: '—', n: 'Shift oculta la barrita', p: 'bar' },
  231: { c: '@barrita: Filtrar / Bloquear', i: '?', n: 'Hay Agrupar, Alinear, Duplicar, Borrar; faltan Filtrar y Bloquear (Cluster N/A)', p: 'bar' },
  232: { c: '❌', i: '❌', n: 'Sin ícono de Auto layout', p: 'gui' },
  233: { c: '❌', i: '❌', n: 'La forma y el estilo del paso se cambian en el panel, no en una barrita', p: 'bar' },
  234: { c: '❌', i: '❌', n: 'La flecha no tiene barrita (flecha de pasos: nada; libre: panel)', p: 'bar' },
  235: NA('No hay notas'), 236: { c: '❌', i: '❌', n: 'El texto no tiene barrita de formato', p: 'bar' },
  237: { c: '❌', i: '❌', n: 'Sin candado', p: 'blo' }, 238: NA('No hay Diagrams'),
  239: { c: '❌', i: '❌', n: 'Sin menú «…»: borrar/duplicar están; faltan orden, copiar/pegar, estilo, imagen', p: 'bar' },
  240: NA('No hay frames'),
  241: { c: '@clic derecho', i: '—', n: 'Clic derecho sobre objeto: menú del navegador', p: 'bar' },
  242: { c: '@clic derecho', i: '—', n: 'Clic derecho en el vacío: menú del navegador', p: 'bar' }
};
// (6/12, tandas 3 a 5) Lo que ya hace Flujos, probado en compu con teclas y mouse reales por su prueba. En el iPad, si no
// se probó con toques, queda «?» (no se da por igual lo que no se vio).
const HECHO = {
  'probar_flujos_miro3.js': [7, 107, 109, 110, 111, 113, 114, 2, 152, 148, 154, 37, 198, 1, 74, 43, 99, 97, 100, 211, 209, 208, 92, 89, 19, 196],
  'probar_flujos_miro4.js': [31, 32, 71, 82, 181, 182, 183, 184, 237, 130, 33, 34, 187, 241, 242, 239, 229, 70, 231, 52, 197, 132, 124, 126, 127, 123],
  'probar_flujos_miro5.js': [46, 47, 56, 48, 59, 180, 72, 177, 45, 156, 157, 87, 57, 90, 139, 50, 60, 195],
  'probar_flujos_miro6.js': [95, 76, 233, 234, 236, 54, 58],
  'probar_flujos_miro7.js': [65, 91, 104, 232, 115],
  'probar_flujos_miro8.js': [118, 128, 134, 135, 136, 53],
  'probar_flujos_miro9.js': [4, 5, 6, 44, 62, 149, 141]
};
for (const [prueba, ns] of Object.entries(HECHO)) ns.forEach(n => {
  const k = C[n]; if (!k) throw Error('HECHO: no existe el ítem ' + n);
  C[n] = Object.assign({}, k, { c: '✅', i: k.i === '—' || k.i === 'N/A' || k.i === '✅' ? k.i : '?', n: 'Hecho (tandas 3-10), probado por ' + prueba + '. Antes: ' + k.n, x: undefined });
});
// Probados con toques reales en el iPad (probar_flujos_miro6.js, sección 5).
[216, 64].forEach(n => { C[n] = Object.assign({}, C[n], { i: '✅', n: 'Con el dedo: probado por probar_flujos_miro6.js (arrastra sin esperar; «Sumar» elige de a una). Antes: ' + C[n].n }); });
C[94] = Object.assign({}, C[94], { i: '?', x: undefined, n: 'El círculo está abajo a la izquierda desde v1508 (decidió el Organizador: gana Miro); en el iPad es el mismo CSS, sin prueba con toques' });
const PRIO = [['sel', 'Seleccionar'], ['mov', 'Mover'], ['red', 'Redimensionar'], ['rot', 'Rotar'], ['gui', 'Guías y alinear'], ['con', 'Conectores y flechas'], ['tex', 'Editar texto'], ['dup', 'Duplicar'], ['cop', 'Copiar y pegar'], ['des', 'Deshacer'], ['zoo', 'Zoom y desplazamiento'], ['ipa', 'Gestos de iPad'], ['bar', 'Barrita de la selección'], ['agr', 'Agrupar'], ['cap', 'Capas'], ['blo', 'Bloquear'], ['fue', 'Fuera de prioridad']];
const resolver = v => {
  if (!v || v[0] !== '@') return { e: v, nota: '' };
  const r = v.split('|').map(k => R[k.replace(/^@/, '')]).filter(Boolean);
  if (!r.length) return { e: '?', nota: 'sin dato en vivo (' + v + ')' };
  const e = r.some(x => x.estado === '❌') ? '❌' : r.some(x => x.estado === '?') ? '?' : '✅';
  return { e, nota: r.map(x => x.nota).join(' / ') };
};
const total = (c, i) => { const v = [c, i].filter(x => x !== '—'); if (v.includes('❌')) return '❌'; if (v.length && v.every(x => x === 'N/A')) return 'N/A'; if (v.includes('?')) return '?'; return v.length ? '✅' : 'N/A'; };
let sec = '', n = 0; const filas = {}, orden = [], items = [];
for (const l of lineas) {
  if (/^## /.test(l)) { sec = l.replace(/^## /, ''); if (!/Sin fuente/.test(sec)) { filas[sec] = []; orden.push(sec); } continue; }
  if (!/^- \[ \]/.test(l)) continue;
  n++; const txt = l.replace(/^- \[ \] /, '').replace(/ — https.*$/, '').replace(/\|/g, '/');
  const k = C[n]; if (!k) throw Error('falta clasificar el ítem ' + n + ': ' + txt);
  const c = resolver(k.c), i = resolver(k.i), e = total(c.e, i.e);
  const nota = [k.n, c.nota && 'compu: ' + c.nota, i.nota && 'iPad: ' + i.nota].filter(Boolean).join(' · ').replace(/\|/g, '/');
  const it = { n, sec, txt, c: c.e, i: i.e, e, nota, p: k.p, x: k.x };
  filas[sec].push(it); items.push(it);
}
const cuenta = s => items.filter(x => x.e === s).length;
let md = '# Paridad de Flujos con Miro' + (VER ? ' — ' + VER : '') + '\n\n';
md += '> Armado con `_tools/pruebas/auditar_miro.js` (lo que se prueba en vivo, con clics, teclas y toques reales en una base simulada) y `miro_paridad_armar.js` (lo que se clasifica leyendo el código). Fuente de cada ítem: `miro-checklist.md`, con su URL de help.miro.com. Lo de «Sin fuente oficial» no se audita. Enter = «edita».\n';
md += '> Estados: ✅ igual · ❌ distinto o falta · N/A no aplica a Flujos · ? no se pudo probar · — no corresponde en ese aparato.\n\n';
md += '## Resumen\n\n| ✅ | ❌ | N/A | ? | total |\n|---|---|---|---|---|\n| ' + cuenta('✅') + ' | ' + cuenta('❌') + ' | ' + cuenta('N/A') + ' | ' + cuenta('?') + ' | ' + items.length + ' |\n\n';
md += '### Los ❌, por prioridad (lo que Tadeo usa todos los días, primero)\n\n';
for (const [p, nom] of PRIO) {
  const xs = items.filter(x => x.e === '❌' && x.p === p); if (!xs.length) continue;
  md += '**' + nom + '** (' + xs.length + ')\n' + xs.map(x => '- #' + x.n + ' ' + x.txt.slice(0, 110) + (x.x ? ' — ⚠️ choca con lo que usa hoy: ' + x.x : '')).join('\n') + '\n\n';
}
for (const s of orden) {
  md += '## ' + s + '\n\n| # | Ítem | Compu | iPad | Estado | Nota |\n|---|---|---|---|---|---|\n';
  md += filas[s].map(x => '| ' + x.n + ' | ' + x.txt.slice(0, 140) + ' | ' + x.c + ' | ' + x.i + ' | ' + x.e + ' | ' + x.nota.slice(0, 300) + (x.x ? ' ⚠️ choca: ' + x.x : '') + ' |').join('\n') + '\n\n';
}
fs.writeFileSync(path.join(__dirname, 'miro-paridad.md'), md);
console.log('miro-paridad.md: ✅ ' + cuenta('✅') + ' · ❌ ' + cuenta('❌') + ' · N/A ' + cuenta('N/A') + ' · ? ' + cuenta('?') + ' (de ' + items.length + ')');
