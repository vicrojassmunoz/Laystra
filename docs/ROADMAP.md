# Roadmap de ideas futuras — App de progreso físico

No tocan el MVP actual (rutinas + calendario + log + progreso, ver [MVP.md](MVP.md)). **No implementar nada de aquí a menos que se pida explícitamente.**

Entregado: [CHANGELOG.md](CHANGELOG.md). Spec de la última tanda cerrada: [V2.md](V2.md).

**Leyenda de columnas:** *Capa* = backend / mobile / ambos. *Expo Go* = si funciona sin development build.

---

## Próxima tanda sugerida

**Planificado (2026-11-02): [V3.md](V3.md)** (hábitos, eventos, perfil con foto/lesiones/progreso, pasos, sesión rápida, migración de datos, repo cuidado) y la visión grande de **skins + personajes con IA** en [SKINS.md](SKINS.md). Lo de abajo es el análisis previo de candidatos, que V3 absorbe en parte.

Tras la versión "Native Calm" (2026-11-02, ver [HANDOFF.md](HANDOFF.md)), candidatos en este orden de coste/valor:
1. **#8 Temporizador de descanso con alarma:** ahora probablemente solo JS, porque las notificaciones locales ya funcionan en el build instalado.
2. **Migrar los datos del dev local a producción** (el Docker está vacío de entrenos) y **persistir la sesión** (AsyncStorage ya instalado; guardar también la duración del entreno).
3. **Pasos:** primero Pedometer (`expo-sensors`, barato); HealthKit (#17/#19) exige nueva capability y regenerar el provisioning profile.
4. **Calidad:** tests Jest de utils puras, pasar `reviewer`, unificar los pickers de ejercicio.

---

## Backlog priorizado

### Ahora — coste barato

| # | Ítem | Capa | Expo Go | Depende de | Hecho cuando | Descripción |
|---|------|------|---------|------------|--------------|-------------|

### Después — coste medio

| # | Ítem | Capa | Expo Go | Depende de | Hecho cuando | Descripción |
|---|------|------|---------|------------|--------------|-------------|
| 8 | Temporizador de descanso con alarma real | mobile | **no** (EAS) | — | Alarma suena con app en background | Primer salto fuera de Expo Go (`eas-agent`). Notificaciones locales fiables. Nota 2026-11-02: la infraestructura de notificación local ya existe (`SessionContext`, aviso de inactividad de 2 h con `expo-notifications`); falta el temporizador de descanso con cuenta atrás y alarma. |
| 9 | Home con silueta de cuerpo tapeable | mobile | sí | — | Tocar región del SVG filtra/navega por grupo muscular | `react-native-svg` + asset con regiones mapeadas a las 8 categorías de `muscle_group_primary`. |
| 19 | Contador de pasos | ambos | MVP sí / completo **no** (EAS) | #17 (versión completa) | Tile en Home con pasos de hoy, objetivo diario e histórico semanal | **MVP:** `expo-sensors` `Pedometer` (Expo Go; en iOS ~7 días de historial, solo iPhone, sin Watch). **Completo:** leer pasos de HealthKit (#17), que ya agrega iPhone + Watch + otras apps; pide permiso una vez, no hay que pasar datos a mano. Requiere build EAS. Backend: resumen diario de pasos. Decisión pendiente: arrancar con Pedometer o saltar a HealthKit. |

### Algún día — coste grande

| # | Ítem | Capa | Expo Go | Depende de | Hecho cuando | Descripción |
|---|------|------|---------|------------|--------------|-------------|
| 11 | Tipos de sesión (fuerza / cardio / otro) | ambos | — | — | Modelo que soporte cardio (distancia/tiempo) sin romper fuerza | **`Goal` manual ya existe (v1)** — esto es otra cosa: generalizar `Workout`/`Session` con `session_type` y campos por tipo. **Decisión vigente: no hacerlo** hasta que cardio sea un plan real, no "por si acaso". |
| 12 | Split/balance desacoplado del calendario | ambos | sí | — | Usuario define split propio; app prioriza por desfase muscular | Usa datos de "días sin entrenar" (ya en Análisis, v1). Reengancha con #11 si hay categorías no-fuerza. |
| 13 | Análisis en directo durante la sesión | mobile | sí* | #8 (#7 ya hecho) | Sugerencias reactivas al loguear cada set | Lógica en tiempo real, no post-sesión. *Alarma en background requiere #8 (EAS). Solo cuando #7+#8 estén maduros en uso real. |
| 14 | **Skins con mundo propio + personajes** (la grande; sustituye a "modos visuales") | mobile (+ backend con IA) | sí (capa 1) | Aparcada: solo idea; IA: #15 | Skin Grecia seleccionable en Perfil con citas y personajes (Atenea en Análisis, Filóctetes en Sesión) | Skin = tokens + tipografía + ornamentos + copy + personajes con bancos de frases por evento (sin IA); la IA añade la voz (análisis de Atenea, comentarios de sesión). Spec en [SKINS.md](SKINS.md). |
| 20 | Sesión rápida → "Rutina libre" | mobile | sí | — | Sesión sin rutina; al terminar se puede guardar como rutina | Spec en [V3.md](V3.md) fase 3.1. Con IA: recomendaciones al elegir ejercicios. |
| 21 | Lesiones en el perfil | ambos | sí | — | Lesión activa avisa al añadir ejercicios que la cargan | Spec en V3.md 3.2. Estructurado para que la IA (#15) las use como restricción dura. |
| 22 | Foto de perfil + Perfil con progreso y medidas más bonitas | mobile | sí (build nuevo para el selector de fotos) | — | Foto persistente en el dispositivo; peso/medidas con inicio, ahora y variación | Spec en V3.md 3.2. Foto solo en el dispositivo hasta que haya cuentas. |
| 23 | Hábitos (agua, pasos, creatina...) + Eventos con cuenta atrás | ambos | sí (build nuevo para date picker) | #19 para pasos | Meta del día con recordatorio condicional; evento con "faltan N días" en Home | Refactor de Objetivos. Spec en V3.md 3.4. |
| 24 | Cuentas, presupuesto de tokens por usuario y superusuarios | ambos | — | #15 | Cuota por usuario con rol de superusuario | Meta "abrir al mundo" a ~1,5 años (≈ 2028). Solo con cuentas; hoy basta un límite global. Ver SKINS.md. |
| 25 | Repo de GitHub más cuidado | repo | — | UI de V3 (capturas) | README con capturas, CI verde, descripción y licencia | Spec en V3.md 3.7 (README en español); hay que añadir README/LICENSE/.github a la lista de checkout hacia `main`. |
| 15 | IA para analizar registro y planificar | ambos | — | histórico + #6 | Endpoint LLM con sugerencias útiles | Dificultad real = tener datos suficientes. `notes` (#6) alimentan esto. |
| 16 | Integración Strava | ambos | — | — | OAuth + sync de actividades | Infraestructura OAuth, tokens, jobs. |
| 17 | Apple Health / HealthKit | mobile | **no** (EAS) | #8 | Lectura/escritura de métricas acordadas | Config plugin + development build. |

---

## Ítems retirados del backlog

PR por volumen (**#1**), `notes` (**#6**), asistencia en sesión (**#7**) y registro de agua (**#18**) están en [CHANGELOG.md](CHANGELOG.md) → entrada **2026-11-01**.

Las unidades de peso por ejercicio (el **#10** posterior, kg/lb/PC) están en [CHANGELOG.md](CHANGELOG.md) → entrada **2026-09-14**.

Los de Home-as-hub (el **#10** anterior) están en [CHANGELOG.md](CHANGELOG.md) → entrada **2026-09-07 — Home hub**.

Los de v2 (**#0, #2, #3, #4, #5**) están en [CHANGELOG.md](CHANGELOG.md) → entrada **2026-08-30 — v2**.

Los antiguos ítems 2, 3, 4 y 11, y la mitad de peso del antiguo ítem 1, están en [CHANGELOG.md](CHANGELOG.md) → entrada **2026-08-16 — v1**.
