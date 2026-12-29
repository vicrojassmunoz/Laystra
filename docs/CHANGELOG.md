# Changelog — ideas de roadmap entregadas

Historial de ítems que empezaron en [ROADMAP.md](ROADMAP.md) y ya están hechos. Orden cronológico inverso.

---

## 2026-12-29 — Sugerencias apoyadas en estudios

- La relación entre peso y reps depende del peso: con mancuernas ligeras, cada rep cuenta más.
- El cansancio por serie, el descanso corto y el parón se ajustan a lo medido en estudios ([detalle](../mobile/docs/SUGERENCIAS.md)).
- La última serie de hoy pesa más que la primera, y entre dos discos se coge el de arriba si aun así salen las reps.

---

## 2026-12-29 — Super-series en marcha y sugerencias ajustadas

- Super-serie en cualquier momento: al añadir ejercicios o desde los tres puntos de uno ya puesto. También en Historial, para agrupar lo ya apuntado.
- Sugerencias: cuentan que el segundo ejercicio de una super-serie llega sin descanso, no bajan de un peso que hoy ha salido con margen y tienen en cuenta si se llegó a las reps buscadas.
- Cada serie guarda las reps que se buscaban y el peso sugerido, para comparar con lo hecho.

---

## 2026-12-29 — Barra de Sesión en dos franjas

- Los controles del entreno van arriba y los del descanso abajo, con su reloj en grande. Ya no saltan de línea al pasar de una hora.
- "Completar" se llama "Guardar". La serie que toca sale entera: nombre y "Serie 3 de 5".

---

## 2026-12-29 — Sugerencias de peso y esfuerzo

- Cada serie puede llevar cuánto ha costado, en cinco opciones.
- Sesión sugiere peso y reps con su porqué, según los días anteriores, el orden de los ejercicios y lo hecho hoy. Sin IA.
- Objetivo en Perfil: Hipertrofia, Fuerza, Acondicionamiento o Libre.
- Al añadir un ejercicio se dice qué se va a hacer ("15, 12, 10 y 8", "3 × 8 con 2 bajadas") y cada serie sale con su peso.

---

## 2026-12-29 — Dropsets y nombre del entreno libre

- Las bajadas de un dropset van dentro de su serie: suman kilos, pero no cuentan como series ni récords.
- Un entreno libre se llama por lo que se ha entrenado ("Empuje", "Tirón", "Pecho"), con la marca de libre y su figura.

---

## 2026-12-23 — Home por piezas e icono nuevo (1.3.0)

- Home: lo que se toca es una pieza que se hunde; el día abre Hoy, la semana va en una sola pieza y los datos de hoy, de dos en dos.
- Los días vacíos llevan el cero de los papiros griegos.
- Agua y pasos desaparecen de Home al desactivarlos en Hábitos.
- Icono: el casco del guerrero sobre hueso.

---

## 2026-12-23 — La vasija (1.2.0)

- Toda la app en negro y dorado, con figuras de cerámica griega y letra propia.
- Cada rutina puede llevar una de ocho figuras.
- Pantalla de cierre al completar el entreno, con kilos, comparación y récords.
- Sesión más ligera: unidad y quitar ejercicio, en un menú; el error de un peso sin poner se ve arriba.
- "Guardar y hacer otro" abre el selector; un segundo entreno seguido ya no marca récords falsos.
- Icono y pantalla de arranque con la lambda del ánfora de Atenea.
- "Buscar actualizaciones" en Perfil, también para builds nuevos.
- Home: rutinas de cinco en cinco, semana que se planifica al tocar un día, barras de lo de hoy y friso de secciones.

---

## 2026-12-22 — Revisión, selectores y README

