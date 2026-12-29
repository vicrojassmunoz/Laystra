# Diseño de Laystra: "La vasija"

Lectura obligatoria antes de tocar la interfaz. Decidido con el dueño el 2026-12-22. El producto está en [PRODUCT.md](PRODUCT.md).

**Estado:** toda la app lo usa. El icono y la pantalla de arranque están en `app.json`; el casco va en el build 1.3.0.

## Idea
Laystra se ve como una vasija griega: figuras de cerámica ática real, planas, en negro y dorado. Referencia: el juego *Apotheon*. Al abrirla debe dar épica, orgullo y ganas de entrenar.

La épica vive en Home, en el cierre del entreno y en los récords. Los medallones identifican entrenos en las listas. Donde se apunta (Sesión, formularios) manda la rapidez: sin figuras, salvo el selector de figura de Rutinas y los medallones de músculo al elegir ejercicio, que ayudan a encontrarlo. Los mitos no entran en botones ni en textos normales.

## Color
Tokens en `mobile/src/theme/theme.ts`. Nunca hex sueltos en una pantalla.

Pigmentos de las escenas, iguales en claro y oscuro (`pigment`):

| Dorado | Tinta | Marfil | Bronce |
|---|---|---|---|
| `#C9973F` | `#110E09` | `#F6E8CC` | `#7A381C` |

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | `#E9DCBF` | `#110E09` | Fondo |
| `surface` | `#DCCB9F` | `#241D12` | Campos y barra de Sesión |
| `label` | `#110E09` | `#F6E8CC` | Texto y fondo del botón principal |
| `labelSecondary` | `#5A4D34` | `#BBAA85` | Texto secundario |
| `labelTertiary` | `#63553A` | `#93835F` | Texto de apoyo |
| `separator` | `rgba(17,14,9,.28)` | `rgba(201,151,63,.35)` | Filetes de 1 pt |
| `tint` | `#110E09` | `#C9973F` | Marca de hoy, contornos, opción elegida |
| `onTint` | `#F6E8CC` | `#110E09` | Texto sobre `tint` o sobre el botón |

- El dorado es plano. En claro nunca va como texto sobre arena: no se lee.
- El bronce solo aparece dentro de las figuras y las piezas pintadas, y en el canto de las piezas doradas.
- `success`, `danger` y `warning` solo comunican estado.

## Tipografía
Dos familias gratuitas (OFL) en `mobile/assets/fonts/`. Siempre a través de `Txt`.

- **Piazzolla Black**: `largeTitle` 34/44, `title1` 28/37, `title2` 22/29, `title3` 20/26. Títulos, cifras grandes y botones grandes.
- **Sofia Sans**: el resto. Medium (500) normal; Bold (700) para datos, enlaces y nombres.
- Mayúscula solo inicial. Sin versalitas ni interletrado.
- Cada peso es una familia distinta: en React Native `fontWeight` no cambia de archivo en una fuente propia. `Txt` ya lo resuelve.

## Composición
- Esquinas rectas siempre. Márgenes: 24 pt; 16 pt para la semana de Home. Entre bloques, 24 pt.
- Un bloque es un título, un filete y su contenido (`Section`, o `SectionHeader` con `Card`). El primero de la pantalla no lleva filete (`rule={false}`).
- Home se compone de piezas (`Tile`) separadas 12 pt, con márgenes de 16. Las demás pantallas usan filas.
- **En marcha: se quitan los filetes.** Análisis, Progreso, Historial (salvo al editar un entreno), Rutinas, Eventos, Perfil, Agua, Hoy, Hábitos, Semana y los selectores ya no los llevan (`rule={false}`): los bloques se separan con 40 pt (`space.block`) y las filas, con aire. En las demás pantallas, hasta que les toque:
- Las filas se separan con filetes, no con tarjetas. Altura mínima 50 pt. Texto a la izquierda, dato en negrita a la derecha; sin icono ni flecha.
- Iconos solo si son el control (más, menos, pausa, desplegar, quitar).

