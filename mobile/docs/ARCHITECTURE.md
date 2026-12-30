# Arquitectura mobile — Laystra

App Expo (React Native) + TypeScript, SDK 58. Consume la API REST del backend FastAPI.

## Navegación

```
Stack.Navigator (root, initialRouteName: Home)
├── Home          (hub; header oculto)
├── Hoy           (resumen del día + empezar/volver a la sesión)
├── Sesion        (formulario de logueo + cronómetro; se abre desde Hoy)
├── Rutinas
├── Semana
├── Historial
├── Progreso
├── Eventos       (fechas objetivo/cuenta atrás; antes "Objetivos", mismo recurso `goals`)
├── Habitos       (hábitos diarios + recordatorios)
├── Perfil (User)
├── Agua
└── Análisis
```

`Sesion` no lleva params: qué entreno abrir (`{ routineId }`, o `null` = libre) se pasa a `prepareSession(choice)` y vive en `SessionContext` hasta que `SesionScreen` lo consume, para no perderse si se sale antes de que carguen los datos. `SessionPill` (flotante, fuera del navigator pero dentro del `NavigationContainer`) aparece en cualquier pantalla menos `Sesion` y Home (que ya muestra la sesión) mientras hay sesión en curso; toque → `Sesion`. `App.tsx` envuelve todo en `SessionProvider`, llama a `useHabitReminders()` en `Root` y usa `createNavigationContainerRef` + `onStateChange` para saber la ruta visible.