- Selectores de ejercicio de Sesión, Rutinas e Historial con la misma hoja y las mismas filas.
- Arreglado: editar en Historial podía cambiar la unidad de series guardadas (mismo ejercicio en kg y lb).
- Arreglado: una sesión o la pantalla de Hábitos abiertas de un día para otro seguían en el día anterior.
- Arreglado: "Quitar entreno de hoy" y "Cancelar" descartaban series hechas sin preguntar.
- Arreglado: borrar una rutina a mitad de sesión impedía guardar el entreno.
- Arreglado: restaurar una copia dejaba la base de datos sin permiso de escritura.
- Arreglado: series PC añadidas en Historial con peso 0; Historial no se recargaba al subir lo pendiente; Análisis usaba la fecha UTC; los errores de validación no decían qué campo fallaba.
- Un entreno olvidado sin guardar ya no se descarta: al abrir la app pregunta si guardarlo con su fecha.
- README en español con capturas y licencia (v3.7).

---

## 2026-12-21 — Sin conexión y actualizaciones

- Entrenar sin conexión: copia local de lo necesario y cola de entrenos pendientes.
- Actualizaciones con EAS Update, botón de aviso y versión visible en Perfil.
- Al buscar o crear un ejercicio se sugieren los parecidos.

---

## 2026-12-18 — Estabilidad

- Arreglado: un segundo toque en "Completar" mientras se guardaba podía duplicar el entreno.
- Arreglado: editar la rutina de hoy a mitad de sesión borraba las series escritas.
- Primeros tests del móvil (Jest) y CI en GitHub Actions (pytest, typecheck, Jest).

---

## 2026-12-18 — Análisis: tendencia y récords

`GET /analytics/summary` añade `weekly_tonnage` (8 semanas móviles) y `recent_prs` (30 días). Análisis muestra la variación frente a los 7 días anteriores, el gráfico y los récords.

---

## 2026-11-07 — v3: sesión rápida, hábitos, eventos y perfil vivo

Spec en [V3.md](V3.md).