## Controles
Componentes en `mobile/src/components/ui/`.

- **Pieza** (`Tile`): lo que se toca en Home. Una losa con contorno y un canto de 5 pt abajo, como una tecla; al pulsar se hunde sobre el canto. Tonos: `clay` (día y datos), `glaze` (semana), `ink` y `gold` (friso, con canto bronce el dorado). Sin `onPress` no tiene fondo ni canto: es un dato.
- **Sello** (`Seal`): octógono macizo con un icono que dice qué pasa al tocar: flecha entra, más añade, lápiz edita.
- Un texto suelto nunca es un botón. En Home, todo lo que se toca es una pieza, un medallón o el botón principal.
- **Botón principal** (`filled`): fondo `label`, 54 pt. Uno por pantalla. En Home, 60 pt, de lado a lado y pegado a la escena.
- **Secundario** (`tinted`): contorno `tint` de 1,5 pt, sin relleno. **Terciario** (`plain`): solo texto en negrita. **Destructivo**: `danger`.
- **Opción** (`Chip`): cuadrada con contorno; elegida, rellena de `tint`.
- **Campo** (`TextField`): fondo `surface` y línea inferior.
- **Casilla** (`OctagonMark`): octógono hueco si está por hacer, relleno si está hecho. Con el número en las series de Sesión; vacía en hábitos y eventos. También marca la opción elegida en una lista.
- **Progreso** (`ProgressBar`): contorno `tint` y relleno dorado, en ambos modos.
- **Agua** (`Amphora`): el ánfora panatenaica se llena de dorado hasta su parte del objetivo. Es el progreso del agua en toda la app (232 pt en Agua, 88 en sus días y en Hoy, 68 en Home, 64 en Hábitos) y de nada más.
- **Pasos** (`WingedBoot`): la bota alada de Hermes se llena igual, desde la punta del pie; con la meta cumplida, el ala entera es de oro (60 pt en Hábitos, 48 en Home). Las dos comparten `FillFigure`.
- **Etiqueta** (`Tag`): contorno; la de récord, dorado macizo con tinta.
- **Gráfica** (`BarChart`): barras `tint`; el récord, dorado con contorno en claro y marfil en oscuro.
- **Hoja inferior**: fondo `bg` con filete `tint` de 3 pt arriba y velo de tinta al 60 %.

- **Elegir ejercicio** (`ExercisePickerList`): el campo, una tira de medallones de músculo de 56 pt que se desliza (`MuscleButton`, la misma pieza que en Progreso) y la lista, sin filetes, con un lápiz para editar. Con el teclado abierto la tira se quita. "Nuevo ejercicio" cierra la lista y ya trae el músculo elegido.
- **Crear** (`CreateButton`): enlace al acabar la lista; botón principal solo si la lista está vacía. El contenido va primero.

## Datos y textos
Todo pasa por `mobile/src/utils/format.ts`; nunca se escribe una cifra o una fecha a mano.

- Cifras: coma decimal y punto de millar desde cinco cifras: 20,5 · 8000 · 13.740.
- Pesos y series con espacio y ×: 14 kg × 8 · PC 70 kg. Volumen en toneladas desde 1000 kg: 13,7 t.
- Fechas: lun 14 sept; el año solo si no es el actual. Nunca 2026-09-14.
- Un dato se cuenta con una cifra protagonista y una frase ("70 kg. Igual que el 17 ago"), no con tres cifras rotuladas.
- Cada dato sale una vez por pantalla.
- No se explica lo que ya se ve ("Toca un día para…"). Una gráfica sin datos suficientes no se anuncia: no está.
- Lo que falta se dice en neutro ("Sin registros"), sin color de alarma.

## Figuras
Componentes en `mobile/src/components/Figures.tsx`; origen y licencias en `mobile/assets/figuras/CREDITOS.md`.