Sin bottom tab bar (ROADMAP #10 del Home hub, 2026-09-07). Home es el hub: pieza del día (→ Hoy), escena y acción según el estado del día (tabla en `DESIGN.md`), semana (tocar un día abre `components/DaySheet.tsx`, compartida con Semana), datos de hoy (agua y pasos solo si su hábito está activo), y `components/Frieze.tsx` con Rutinas, Historial, Análisis y Progreso. `utils/homeWeek.ts` calcula la semana y `utils/figure.ts` la figura de cada entreno. Back nativo del stack para volver.

Tipos: `src/types/navigation.ts` (`RootStackParamList` únicamente).

## Cuenta (`src/account/`)

Sin haber entrado, `App.tsx` solo enseña `LoginScreen`; el resto de la app se monta con el usuario como `key`, así que al cambiar de persona no queda estado de la anterior.

- `config.ts` añade a cada petición el token (`Authorization`) además de `X-API-Key`. Un 401 con `WWW-Authenticate` cierra la sesión.
- `account.ts`: guarda la cuenta en `laystra.account.v1` y al abrir no pregunta al servidor, para poder entrenar sin conexión.
- `deviceData.ts`: lo que guarda el móvil es de una persona (`laystra.dataOwner.v1`). Cerrar sesión no lo borra. Al entrar otra, se borra todo lo `laystra.*` y `profile:*` menos la apariencia, y sus avisos; si queda algo sin subir (entrenos, ejercicios o rutinas), no se la deja entrar. **Una clave nueva de AsyncStorage tiene que empezar por `laystra.`**
- El token va en AsyncStorage, no en el llavero: `expo-secure-store` es nativo y pediría un build.

## Pantallas → API

| Pantalla | Módulos API |
|----------|-------------|
| `HomeScreen` | `schedule`, `today`, `workouts`, `routines`, `water` (opcional), `goals` (próximo evento), `habits` (`/habits/today`), `steps` vía `useSteps` |
| `HoyScreen` | `today`, `routines`, `workouts` (solo los de hoy), `water` (opcional) |
| `SesionScreen` | `today`, `exercises`, `routines` (lee y `createRoutine` para "Guardar como rutina"), `workouts` (`createWorkout` con `duration_seconds`), `progress`, `bodyMetrics` (prefill de peso corporal) |
| `RoutinesScreen` | `exercises`, `routines` |
| `ScheduleScreen` | `schedule`, `routines` |
| `HistorialScreen` | `exercises`, `routines`, `workouts` (`GET /workouts/export`) |
| `ProgressScreen` | `exercises`, `workouts` (lista, con `utils/progress.ts`), `progress` (detalle) |
| `EventosScreen` | `goals` |
| `HabitosScreen` | `habits` (CRUD, `/habits/today`, `/habits/{id}/log`), y `syncHabitReminders` al guardar |
| `UserScreen` (Perfil) | `bodyMetrics`, `workouts` (export CSV), `water` (export CSV); `InjuriesSection` → `injuries`; `GymsSection` → `gyms`; foto/nombre solo locales (`utils/profilePhoto.ts`); descanso por defecto (`utils/restTimer.ts`) y objetivo (`utils/trainingGoal.ts`), solo locales |
| `LoginScreen` | `auth` (vía `account.ts`) |
| `AnalisisScreen` | `analytics` |
| `AguaScreen` | `water` (`/water`, `/water/containers`, `/water/history`, `/water/settings`, `/water/export`) |

## Estructura de carpetas

- `src/screens/` — una pantalla por fichero; refetch con `useFocusEffect`
- `src/api/` — un módulo por recurso REST; patrón `fetch` + `buildErrorMessage` (`http.ts`)
- `src/types/` — tipos TS (excepto `TodayResponse`, que vive en `api/today.ts`). `types/exercise.ts` define `WeightUnit = "kg" | "lb" | "bw"`.
- `src/components/` — `ExercisePickerList` (buscador, grupos, alta/edición de ejercicios; avisa de lesiones activas), `SupersetBlock` (`collapsed` en Hoy post-save), `MenuTile`, `PrBadge`, `SessionBar` / `SessionClock` / `SessionPill`, `SheetHeader` (cabecera de hoja modal: título + "Cerrar" siempre visible, fuera de cualquier `ScrollView`; la monta `ui/Sheet`), `BarChart` (BodyProgress), `LaurelBranch` (sesiones de un ejercicio en Progreso), `ExerciseFrieze` (lista de Progreso por músculo; usa las piezas de `LaurelBranch`), `ExerciseFinder` (su buscador, con `MuscleButton`, que también usa `ExercisePickerList`; el filtro vive en `ProgressScreen` y se aplica en `utils/progress.ts: filterGroups`), `RoutineBands` (friso de Rutinas), `EventScene` (Hermes, en Eventos), `Ornament` (cenefas), `PickerField` (fecha/hora opcional: `datetimepicker` nativo, texto en web)
- `src/components/profile/` — `Portrait` (foto y nombre), `GoalPicker` (objetivo), `Avatar` (foto en octógono, también en la barra de Home; cae a iniciales o a la letra si no hay foto o falla la carga), `BodyProgress` (inicio vs ahora, variación, tendencia 30 días y gráfica del peso), `InjuriesSection` (CRUD de lesiones en hoja modal)
- `src/utils/` — `number.ts` (leer la coma decimal), `format.ts` (escribir cifras, pesos y fechas), `exercisePicker.ts` (grupos musculares), `superset.ts`, `weightUnit.ts` (etiqueta de unidad), `date.ts` (`isoOf`, `todayIsoDate`), `duration.ts`, `events.ts`, `injuryMap.ts`, `useActiveInjuries.ts`, `profilePhoto.ts`, `steps.ts` + `useSteps.ts`, `habitReminders.ts` + `useHabitReminders.ts`, `restTimer.ts` (descanso por defecto), `rest.ts` (descanso real antes de cada serie), `editGroups.ts` (grupos editables de Historial, uno por ejercicio, super-serie y unidad; peso corporal para PC), `useOnNewDay.ts` (recarga Sesión y Hábitos al volver de segundo plano en otro día), `useKeyboardVisible.ts` (true mientras hay teclado; iOS usa `keyboardWill*` para reajustar a la vez que la animación; lo usa `ExercisePickerList`)
- `src/account/` — quién ha entrado (ver "Cuenta")
- `src/config.ts` — `EXPO_PUBLIC_API_URL` y las cabeceras de autenticación

## Convenciones obligatorias

1. **Refetch al foco:** `useFocusEffect` + `useRef` para callbacks actuales (evitar stale closures).
2. **Teclado:** `KeyboardAvoidingView` con `keyboardVerticalOffset={0}` (ya no hay tab bar que compensar). Los modales usan el mismo criterio. Las hojas modales con buscador usan `ui/Sheet` (cabecera `SheetHeader` fuera del scroll) para que "Cerrar" funcione con el teclado abierto. Nunca cierres dos `Modal` anidados a la vez: iOS deja el de fuera invisible y bloquea la pantalla. El de fuera espera al `onDismiss` del de dentro (ver `ExercisePickerList`).
3. **Fecha Today:** `todayIsoDate()` para `GET /today?date=`. Vive en `utils/date.ts` (hora LOCAL vía `isoOf`, nunca `toISOString`, que da UTC); `api/today.ts` la reexporta. Usar `isoOf(date)` para cualquier otra fecha local.
4. **Números:** normalizar coma decimal con `utils/number.ts`.
5. **Picker ejercicios:** siempre `ExercisePickerList` (buscador + agrupación + "+ Nuevo ejercicio" + edición). Usado en Rutinas (2 pickers), Hoy (entreno libre + superserie), Progreso, Historial. El formulario sirve para `POST /exercises` (`createExercise`) y `PUT /exercises/{id}` (`updateExercise`): nombre, chips kg/lb/PC (`bw` en API), grupo principal obligatorio y secundarios opcionales. El botón **Editar** es hermano del `renderItem`, no está anidado dentro de la zona seleccionable. El padre sincroniza su lista mediante `onCreated` y `onUpdated`.
6. **Estado:** `useState` local por pantalla; sin Redux. Único Context global: `SessionContext` (`useSession()`, provider en `App.tsx`) para sesión, cronómetro, descanso y borrador del entreno; no añadir más sin necesidad real. Preferencias locales sueltas (apariencia, descanso) van en AsyncStorage con try/catch ("best effort").
7. **Estilos:** `StyleSheet.create` inline por pantalla.
8. **CSV:** `File`/`Paths` de `expo-file-system` (API nueva; en SDK 58 el paquete va en `~58.x`). **No** usar `writeAsStringAsync` del import principal — lanza en runtime. Share con `expo-sharing` `shareAsync`. Sigue en Expo Go.

## Hoy, Sesión e Historial

**Hoy** (`HoyScreen`) es solo el resumen del día: rutina que toca, tarjeta de sesión (▶ Empezar / "Sesión en curso" con reloj + "Volver a la sesión"), entrenos ya guardados hoy (ejercicios, series, volumen, notas; cada tarjeta se despliega con "Ver ejercicios ▸" para ver cada ejercicio con sus series, vía `utils/workoutSummary.ts`, que agrupa por ejercicio en todo el workout, también super-series) y agua. Loguear ocurre en **Sesión**.

**Estados de sesión:** `active` = abierta (preparada o en marcha); `running` = el cronómetro corre (`startedAt !== null`). **Preparada** (`active && !running`): `prepareSession()` (Hoy → Empezar / Sesión rápida) abre la sesión sin cronómetro, para elegir ejercicios sin que cuente el tiempo; `startSession()` se llama desde `SesionScreen.updateSet` al escribir las primeras reps de la primera serie (arranca `startedAt`, `segmentStartRef` y el aviso de inactividad). Una sesión preparada no tiene pausa, ni descanso (`startRest` no hace nada), ni aviso de inactividad; `SessionBar` muestra `--:--` y la deshabilita la pausa.

**Sesión y borrador (`src/session/SessionContext.tsx`):** el provider (en `App.tsx`) guarda el cronómetro (`startedAt`, `lastSetAt`) **y todo el borrador del entreno** (`formRows`, `formTarget`, `notes`, `submitted`, `savedSummaries`, `draftKeyRef`...). Así el entreno a medias sobrevive a salir a Agua, Historial, etc. mientras la sesión está en curso (antes un back a Home lo perdía). **Pausa:** `pausedAt` congela los relojes (`SessionClock`/`SessionBar` miden contra el instante de pausa); `resumeSession()` desplaza `startedAt`, `lastSetAt` y `segmentStartRef` lo que duró la pausa y reprograma el aviso. En pausa `touch()` no programa nada. `stopSession()` ("■ Terminar", con confirmación si hay un entreno sin guardar) lo descarta todo y cancela el aviso. Una sesión puede abarcar varios entrenos; la duración que se añade al resumen al guardar cuenta desde el inicio de la sesión o desde el guardado anterior (`segmentStartRef`). Ver "Persistencia del borrador" abajo: sobrevive a que iOS mate la app.

**Persistencia del borrador (`SessionContext`):** mientras hay sesión activa (también preparada: entonces `startedAt` es `null`) el provider escribe en AsyncStorage (`laystra.sessionDraft.v1`) cronómetro, pausa, `restEndAt` (campo opcional: un borrador viejo sin él se lee como `null`, no exigió subir la clave), `formTarget`, `formRows`, `notes`, `submitted`, `skipped`, `savedSummaries`, `snapshot`, `routineSaved`, `draftKey` y `segmentStart`, con debounce de 400 ms; sin sesión borra la clave. Detalles no obvios:
- `hydrated`: `false` hasta intentar restaurar al abrir. `HoyScreen` deshabilita Empezar/Sesión rápida y `SesionScreen` no reconstruye el formulario mientras no sea `true` (si no, pisaría lo restaurado). Tampoco se escribe antes de hidratar.
- Se restaura también `draftKeyRef`; sin él `SesionScreen` recalcularía la clave desde `/today` y reconstruiría el formulario.
- Caducidad: no se restaura si `savedAt` tiene más de 18 h, o si es de otro día y lleva más de 3 h sin tocarse (`isStaleDraft`). Si tenía series sin guardar, se pregunta si guardarlas (ver "Entreno olvidado"). Un JSON inválido (`parseDraft`, que valida también `segmentStart` y `draftKey`) se ignora.
- `persistNow()`: marca el próximo guardado como inmediato (sin debounce). `SesionScreen` lo llama tras `createWorkout` OK, para que un kill de iOS antes del debounce no deje el borrador "sin guardar" y permita duplicar el entreno.
- `routineSaved`: "Guardar como rutina" ya hecho para el entreno libre actual; también persiste.
- Cambiar la forma de `ExerciseDraft` (o `TodayExercise`/`SetDraft`) obliga a subir la clave a `.v2`: el borrador viejo se restauraría sin validar la forma.

**Duración (`duration_seconds`):** `createWorkout` la manda (segundos del tramo `segmentStartRef` → ahora, o → instante de pausa si está pausada; `null` sin sesión) y `updateWorkout` en Historial la reenvía (`?? null`; omitirla la borraría). `utils/duration.ts` → `formatDuration(seconds)` ("52 min", "1 h 05 min", `null` si no hay dato) la muestra en Hoy e Historial. Si el borrador cambia de día/rutina el tramo se reinicia (no cuenta la noche).

**Sesión rápida y Guardar como rutina:** Hoy llama a `prepareSession({ routineId: null })` y navega a `Sesion`. Un **único efecto** en `SesionScreen` (ya hidratada y con `/today` cargado) decide entre sesión rápida, rutina elegida y rutina de hoy: borra la elección (`clearChoice`) y, si es rápida y no hay entreno a medias ni resúmenes guardados, crea un `formTarget` libre (`routineId: null`) y abre el picker; si no, construye el formulario desde la rutina de hoy. Tarjetas de ejercicio con `key` estable (id de la primera serie). `removeExercise` pide confirmación. `formTarget.exercises` no se modifica al añadir ejercicios: `formRows` es la fuente de verdad. Un ejercicio creado en el paso `"add"` del picker entra al catálogo y también al formulario. "Guardar como rutina" (`createRoutine`, solo entrenos libres con series con reps; ejercicios y `target_sets` salen de `buildRoutineExercises`) aparece como botón tras guardar y, al **Completar** un entreno libre, como hoja previa al cierre (guardar o "Ahora no" continúan el cierre; el cierre del usuario se ignora mientras se guarda).

**Actualizaciones (`utils/updates.ts`, `components/profile/VersionSection.tsx`):** "Buscar actualizaciones" en Perfil mira primero `GET /app-build`: si hay una versión mayor que `Updates.runtimeVersion`, la instala con un enlace `itms-services://` (iOS pregunta y cambia la app). Si no, busca código en EAS Update y ofrece reiniciar. En Expo Go y en la web no hace nada.

**Foto de perfil (`utils/profilePhoto.ts`):** `expo-image-picker` (recorte 1:1) → copia a `Paths.document` con nombre `profile-<timestamp>.jpg` (nuevo cada vez para evitar caché de `<Image>`); en AsyncStorage (`profile:photoFile`) se guarda **solo el nombre del fichero**, no la ruta absoluta, porque iOS puede cambiar el UUID del contenedor entre actualizaciones; la URI se resuelve en cada `loadProfilePhotoUri`. Si el fichero ya no existe se limpia la clave. El nombre del perfil va en `profile:name`. En web la foto vive en memoria. Todo es local: nada va al backend.

**Lesiones (Perfil + avisos):** `InjuriesSection` hace CRUD sobre `/injuries` (`PUT` es reemplazo total: reenviar todos los campos, también para activar/desactivar). `utils/injuryMap.ts` define `BODY_AREAS`, `SEVERITIES` y `BODY_AREA_MUSCLES` (zona → grupos musculares del catálogo cerrado; aproximación gruesa que prefiere avisar de más; `otro` no avisa). `relatedInjuries`/`relatedAreas(exercise, injuries)` filtran lesiones **activas** que comparten grupo con el ejercicio (principal + secundarios). `useActiveInjuries()` carga `GET /injuries?active=true` al montar y devuelve `[]` si falla (el aviso nunca rompe la pantalla). `ExercisePickerList` lo usa para marcar ejercicios con aviso; la app nunca declara un ejercicio seguro o inseguro. `BodyProgress` usa `bodyMetrics` ya cargados por `UserScreen`.

**Pasos:** `utils/steps.ts` lee el podómetro (`expo-sensors` `Pedometer`) día a día (00:00-24:00 locales; hoy hasta ahora) para hoy y hasta 7 días atrás (iOS guarda ~7) y hace `putSteps(date, steps)` por cada día con >0 (tope 500 000). El backend conserva el máximo del día, así que subir menos no reduce. Un día sin dato del sensor se salta; el primer fallo de red corta el bucle. `useSteps()` (usado en Home; `runningRef` evita sincronizaciones solapadas) sincroniza al montar y al volver a primer plano (`AppState`), pide permiso una sola vez, expone `{ permission, today, activate }` (`activate` abre Ajustes si ya está denegado, porque iOS no vuelve a preguntar). Valor de `today`: se lee el podómetro local y `GET /steps`; si la lectura local es `>=` lo sincronizado se muestra la local (más reciente), si es menor se muestra el del backend (conserva el máximo del día, nunca baja); si el backend falla, respaldo con el valor local. Home etiqueta la fila "Pasos del iPhone" (solo cuenta el podómetro del teléfono). La meta sale del `target` del hábito `steps` (`stepsGoalFrom`; por defecto `STEPS_GOAL = 8000`). Tras sincronizar llama a `syncHabitReminders()`.

**Hábitos (`HabitosScreen`, `api/habits.ts`, `types/habit.ts`):** tipos `water | steps | check | count`; `water` y `steps` derivan su progreso en el backend, `check` (0|1) y `count` (0..1e6) se registran con `logHabit`. `GET /habits` devuelve todos; `/habits/today?date=` solo activos con progreso. Los recordatorios (`reminder_time` "HH:MM") son notificaciones locales (`utils/habitReminders.ts`):
- Ids estables `habit-<id>-<fecha>`: reprogramar el mismo día reemplaza. **Solo se cancelan los ids con prefijo `habit-`** (`cancelOwn`): la notificación de inactividad de sesión usa otro id y no se toca.
- `DAYS_AHEAD = 3` por hábito: iOS conserva como máximo 64 notificaciones locales pendientes por app; con 3 días caben ~21 hábitos con recordatorio y la ventana se rellena en cada sincronización.
- `syncHabitReminders()` está serializada y agrupada (una sola pasada en cola). Lee datos primero: si el backend falla deja los recordatorios existentes; sin permiso cancela los propios. El de hoy se omite si el hábito ya está cumplido y no se programan horas pasadas.
- `useHabitReminders()` (en `Root`) sincroniza al abrir y al volver a primer plano. `ensureReminderPermission()` solo se pide al guardar un hábito con recordatorio (no se pregunta a quien no los usa).
- Web: `SUPPORTED = Platform.OS !== "web"`; todo se salta.

**Eventos (`EventosScreen`, `utils/events.ts`):** fechas objetivo sobre el recurso `goals` (`target_date`). `daysUntil(iso, todayIso)`, `countdownLabel(days)` y `nextEvent(goals, todayIso)` (el pendiente con fecha más cercano, hoy o futuro; lo muestra Home). `PickerField` es el campo opcional de fecha/hora (`mode: "date" | "time"`, valor `"AAAA-MM-DD"` / `"HH:MM"` o `null`; reutilizado en Hábitos para `reminder_time`).

**Guardar:** la franja del entreno de `SessionBar` tiene Pausa (icono), Terminar sin guardar (icono) y **Guardar** ("Terminar" si ya está guardado o descartado). `handleComplete` cuenta series con reps: completo → `handleSave({ finishAfter })`; a medias → aviso y `handleSave({ partial: true, finishAfter: true })`, que filtra las series sin reps antes de validar (también para `validSupersetGroups`) y, tras guardar, hace `stopSession()` + reset a Home → `Cierre` (`ClosingScreen`: recibe un `Closing` ya calculado, `utils/closing.ts`, porque el borrador ya no existe; la comparación con la vez anterior se pide aparte y es opcional). "Terminar" va a Hoy; "Guardar y hacer otro" usa el mismo camino, abre el selector y deja el cierre para "Guardar". Las marcas no se guardan en el móvil: sin conexión al abrir Sesión no se señalan récords (mejor omitirlos que inventarlos); nada hecho → ofrece terminar sin guardar.

**Aviso de inactividad:** `expo-notifications` (notificación local, funciona en Expo Go iOS). El permiso se pide en `prepareSession` (toque explícito, antes de empezar, para que el diálogo de iOS no se cruce con el teclado); `startSession` programa un `TIME_INTERVAL` de 1 h (`INACTIVITY_SECONDS`). La notificación usa identifier fijo `"laystra.inactivity"` (`INACTIVITY_ID`) y se cancela **siempre por ese id**; `touch()` (cualquier edición de series, añadir/quitar serie, guardar) cancela y reprograma con debounce de 2 s. Cuerpo: "Ey, ¿sigues por aquí? Llevas 1 h…". Al terminar la sesión se cancela. Si el permiso se deniega, Hoy lo avisa. Plugin `expo-notifications` en `app.json` con `enableRemoteNotifications: false`: solo se usan notificaciones **locales**, así que NO se pide el entitlement `aps-environment` (push). Sin esa opción el build EAS ad-hoc falla porque el provisioning profile no tiene la capability Push Notifications.

**Temporizador de descanso:** la duración por defecto es global (`utils/restTimer.ts`: `REST_OPTIONS` 60/90/120/180 s, `DEFAULT_REST_SECONDS` 90, AsyncStorage `laystra.restSeconds`, válido 10 s–1 h). Variable de módulo con `getRestSeconds()` síncrono (lo lee `SessionContext`; `loadRestSeconds()` se llama al hidratar) y hook `useRestSeconds()` (usado por el selector de chips en Perfil, `formatRestLabel`). `SessionContext` expone `restEndAt` (ms epoch del fin; `null` = sin descanso; si ya pasó se queda en 0 hasta saltar o completar otra serie), `startRest()` (lo llama `SesionScreen.updateSet` cuando una serie pasa de sin reps a con reps, y reinicia el anterior), `adjustRest(±s)` (restar hasta 0 = saltar; `SessionBar` ofrece ±15 s), `setRestDuration(s)` (botones 1:00–3:00 de `SessionBar`: fin = última serie + s, también con el descanso terminado o saltado) y `skipRest()`. Fin de la cuenta = hora absoluta, por eso sobrevive a matar la app (se persiste en el borrador y se reprograma al restaurar). Aviso: notificación local con id fijo `"laystra.rest"` (`REST_ID`, `TIME_INTERVAL`), reprogramar sustituye y se cancela siempre por id (nunca `cancelAll`, para no tocar `habit-*` ni `laystra.inactivity`); se cancela al pausar (la pausa congela el descanso) y `resumeSession` desplaza `restEndAt` lo que duró la pausa y reprograma; también al saltar/terminar. Con la app en primer plano el `setNotificationHandler` global (en `SessionContext`) suprime banner y sonido solo para `laystra.rest` (el resto se muestra) y un efecto dispara `haptic.success()` al llegar a 0 (solo si `AppState` es `active` y pasaron <3 s). `SessionBar` pinta la cuenta atrás ("Descanso", verde al acabar, botones −15 s/+15 s/Saltar, "Listo" al terminar). Limitación: iOS no permite alarma en bucle; es el sonido estándar de notificación y respeta silencio y Concentración.

**Live Activity de la sesión (`src/liveActivity/`, desde 1.1.0):** pantalla bloqueada e isla con `expo-widgets`, mientras corre el cronómetro: cuenta atrás con barra al descansar; ejercicio y serie que tocan entre descansos. `content.ts` (puro, con tests) decide qué enseña; `findNextSet` lo comparte con el "Siguiente" de Sesión. `SessionActivity.tsx` la dibuja: la función `"widget"` no puede usar hooks ni nada declarado fuera (colores de `theme.ts` repetidos). No existe en Expo Go ni en web (`index.ts` solo la carga con el módulo nativo `ExpoWidgets`). `staleDate` = fin del descanso: iOS la marca caducada y muestra "Descanso terminado" sin la app. Sin push.

**Descanso anotado:** al apuntar las reps de una serie por primera vez, `SesionScreen.updateSet` guarda `restSeconds` (desde la serie anterior, sin pausas; `null` en la primera o si pasó más de 1 h). Viaja como `rest_seconds` desde Sesión, entreno olvidado e Historial (`PUT` lo borraría si no). `components/RestLine` lo enseña sobre la serie y permite corregirlo.

**Calentamiento:** tocar la etiqueta de la serie (`SetRow`) alterna `SetDraft.warmup`, que viaja como `is_warmup` por los mismos tres caminos que el descanso. No cuenta para PR, volumen, número de series, progreso ni "Guardar como rutina"; `utils/autofill` no le copia peso ni reparte el suyo, y `utils/warmup` numera las efectivas desde 1.

**Dropsets (`utils/drops.ts`):** en el formulario las bajadas van dentro de su serie (`SetDraft.drops`), así las rondas de una super-serie siguen alineadas; al guardar, `dropSets` las convierte en filas `is_drop` detrás de ella por los mismos tres caminos, y `buildEditGroups` las vuelve a meter. "Añadir bajada" sale en la última serie hecha (en Historial, en todas); una serie nueva copia las bajadas de la anterior. Sin reps no se guardan. Apuntar una reinicia el descanso. Suman volumen, pero no cuentan como serie ni dan récord.

**Equipo y mancuernas (`utils/equipment.ts`, `components/WeightField`):** `Exercise.equipment` es opcional. Con `"dumbbells"`, el peso de la serie es la suma de las dos en todas partes (borrador, cola, backend, récords): solo `WeightField` traduce al escribir y `formatWeight(…, equipment)` al leer ("2 × 9 kg"). Al enseñar un peso, pásale siempre el equipo.

**Espacios (`api/gyms.ts`, `components/GymChips`):** el elegido vive en `SessionContext` (`gymId`) y se recuerda en `laystra.gym.v1`. Viaja en el borrador, en los entrenos sin guardar y en el `gym_id` del guardado. Un `PUT` sin `gym_id` lo conserva; `null` lo quita.

**Reps raras (`utils/oddReps.ts`, `components/OddRepsLine`):** `SetRow` pregunta por unas reps que parecen un dedo de más: 30 o más y el triple de las buscadas, o 50 sin objetivo. Propone quitar la última cifra. Lo confirmado no se guarda.

**Esfuerzo (`utils/effort.ts`, `components/EffortLine`):** cuánto costó la serie, de 1 ("Muy fácil") a 5 ("Al límite"), en `SetDraft.effort` → `effort`, por los mismos tres caminos. Opcional. Sesión lo pregunta en la última serie hecha; Historial lo ofrece en todas. En un dropset es el de la serie principal; el calentamiento no lleva.

**Manera de hacerlo (`utils/setup.ts`):** el equipo y la unidad van en la fila del formulario y en cada serie (`equipment`); los del ejercicio son los de partida. `withUsualSetups` pone los de la última vez en ese espacio mientras no haya nada escrito ni elegido a mano (`chosen`). `convertDraft` conserva la cifra que se ve al cambiar. `kindKey` (ejercicio + manera) es la clave de récords, Progreso, resúmenes y sugerencias.

**Lastre y ayuda:** solo en peso corporal, en `extra` (kg, + lastre, − ayuda) de cada serie y bajada; `components/BodyweightField` lo pone. `loadOf` da lo que se mueve (cuerpo + `extra`) y eso se guarda en `weight`, con `bw_extra` aparte. En Historial, el `weight` del borrador es el del cuerpo aquel día. `markKg` compara el `extra`, no la báscula.

**Sugerencias (`utils/suggest.ts`, `components/HintLine`; el origen de cada constante, en [SUGERENCIAS.md](SUGERENCIAS.md)):** peso y reps para la primera serie sin hacer de cada ejercicio. Función pura, sin IA ni servidor: `buildSuggestHistory` calcula la fuerza en fresco de cada serie pasada (peso, reps y esfuerzo, corregidos por cómo se llegó a ella) y `suggest` la combina con lo hecho hoy. Cómo se llega lo da `capacityFor`: lo hecho antes ese día (orden, músculos compartidos, esfuerzo y bajadas), el descanso antes de la serie y lo arrastrado de los tres días anteriores. Primero sube reps y luego peso, un salto como mucho y entre los pesos ya usados; no sube con una lesión activa en la zona (`injuryMap`) y baja tras un parón. Calentamientos fuera; las bajadas solo cansan (también las anteriores al 2026-12-29, apuntadas como series sueltas con 15 s de descanso o menos y un 25 % menos de peso). En una super-serie, `inRounds` lee las series por rondas y `partner` marca el ejercicio que va justo antes: sin descanso entre medias se pide menos (`SUPERSET_LOSS`). `sameMachine` deja fuera los días hechos en otra máquina (fuerza un 30 % distinta): antes de la primera serie vale la del último día; después, la que cuadre con lo de hoy. En máquina y polea, `sessionsOf` se queda antes con los días del espacio de hoy (`gymId`); en barra y mancuernas valen todos y los saltos los da `freeWeights`. Un descanso de menos de 20 s entre series sueltas se toma como no medido. `SesionScreen` lee `fetchWorkouts` aparte: si falla, no hay sugerencias y lo demás sigue.

**Objetivo de un ejercicio (`utils/plan.ts`, `components/PlanForm`):** las reps que se buscan en cada serie y sus bajadas, en `target` de `SetDraft` y `DropDraft`. Se guarda con cada serie hecha (`target_reps`) junto al peso que se sugería al apuntarla (`SetDraft.suggested` → `suggested_weight`; en peso corporal, `null`), con `planFields` por los mismos tres caminos; no se guarda en la rutina. Se pregunta al añadir ejercicios (`planQueue`, uno detrás de otro) y desde `ExerciseMenu`. `applyPlan` no toca lo hecho; con `target`, `autofill` no copia pesos. `suggestPlan` da el peso de todas las series por hacer para esas reps, contando con las que van delante; no pide más que un 2,5 % sobre la mejor serie real reciente, ni menos peso del que hoy ha salido con margen para esas reps (`provenToday`). No llegar a las reps buscadas, sin esfuerzo anotado, cuenta como ir al límite. Las bajadas usan la fuerza que quedó en dropsets anteriores (`dropKeeps`).

**Objetivo general (`utils/trainingGoal.ts`):** Hipertrofia, Fuerza, Acondicionamiento o Libre (por defecto), en AsyncStorage `laystra.trainingGoal`. Da el rango de reps y las que deben sobrar. No es `Goal`, que son los eventos.

**Nombre del entreno libre (`utils/workoutName.ts`):** `workoutLabel` da título, marca de libre y figura de un entreno guardado. Sin rutina, según las series efectivas por músculo principal: el 70 % de un tipo da "Empuje", "Tirón" o "Pierna" (o el músculo, si es uno solo); repartido, "Tren superior" o "Full body". No se guarda: se calcula al enseñarlo.

**Entreno olvidado (`session/unsaved.ts`, `utils/unsavedWorkout.ts`):** un borrador caducado con series sin guardar no se descarta: se aparta en `laystra.unsaved.v1` y al abrir la app se pregunta si guardarlo con su fecha. Solo se borra al descartarlo o al guardarlo.

**Añadir/Quitar ejercicio en sesión (`SesionScreen`):** `openAddExercise()` abre el paso `"add"` del picker (hoja "Añadir ejercicio"); `addExerciseToForm` añade un ejercicio con 1 serie vacía y `target_sets: 1` a `formRows` (también en sesión preparada). `removeExercise(index)` lo quita con confirmación si tiene series con reps (no aplica a bloques de superserie: ahí se quitan rondas). **Super-serie a mitad de entreno:** paso `"add-superset"` del picker, o "Hacer super-serie" en `ExerciseMenu` (`SupersetForm`, también en Historial); ambos usan `linkSuperset`, que junta las filas e iguala rondas sin tocar lo hecho. Ambos llaman a `touch()`.

**Hoy (lógica del formulario, ahora en `SesionScreen`):** `buildDraft` pre-rellena el peso de ejercicios `bw` con el último `BodyMetric` (`latestBodyWeight`). `fetchBodyMetrics().catch(() => [])` hace este dato opcional: si falla `/body-metrics`, Hoy sigue usable con pesos vacíos. El `draftKeyRef` existente evita reconstruir y pisar el formulario al hacer refocus mientras la clave fecha/rutina/ejercicios no cambie. Tras guardar (`submitted`), las tarjetas sueltas y `SupersetBlock` nacen colapsadas (solo nombre; tap reexpande). Estado local `expandedAfterSave` (Set de keys; vacío = todo colapsado). Mientras se edita, abiertas como antes. Al salir de la pantalla Sesión el borrador se conserva (vive en `SessionContext`) hasta "Terminar sesión".

**Sensaciones y asistencia (Sesión):** `notes` (en `SessionContext`) viaja en `POST /workouts`; Historial la muestra y la reenvía en `PUT` (omitirla la borraría). `SessionBar` (arriba de `SesionScreen`, solo mientras se edita) lleva cronómetro de sesión, cuenta atrás de descanso (ver "Temporizador de descanso"), la serie que toca (`next`, de `findNextSet`: nombre y "Serie 3 de 5"). Son dos franjas: entreno y descanso. `startedAt`/`lastSetAt`/`restEndAt` viven en `SessionContext` (`SesionScreen` los renombra a `sessionStartedAt`); el tick de 1 s vive dentro de `SessionBar` para no re-renderizar toda la pantalla.

**PR:** `bestWeights` (`Map<exercise_id, BestMark>`, `utils/pr.ts`) guarda mejor peso + `volumeKg` (máx. de `best_set_volume_kg` de `/progress`, `null` si el backend no lo manda). `prFlags` compara una serie contra el histórico: 🏆 (peso) y 💪 (volumen peso×reps, requiere reps > 0). `computePrFlags` lo aplica a toda la sesión y deja el badge solo en la **mejor serie por ejercicio** (peso y volumen por separado; empate → la primera), así 50 kg y luego 49 kg con récord previo de 45 solo marca el de 50. Devuelve `set.id → flags`; `SesionScreen` lo pasa a `SupersetBlock` como `prBySetId`. `PrBadge` pinta el resultado. El histórico se precarga solo para los ejercicios de la rutina del día.

**Agua:** `AguaScreen` — toque en recipiente = añade su capacidad; "Ajustar" abre modal con ¼ ½ ¾ 1 y ±50 ml, y avisa si difiere de la capacidad; >1500 ml pide confirmación; editar la capacidad de un recipiente avisa (no reescribe lo registrado). CSV con `utils/shareCsv.ts`.

**Historial:** `MonthCalendar` enseña un mes y abre debajo los entrenos del día elegido; mes y día salen de `chosenDate`, y si ese entreno ya no existe se abre el último. Las series las pinta `ExerciseBands` (también en Hoy) con `summarizeByExercise`, y el récord sale de `weightRecords`, calculado en el móvil. En edición, "Añadir ejercicio" abre el mismo picker (puede crear uno). `PUT /workouts/{id}` ya aceptaba sets extra. Botón "Exportar CSV" arriba: `exportWorkoutsCsv()` → `new File(Paths.cache, "laystra-workouts.csv")` + `Sharing.shareAsync`.

**Unidades en UI:** `formatWeightUnit` (`src/utils/weightUnit.ts`) transforma `bw` en `PC`; kg/lb pasan sin cambios. Los textos con peso usan `utils/format.ts`. Tras `PUT /exercises/{id}` (`onUpdated`): Historial recarga workouts y convierte el borrador de edición; Progreso recarga `/progress`; Hoy convierte las series del draft y refresca el PR. `convertWeight` duplica `LB_TO_KG` del backend.

**Análisis:** `week_tonnage` se muestra en kg. El backend normaliza lb a kg y trata bw como kg antes de calcularlo, por lo que la etiqueta sigue siendo correcta. Muestra además la variación frente a los 7 días anteriores, las 8 semanas como una carrera (`components/WeekRace.tsx`, con `weekly_tonnage`, si hay al menos dos con datos), el cuerpo del atleta teñido por músculos (`components/Athlete.tsx`) y los récords de 30 días (`recent_prs`, máx. 5). Ambos campos son opcionales en el tipo: con un backend sin desplegar la pantalla queda como antes.

## Sistema de diseño

"La vasija", documentado en [`DESIGN.md`](../../DESIGN.md). Código: `src/theme/theme.ts` (tokens claro/oscuro, `fonts`, `pigment`, `makeStyles`, `useTheme`), `src/components/ui/` (`Txt`, `Screen`, `Card`/`Section`, `Row`, `Button`, `Chip`, `TextField`, `ProgressBar`, `OctagonMark`, `Tile`, `Seal`, `Tag`, `Sheet`, `PickerOption`, `Icon`) y `src/components/Figures.tsx` (`Scene`, `Medallion`, `EmptyMedallion`, `Letter`). `App.tsx` carga las fuentes con `useFonts`. RN no recorta en polígono: los octógonos son PNG, los de un solo color teñidos con `tintColor`. Títulos en línea en la cabecera nativa. Modo Oscuro: `app.json` en `automatic`; Perfil → Apariencia guarda la preferencia (`src/theme/appearance.ts`). Iconos: SF Symbols en iOS (`expo-symbols`), Ionicons como sustituto en web.

## Movimiento

Reglas y valores en [`DESIGN.md`](../../DESIGN.md) → *Movimiento*. Código: `src/motion/motion.ts` (curvas, duraciones, `transition()` para las propiedades CSS de Reanimated, `haptic.*`), `components/ui/PressableScale` y `FadeInView`. Los hápticos no hacen nada en web.

## Vista previa en navegador (web)

`npx expo start --web` (o `w` en el menú de `expo start`) sirve la misma app con `react-native-web` en `http://localhost:8081`. **Es solo para iterar diseño y layout** (más rápido que Expo Go, y se puede abrir en el modo móvil de las DevTools); el iPhone sigue siendo la verdad final: SF vs fuente del navegador, cabecera/gestos nativos, safe areas, hápticos y animaciones del sistema no coinciden.

Lo que cambia en web, y por qué hay helpers:
- `Alert.alert` no hace nada en react-native-web → siempre `showAlert` de `src/utils/alert.ts` (misma firma; usa `window.alert/confirm` en web).
- CSV: `src/utils/shareCsv.ts` descarga el fichero en web y usa `expo-file-system` + `expo-sharing` (importados dinámicamente) en iOS.
- Notificaciones locales no existen en web: `SessionContext` las salta (`NOTIFICATIONS_SUPPORTED`: inactividad y descanso); el cronómetro, la pausa y la cuenta atrás en pantalla funcionan igual (el háptico no hace nada).
- El navegador llama al backend por CORS (`allow_origins=["*"]`); `EXPO_PUBLIC_API_URL` sirve tal cual.

## Contrato API

Tipos duplicados a mano respecto al backend. Catálogos sincronizados a mano: ver `CLAUDE.md` (rama `dev`).

Ejercicios: `types/exercise.ts` expone `WeightUnit = "kg" | "lb" | "bw"` y `api/exercises.ts` implementa GET, POST y `updateExercise` para `PUT /exercises/{id}`.

Tipos v3: `types/habit.ts` (`Habit`, `HabitPayload`, `HabitProgress`), `types/injury.ts` (`Injury`, `InjuryInput`, `BodyArea`, `Severity`), `types/steps.ts` (`StepsDay`), `types/workout.ts` (`duration_seconds?: number | null`). Endpoints: `/habits`, `/habits/today`, `/habits/{id}/log`, `/injuries` (`?active=`), `/steps` (`?days=&end=`) y `PUT /steps/{date}`.

Catálogos sincronizados manualmente:
- `BodyArea` / `Severity` (`types/injury.ts`, `utils/injuryMap.ts`) ↔ schemas de `injury` del backend; `BODY_AREA_MUSCLES` debe usar nombres de `MUSCLE_GROUP_ORDER`
- `MUSCLE_GROUP_ORDER` (`utils/exercisePicker.ts`) ↔ `muscle_taxonomy.py`
- `EQUIPMENT` (`utils/equipment.ts`) ↔ `schemas/exercise.py`
- `WeightUnit` (`backend/app/units.py`) ↔ `types/exercise.ts` + `utils/weightUnit.ts`
- `validSupersetGroups` (`utils/superset.ts`) ↔ `services/superset.py`

## Verificación

```bash
npm run typecheck   # desde mobile/
```

Sin tests unitarios por ahora — verificación en dispositivo vía Expo Go o build EAS `preview`.

## Build

Sin Mac — iOS vía EAS. Ver `eas.json`. Salir de Expo Go implica development build.

Dependencias nativas en Expo Go (directas en `package.json`): `expo-file-system` / `expo-sharing` en la línea SDK 58. No fuerzan development build. Un build EAS `preview` anterior a v2/SDK 57 hay que reconstruirlo para CSV y para el bump de SDK.

**v3 — requieren build nativo nuevo** (módulos y permisos nativos declarados en `app.json` → `plugins`; un build EAS `preview` anterior no los lleva):
- `expo-image-picker` (foto de perfil; `photosPermission`).
- `expo-sensors` (podómetro; `motionPermission`).
- `@react-native-community/datetimepicker` (`PickerField`).
- `expo-notifications` ya existía (solo locales, `enableRemoteNotifications: false`); los recordatorios de hábitos la reutilizan.
Los tres primeros se importan o usan de forma que en web no rompen (picker y file-system con `import()` dinámico; `PickerField` cae a texto; `Pedometer` devuelve `unavailable`), pero la comprobación real debe hacerse en dispositivo.

## Sin conexión (`src/offline/`)

- `net.ts`: `cachedGet` guarda la última respuesta y la devuelve si el servidor cae (red, tiempo agotado o 5xx). Cubre semana, rutinas, ejercicios, peso y entrenos.
- `today.ts`: réplica de `GET /today` sobre la copia. Si cambia `routers/today.py`, cambiar también aquí.
- `changes.ts`: ejercicios y rutinas creados o editados sin conexión. El id lo pone la app (`newId`) y es ya el definitivo, así que rutinas, borrador y entrenos apuntan bien desde el principio. Una entrada por elemento, gana lo último. `fetchExercises`, `fetchRoutines` y `fetchToday` ponen lo pendiente encima de lo leído. Un rechazo del servidor se conserva y sale en el aviso; se descarta si ya no existe o si se ha hecho general.
  Un entreno que usa algo aún sin subir (`waitsForChanges`) espera detrás: adelantarlo lo dejaría sin rutina.
- `saveChange.ts`: guarda directamente o encola; lo usan `api/exercises.ts` y `api/routines.ts`.
- `outbox.ts`: primero sube lo de `changes.ts` y luego la cola de entrenos sin guardar; se reenvían con su `client_id` al abrir la app, al volver a ella o al recuperar el servidor.
- `status.ts`: estado que leen el aviso `OfflineBanner`, Hoy y Home.
- Fuera: borrar rutinas, la semana, el agua, los hábitos y el resto de escrituras necesitan servidor.