- **Sesión:** sesión rápida sin rutina, "Guardar como rutina", añadir/quitar ejercicios sobre la marcha, borrador persistido (sobrevive a que iOS cierre la app) y duración guardada.
- **Descanso (#8):** cuenta atrás tras cada serie (90 s por defecto, configurable en Perfil), ±15 s, saltar y notificación local.
- **Hábitos y eventos:** hábitos diarios con recordatorios locales (agua y pasos integrados); Objetivos pasa a Eventos, con cuenta atrás.
- **Pasos:** Pedometer del iPhone.
- **Perfil:** foto (solo en el dispositivo), progreso corporal y lesiones con avisos.
- **Backend:** `Workout.duration_seconds`, `/injuries`, `/habits`, `/steps`.

---

## 2026-11-02 — "Completar" sesión (guardar a medias)

Nuevo botón **Completar** en la barra de Sesión, junto a Pausa y Terminar (Pausa y Terminar pasan a solo icono). Guarda lo hecho y cierra la sesión:
- Entreno completo → guarda y termina.
- A medias → aviso "Entreno incompleto: has hecho X de Y series (A de B ejercicios)"; si se confirma guarda **solo las series con reps** (`handleSave({ partial, finishAfter })`; los ejercicios sin ninguna serie hecha se omiten, como ya ocurría al quitar todas sus series) y termina.
- Nada hecho → "No hay nada que guardar" con opción de terminar sin guardar.
- Si ya estaba guardado, solo cierra la sesión. "Terminar" (icono de stop) sigue descartando lo no guardado, con su confirmación. Sin cambios de backend.

---

## 2026-11-02 — Movimiento y hápticos (animate-expo)

Reanimated 4 + `react-native-worklets` + `expo-haptics`. `PressableScale` (escala 0.97 / 120 ms) en botones, chips, tarjetas tocables y la píldora de sesión; barras de progreso con transición de ancho (380 ms); fundido de la píldora (180/120 ms) y del color de la barra de sesión al pausar (200 ms); fundido de 120 ms del contenido desplegado. Hápticos: tick al cambiar de opción en un chip, ligero al añadir agua / empezar o pausar sesión, medio al terminar sesión, éxito al guardar un entreno o cumplir un objetivo. Sin animar transiciones de pantalla, entradas de listas ni hojas. Verificado en el navegador (escala, transición, sin errores); el tacto hay que juzgarlo en el iPhone.

---

## 2026-11-02 — Semana, Objetivos y formulario de ejercicios

- **Formulario de ejercicios (`ExercisePickerList`):** "Nuevo ejercicio" y "Editar" abren una hoja propia con los botones **Cancelar / Guardar** fijos abajo. Antes el formulario salía arriba de la lista (fuera de vista al editar un ejercicio lejano) y "Guardar" era un enlace pequeño al final de un formulario largo.
- **Semana:** lista agrupada de los 7 días con "Hoy" marcado; hoja para elegir rutina con check en la actual.
- **Objetivos:** secciones Pendientes / Cumplidos, círculo para marcar, días restantes (vencidos en rojo) y formulario solo al crear/editar.
- **Análisis:** "Toca atender" pasa a "Llevan tiempo sin entrenarse" con su explicación (músculos con 7 días o más sin trabajarse).

---

## 2026-11-02 — Historial, Rutinas, Progreso y Análisis rediseñados

- **Historial:** entrenos agrupados por mes, tarjetas compactas (rutina, fecha, ejercicios/series/volumen) que se despliegan con el detalle por ejercicio (`summarizeByExercise`: el peso una vez y las reps en lista) y las acciones; resumen de los últimos 30 días; edición con las mismas filas que Sesión (`SetRow`, `SupersetBlock`).
- **Rutinas:** tarjetas plegables ("9 ejercicios · 33 series"), botón "Nueva rutina" y formulario solo al crear/editar, super-series con etiqueta y sangría.
- **Progreso:** ya no es un selector vacío: lista tus ejercicios con datos (calculada en el cliente desde el historial, sin peticiones extra) con mejor peso y sesiones; el detalle trae resumen, gráfico de barras (`BarChart`, desde 3 sesiones), récord marcado y sesión a sesión.
- **Análisis:** volumen de la semana, "Toca atender" (músculos olvidados), volumen por músculo ordenado, y días sin entrenar con los más abandonados arriba.

---

## 2026-11-02 — Rediseño "Native Calm"

Sistema de diseño nuevo (ver [DESIGN.md](../DESIGN.md)): tokens claro/oscuro, componentes `ui/`, SF Symbols (`expo-symbols`; Ionicons en web), títulos en línea. Rediseñadas a mano: Home (listas agrupadas), Hoy, Sesión (`SetRow`, `SupersetBlock`, `PrBadge` nuevos), Agua y **Perfil** (resumen de peso con variación, alta de medición, ajustes y exportación). El resto de pantallas usa tokens vía `ui/compat`.

**Modo Oscuro:** `userInterfaceStyle: "automatic"` + Perfil → Apariencia (Sistema/Claro/Oscuro, persistente). **Navegación:** "Terminar sesión" hace `reset` del stack a Home → Hoy (antes empujaba un Hoy nuevo y el back rebotaba entre Hoy y Sesión). **Web:** vista previa con `expo start --web`.

---

## 2026-11-02 — Hoy como resumen y Sesión con cronómetro global

Rediseño de la asistencia en sesión (#7) a partir del uso real; adelanta del ítem #8 solo la notificación local de inactividad (la alarma de descanso sigue pendiente).

**Mobile:** `Hoy` pasa a ser el resumen del día; el formulario de logueo se mueve a la nueva pantalla `Sesion` (`SesionScreen`, antes `TodayScreen`). La sesión se arranca/termina explícitamente (▶ Empezar / ■ Terminar); el cronómetro y el borrador viven en `SessionContext`, así que sobreviven a navegar por otras pantallas. Píldora flotante `SessionPill` con el reloj en todas las pantallas mientras la sesión está en curso (toque → vuelve a Sesión). Si pasa 1 h sin teclear nada nuevo llega una notificación local "Ey, ¿sigues por aquí?" (`expo-notifications`, SDK 58).

**Pausa:** ⏸ Pausa / ▶ Reanudar en la barra de Sesión congela sesión y descanso (la píldora y Hoy lo muestran en ámbar); al reanudar los anclajes se desplazan lo que duró la pausa. En pausa no hay aviso de inactividad pendiente; al reanudar la cuenta de inactividad empieza de cero.

**Sin backend nuevo.** El borrador no se persiste en disco: si iOS mata la app, la sesión se pierde.

---

## 2026-11-01 — Sensaciones, PR por volumen, asistencia en sesión y agua

Cierra los ítems de roadmap **#1, #6, #7 y #18**. Todo sigue en Expo Go.

**Backend (aditivo):**
- `Workout.notes` (texto libre, máx. 2000; vacío → `null`) en `POST`/`PUT /workouts`; columna extra `notes` al final del CSV de `/workouts/export`. ADD COLUMN idempotente en `app/db.py`. Ojo: un `PUT` sin `notes` la borra.
- `ProgressPoint.best_set_volume_kg`: mejor serie del día por peso×reps, normalizada a kg.
- Módulo agua (`/water`): entradas en ml con instantánea del nombre del recipiente, recipientes editables (siembra: Vaso 250, Taza 300, Botella 500, Botella grande 1000), objetivo diario (2500 ml por defecto), histórico por días y CSV propio. Tablas nuevas `water_entries`, `water_containers`, `water_settings` (las crea `create_all`).

**Mobile:**
- Hoy y Historial: campo **Sensaciones**; Historial muestra la nota y la reenvía al editar.
- Badge de PR: 🏆 por peso (como antes) y 💪 por volumen de la serie (peso×reps). Solo contra el histórico precargado de los ejercicios del día.
- **Barra de sesión** en Hoy (`SessionBar`): cronómetro de sesión (arranca al escribir la primera serie o con botón), descanso desde la última serie completada, siguiente ejercicio pendiente y tip estático por grupo muscular. Solo en primer plano; la alarma real es el ítem #8. La duración se añade al resumen tras guardar.
- Pantalla **Agua** (tile en Home con progreso): recipientes con toque rápido o **Ajustar** (¼ ½ ¾ 1 y ±50 ml, con aviso si difiere de la capacidad), cantidad libre en ml, confirmación por encima de 1500 ml, deshacer, histórico de 7 días, edición de recipientes (aviso al cambiar capacidad: no reescribe lo ya registrado) y exportar CSV.

**Despliegue:** requiere rebuild del backend (Docker) para los endpoints nuevos; mobile funciona sin build EAS nuevo (solo JS), aunque la app instalada necesita uno para recibir el JS.

---

## 2026-09-14 — Unidades de peso por ejercicio (kg / lb / PC)

Cierra el ítem de roadmap **#10** (unidades; el Home hub de 2026-09-07 fue el #10 anterior, ya retirado).

**Decisión `bw`:** el número logueado es kg ya resuelto al guardar (peso corporal ± lastre), no un porcentaje. `BodyMetric` se puede borrar; recalcular histórico sería inestable.

**Backend:** `Exercise.unit` acepta `kg`\|`lb`\|`bw`. `PUT /exercises/{id}` (mismo body que `POST`) edita nombre/unidad/grupos; si cambia la unidad, convierte los `WorkoutSet.weight` de ese ejercicio (`kg↔lb`; `kg↔bw` sin cambio numérico; `lb↔bw` vía kg). `GET /analytics/summary` expresa `week_tonnage` y volumen muscular siempre en kg (`lb` convertido; `bw` = kg). Seed en DB vacía: Dominadas, Flexiones, Fondos, Plancha (abdomen) nacen en `bw`.

**Mobile:** chip PC al crear/editar en el picker; botón Editar por ejercicio (`PUT`). Hoy/Historial/Progreso muestran `PC` en vez de `bw`. Hoy prefija ejercicios `bw` con el último peso de Perfil.

---

## 2026-09-07 — Home hub (sin bottom tab bar)

Cierra el ítem de roadmap **#10**. Decisión: app arranca en Home; tile grande **Hoy**; resto de pantallas empujadas en el stack nativo (back).

**Mobile:** se elimina `Tab.Navigator` y `@react-navigation/bottom-tabs`. `RootStackParamList` plano (`Home` + Hoy/Rutinas/Semana/Historial/Progreso/Objetivos/User/Analisis). `keyboardVerticalOffset={0}` donde antes se usaba la altura de la tab bar. Semana sigue accesible desde el strip semanal.

**Nota:** al salir de Hoy con back, la pantalla se desmonta — un borrador sin guardar no sobrevive (antes las tabs mantenían el mount).

---

## 2026-08-30 — v2: Backup, Hoy colapsable, ejercicios, CSV

Tanda completa según [V2.md](V2.md). Cierra los ítems de roadmap **#0, #2, #3, #4, #5**.

**Infra:** `backend/scripts/backup_db.ps1` (hot backup SQLite del volumen Docker → OneDrive, retención 14 días) + `restore_db.ps1`. Task Scheduler es un registro one-shot (`-RegisterTask`).

**Backend:** `GET /workouts/export` (CSV UTF-8 con BOM). `POST /exercises` rechaza nombre en blanco.

**Mobile:** Hoy colapsa tarjetas tras guardar; `ExercisePickerList` crea ejercicios (`POST /exercises`); Historial puede añadir un ejercicio al editar y exportar CSV (`expo-file-system` + `expo-sharing`, Expo Go).

**Pendiente en tu máquina:** un build EAS `preview` anterior a SDK 57/v2 hay que reconstruirlo si quieres la app instalada (no Expo Go) con CSV y el mismo SDK.

---

## 2026-08-16 — v1: Perfil, Análisis, Objetivos (+ PR peso, picker Progreso)

Tanda completa según [V1.md](V1.md). Cierra los antiguos ítems de roadmap **#2, #3, #4, #11** y la parte de **#1** referida a badge de PR por peso máximo.

**Backend:** `BodyMetric`, `Goal`, `GET /analytics/summary` (tonelaje 7 días, volumen por músculo, `days_since_trained` por grupo).

**Mobile:** `UserScreen` (Perfil), `AnalisisScreen`, `ObjetivosScreen` dejan de ser placeholders; badge 🏆 PR en `TodayScreen` (peso máx., incl. superseries); `ProgressScreen` usa `ExercisePickerList`.

**Fuera de alcance (como se acordó):** `Goal` no se enlaza automáticamente a entrenos; `BodyMetric` sin edición (borrar + reañadir).

---

## 2026-08-16 — Menú Home

`Home` como tab nueva en primera posición: tira de 7 días (`entrenado`/`perdido`/`descanso`/`pendiente`, calculado en cliente cruzando `GET /schedule` + `GET /workouts`, cero cambios en backend) + grid de accesos a `Objetivos`/`Perfil`/`Análisis` y `Rutinas`/`Historial`.

Primer cambio que saca la app de un único `Tab.Navigator` plano: ahora hay un `Stack.Navigator` raíz (`@react-navigation/native-stack`) para poder empujar pantallas fuera de la tab bar.

---

## 2026-08-14 — Buscador y agrupación por grupo muscular en el picker de ejercicios

Con más alcance del planeado: `Exercise.muscle_group_primary` (catálogo cerrado de 8) + tabla hija `ExerciseSecondaryMuscle` (0 a N secundarios), en vez de un campo plano único. Adelantó la parte de datos del "modelo de músculos" que varios ítems del roadmap dan por hecha. Picker con buscador (ignora acentos) + agrupación, en `RoutinesScreen.tsx`/`TodayScreen.tsx`.