- **Escena** (`Scene`): a todo el ancho, **una por pantalla** (aparte, los frisos de Home y Rutinas), con filete dorado de 3 pt arriba y abajo.
- **Friso** (`Frieze`): cierra Home. Cuatro piezas separadas, en damero negro y dorado, cada una con el nombre de la sección arriba y su figura apoyada en el borde: Rutinas (guerrero con su casco), Historial (Aquiles y Áyax), Análisis (Atenea) y Progreso (atleta con halteras, las pesas griegas). Solo en Home.
- **Medallón** (`Medallion`): busto en marco **octogonal**, para cuando la figura no sale entera. 56 pt para elegir entreno, cinco por fila, 64 pt en su selector de figura, 56 pt en Hoy, 52 pt en Semana. En la semana de Home, los siete iguales, tan grandes como quepan (48 pt a 390).
- **Descanso** (`RestMedallion`): Heracles recostado en el banquete, en bronce como lo no entrenado en Análisis, para que brillen los días de entreno. Marca los días sin entreno en Home y Semana, y el día de descanso en Hoy (72 pt).
- **Cenefas** (`Ornament`): palmetas, greca y rayos del ánfora del jabalí, en tinta sobre dorado y de lado a lado. Separan las partes de una pantalla compuesta como una vasija: palmetas en el cuello, greca entre escenas, rayos al pie. No separan filas ni salen donde se apunta.
- **El icono**: el casco del guerrero, en tinta sobre el hueso del modo claro (`#E9DCBF`), con aire alrededor y sin marco. Igual en claro y oscuro. Fuente: `mobile/assets/casco.svg`.
- **La letra** (`Letter`): la lambda ática, con forma de L. En la pantalla de arranque (dorada sobre negro, también en claro) y el avatar sin foto, dentro del octógono. Se usa entera y sola: ni marco, ni filetes, ni degradado.
- Las figuras negras van sobre dorado y las doradas sobre negro, en ambos modos. No se invierten: las caras se deforman.
- Preparado pero sin hacer: el mismo medallón con opacidad 0,62. No elegido, en el selector: 0,38.

La figura se elige al crear o editar la rutina. Si no se elige, sale del nombre:

| Entreno | Figura | Se deduce de |
|---|---|---|
| Pull | Heracles | "pull", "tirón", "espalda", "bíceps", "dominad…" |
| Push | Atenea | "push", "empuje", "pecho", "hombro", "tríceps" |
| Pierna o cardio | Corredores | "leg", "pierna", "cardio", "correr", "carrera" |
| Libre, sin hacer o repartido | Cástor | sin rutina |

Un entreno libre ya hecho se llama por lo que se entrenó ("Empuje", "Tirón", "Pecho") y lleva la figura de ese tipo. Debajo, la marca: "Libre: pecho, hombros y tríceps".

Aquiles, Áyax, Hermes y Nike solo salen si se eligen.

Una rutina sin pistas en el nombre recibe siempre la misma figura (`utils/figure.ts`).

Una figura nueva sale de una foto de cerámica real con licencia que lo permita, se limpia sin redibujarla y se acredita. Ni generada por IA ni construida con formas geométricas.

## Home
De arriba abajo: "Laystra" y el avatar (abre Perfil), pieza del día (abre Hoy), escena, acción, semana, datos de hoy y friso.

| Situación | Pieza del día | Escena | Acción |
|---|---|---|---|
| Sesión abierta | Rutina y reloj | La suya | Volver a la sesión |
| Entreno hecho hoy | Rutina, series y kg | La suya | Hacer otro entreno |
| Entreno preparado | Rutina, ejercicios y series | La suya | Empezar sesión |
| Sin plan | La fecha | Corredores | Un medallón por rutina, y Libre |

La semana cuenta lo hecho: un día pasado sin entrenar queda con el descanso, sin marca de fallo. Hoy va subrayado. Es una sola pieza de barniz negro: el sello del lápiz y el marco abren Semana; tocar un día por hacer abre su hoja (`DaySheet`) sin salir de Home; uno pasado o hecho, Semana.

Con entreno, la pieza del día lleva la fecha encima del nombre. Los datos van de dos en dos: agua con su ánfora, pasos con su bota alada, hábitos con una casilla por hábito, y el próximo evento. Agua y pasos salen solo si su hábito está activo.

## Sesión
Se usa entre series, con prisa: a la vista solo lo que se toca en cada serie.

- Un ejercicio es su nombre, su unidad y sus series. Tocar la unidad (`ExerciseMenu`) abre la hoja para cambiarla o quitar el ejercicio.
- Super-serie: desde esa hoja se agrupa con otros ejercicios del entreno o se separa, también en Historial. Al añadir un ejercicio, "Super-serie" elige varios a la vez.
- La barra son dos franjas que no se mezclan. Arriba, sobre `bg`, el entreno: su reloj, pausa, terminar sin guardar (rojo) y "Guardar". Abajo, sobre `surface`, el descanso y la serie que toca.
- Descanso: su reloj es la cifra grande; a la vista, −15 s, +15 s y Saltar. Los tiempos fijos salen al tocar el reloj.
- La serie que toca: el nombre a la izquierda, en dos líneas si hace falta, y "Serie 3 de 5" fijo a la derecha.
- Dropset: las bajadas van bajo su serie, con "Bajada" en el hueco del octógono. "Añadir bajada" sale solo en la última serie hecha.
- Esfuerzo: al apuntar las reps, cinco opciones del mismo ancho bajo la serie ("Muy fácil" a "Al límite"). Al elegir queda solo su nombre; tocarlo las reabre. Solo pregunta la última serie hecha.
- Sugerencia: en la primera serie sin hacer de cada ejercicio, peso y reps en gris dentro de los campos y una línea con el porqué ("**40 kg × 9**. El 22 dic hiciste 40 kg × 8, dura."). Apuntar las reps acepta el peso en gris. Si el campo lleva otro peso, el sugerido va en color de acción y tocarlo lo pone. Sin datos no sale nada.
- Objetivo de hoy: al añadir un ejercicio, la hoja pregunta series, reps de cada una y bajadas; "Sin objetivo" lo salta. La misma hoja está en los tres puntos (`PlanForm`). Con objetivo, todas las series por hacer llevan su peso y sus reps en gris; el porqué, solo en la siguiente.
- Quitar una serie o una ronda es el icono de menos, en gris. El rojo queda para terminar sin guardar y descartar.
- "Guardar" termina el entreno, arriba y al final. Arriba va en contorno y se rellena cuando todas las series están hechas.

## Análisis
Sin filetes ni barras: los datos los cuenta el atleta de las halteras. Bloques a 40 pt (`space.block`).

- **La escena**: barniz negro de lado a lado en los dos modos, pegado a la cabecera, con los kilos de 7 días (56 pt) y el atleta entero (`Athlete`), de pie sobre la línea dorada del suelo. En su cuerpo, dorado es lo entrenado en 7 días y bronce lo que no; las pesas, en marfil.
- **Los músculos**: su leyenda, en dos columnas, de más a menos kilos. Octógono relleno, entrenado; hueco, no. Tocar uno lo enciende en marfil en el cuerpo. Cardio no está en el cuerpo y no se toca.
- **Ocho semanas**: una carrera (`WeekRace`). Una calle por semana y un corredor de la escena de Home, tan lejos como los kilos; la mejor semana llega a la meta, junto a los pesos, que van en columna al margen derecho. Sin entrenos no hay corredor.
- **Los récords**: panel dorado que cierra la pantalla, con Nike en medallón, el último en grande y los demás debajo. Sin récords no está.

## Progreso
- **La escena** (`BoarScene`): panel dorado pegado a la cabecera, en los dos modos, con Heracles cargando el jabalí de Erimanto y el rey escondido en la tinaja. En la lista cuenta lo que más has subido, en proporción al primer día; en un ejercicio, tu mejor peso. Si nada ha subido, solo cuántos ejercicios hay.
- **La lista** (`ExerciseFrieze`) es el cuerpo de la misma vasija: palmetas, una franja por músculo, negra y dorada por turnos, y los rayos del pie. Los músculos van siempre en el mismo orden; dentro, lo último entrenado primero.
- **El buscador** (`ExerciseFinder`) abre la lista sobre barniz negro: el campo y un medallón por músculo entrenado (`MuscleMedallion`, 64 pt, cuatro por fila). Cada medallón es un detalle del atleta de las halteras con ese músculo en dorado; cardio es el corredor. El elegido se invierte: fondo dorado, cuerpo en tinta y músculo en marfil. Tocarlo otra vez lo quita. Al buscar, el campo sube arriba y, al escribir, los medallones dejan sitio a los resultados.
- **Cada ejercicio**: su mejor peso en serif a la derecha y su rama de laurel en pequeño, con una hoja por sesión (si no caben, las últimas). Doradas sobre negro o en tinta sobre dorado, las de tu mejor peso; bronce, las demás; una baya marfil por cada peso superado. Junto a la rama, cuánto has subido, en etiqueta, y las sesiones. El peso corporal no cuenta como subida.
- **Un ejercicio** es una vasija entera: la escena con tu mejor peso, palmetas, las sesiones sobre barniz negro y los rayos del pie. Se abre siempre desde arriba.
- **Las sesiones** (`LaurelBranch`): una rama de laurel que crece hacia la derecha, una hoja por sesión con sus reps. Se abre por la punta y se desliza hacia atrás. Marfil, la sesión elegida, que se cuenta arriba; dorado, las de su mismo peso; bronce, el resto. Una baya brota cada vez que se supera el peso. El peso corporal no da bayas.

## Rutinas
- Un friso (`RoutineBands`): una franja por rutina, con su nombre, sus ejercicios y su figura apoyada a la derecha (`Metope`), sobre el fondo en que está pintada la escena. Greca entre rutinas y rayos al pie. Es la excepción a "una escena por pantalla", como el friso de Home.
- Al tocar una se abre su cuerpo, del color contrario: los ejercicios con sus series, los de una super-serie unidos por una línea de bronce, y "Editar".
- El formulario sustituye a la lista. Borrar está dentro, al final.
- Aquiles va girado: su escena lo corta por la izquierda, y así el corte cae en el borde de la pantalla.

## Eventos
- **La escena** (`EventScene`): Hermes, el mensajero, sobre barniz negro. Trae lo próximo, con los días que faltan de cifra protagonista, y se cumple o se edita ahí. Sin nada por delante: "Nada a la vista".
- **Pendientes**: su casilla, el nombre y los días a la derecha. Tocar la fila edita. Lo pasado se dice en neutro ("Hace 3 días").
- **Cumplidos**: panel dorado con Nike y rayos al pie, como los récords de Análisis. Sin tachar.

## Perfil
- **El retrato** (`Portrait`): barniz negro en los dos modos, la foto en octógono de 136 pt con el sello del lápiz (tocarla la cambia), tu nombre en serif, que se escribe ahí mismo, y palmetas debajo.
- **El objetivo** (`GoalPicker`): un medallón por objetivo. Heracles, hipertrofia; Áyax, fuerza; los corredores, acondicionamiento; Cástor, libre.
- El resto son ajustes: títulos y filas sin filetes, bloques a 40 pt. La gráfica de peso sale desde 6 mediciones.

## Historial
- **El mes** (`MonthCalendar`): barniz negro de lado a lado en los dos modos, pegado a la cabecera, con sus entrenos y sus kilos. Cada día entrenado lleva el medallón de su rutina; los demás, su número, y los que faltan, más apagados. Hoy, subrayado en dorado. Con varios entrenos en un día, cuántos son.
- Un mes cada vez: las flechas saltan a los que tienen entrenos. Así, al tocar un día el calendario no se mueve.
- **El entreno**: el del día con marco marfil, pegado al calendario como el cuerpo de la vasija: greca, nombre y datos, su escena entera, greca y los ejercicios. Al entrar, el último.
- **Los ejercicios** (`ExerciseBands`, también en Hoy): franjas negras y doradas alternas, con el peso a la derecha y los rayos al pie. Cada serie es el escudo de Atenea con sus reps de emblema, hombro con hombro como una falange. Campo marfil y "Récord" si ese día batió el peso de todos los anteriores; solo el aro, calentamiento. Una serie con bajadas va sola en su fila, con ellas junto al escudo. El peso corporal no hace récord aquí.

## Cierre
Al guardar una sesión (`ClosingScreen`). De arriba abajo: rutina, series y tiempo, su escena, los kilos en grande, los récords y "Hecho".

- Solo lo que ha pasado. Sin récords, sin mejora o sin tiempo, esa línea no está.
- Compara con la vez anterior de la misma rutina solo si se han movido más kilos.
- Nike, la victoria, acompaña en medallón al título de los récords. Sin récord no aparece.
- Ni felicitaciones ni frases: el orgullo lo ponen la figura y la cifra.

## Récords
En Análisis cierran la pantalla sobre dorado, con Nike, los de los últimos 30 días; si no hay, nada. En Sesión, un récord es una etiqueta dorada bajo la serie. La primera sesión de un ejercicio no es récord: no bate nada.

## Movimiento
Solo confirma un cambio; nunca adorna. Reanimated en el hilo de UI, curva `cubic-bezier(0.23, 1, 0.32, 1)`, sin ease-in. Valores en `motion/motion.ts`.

- Pulsar (`PressableScale`): escala 0,97 y opacidad 0,8 en 120 ms. Con Reducir movimiento, solo opacidad.
- Barras de progreso: el ancho, en 380 ms. El ánfora del agua y la bota de los pasos: el nivel, igual.
- Barra de Sesión al pausar: el color, en 200 ms. Aviso flotante de sesión: entra en 180 ms y sale en 120 ms.
- Detalle desplegado: fundido de 120 ms, sin animar la altura.
- Hápticos, uno por acción: `tick` al cambiar de opción, `light` al añadir agua o empezar y pausar, `medium` al terminar, `success` al guardar, cumplir o acabar el descanso.
- Al abrir un entreno, los escudos entran uno tras otro (260 ms, 45 ms entre ellos); al abrir un ejercicio brotan las últimas hojas de la rama (280 ms, 60 ms entre ellas). Son las dos excepciones: se miran con calma, no entre series.
- No se animan las demás figuras, las listas ni los cambios de pantalla (los pone iOS).

## Accesibilidad
Toque mínimo de 44 pt. Texto normal con contraste de 4,5:1 o más. Las figuras no se leen en VoiceOver; el control que las contiene lleva su etiqueta.

## Prohibido
- Mármol, terracota o naranja de fondo.
- Dorado metálico, degradados, brillos, sombras y desenfoques.
- Grecas, columnas y laureles como adorno.
- Figuras geométricas, 3D o con aspecto de IA.
- Figuras en Sesión o en formularios (salvo el selector de figura de Rutinas y los medallones de músculo del selector de ejercicios).
- Más de una escena por pantalla, salvo los frisos de Home y Rutinas.
- Tarjetas para agruparlo todo, esquinas redondeadas y píldoras.
- Iconos decorativos y emoji.
- Textos de relleno, frases motivacionales y cifras inventadas.

## Comprobar un cambio
Capturas en claro y oscuro a 390×844 y a 320 pt de ancho (`tools/visual/README.md`), comparadas con este documento. Después, el iPhone con Expo Go: la web no detecta errores nativos.
