# Skins y personajes — la visión grande

**Estado: SOLO IDEA — aparcada por decisión del dueño** (2026-11-02). Nada de esto entra en [V3.md](V3.md) ni se implementa hasta que se pida explícitamente. Sustituye al antiguo ítem #14 de [ROADMAP.md](ROADMAP.md) ("modos visuales"). El diseño de abajo se conserva para cuando se retome.

## La idea
Laystra tiene hoy una versión muy funcional ("Native Calm"). Se añade un sistema de **skins**: cada skin es un *mundo* completo, no solo una paleta. La primera skin temática es **Grecia clásica**: estética de templo, citas de filósofos y **personajes** que hablan en el contexto de cada pantalla, con tono más de videojuego:

- **Análisis → Atenea.** Un botón que la invoca: la IA analiza tus analíticas y Atenea te dice algo, con su voz.
- **Sesión → Filóctetes** (u otra figura: Heracles, Milón de Crotona...). Te habla durante el entreno: al terminar un descanso, ante un PR, en la última serie, al acabar.
- Otros posibles (a decidir): Hipócrates para lesiones y descanso, Hermes para hábitos y recordatorios.

La skin por defecto sigue siendo la funcional; las demás son opt-in (Perfil → Apariencia). Esto respeta el principio de PRODUCT.md "silencioso por defecto": el volumen sube solo si el usuario elige un mundo más expresivo.

## Idea clave: dos capas
La IA es la capa cara y la última; **gran parte del encanto no la necesita**.

| Capa | Qué es | IA | Coste |
|---|---|---|---|
| **1. Skin** | Tokens de color/tipografía, ornamentos, copy alternativo, personajes y **bancos de frases** disparados por eventos de la app (PR, fin de descanso, última serie, sesión terminada, racha, hábito cumplido...) | No | Solo JS; gratis, funciona offline |
| **2. Voz** | Frases generadas con la personalidad del personaje y los datos del usuario: el análisis de Atenea, comentarios de Filóctetes sobre la sesión real | Sí | Tokens; requiere presupuesto (abajo) |

Así la skin griega se puede entregar y disfrutar **antes** de la IA, y la IA llega como mejora de algo que ya funciona.

## Capa 1 — arquitectura de skins (sin IA)

Una skin es un objeto:
```
Skin {
  id, nombre,
  tokens: { light, dark }          // mismo contrato que theme.ts (bg, surface, tint, gold...)
  tipografía: familia de títulos (p. ej. serif clásica vía expo-font), números tabulares se mantienen
  ornamentos: SVG (meandro/greca en bordes, columnas, laurel)  // react-native-svg
  copy: { clave → texto }           // solo las cadenas que cambian de tono
  personajes: { analisis: Atenea, sesion: Filóctetes, ... }  // nombre, icono/ilustración, bancos de frases por evento
  citas: banco de citas (Home, descansos)
}
```
- **S0 — cimiento (aparcado; sería lo primero al retomar):** `appearance.ts` ya guarda Sistema/Claro/Oscuro; se añade un `skinId` (AsyncStorage) y un `useCopy()` mínimo (clave → texto) para las cadenas sensibles a tono. Skin por defecto = comportamiento actual, sin diferencias visibles. Las pantallas nuevas de v3 usan tokens y `useCopy` desde el principio.
- **S1 — motor de eventos de personaje:** un `emitEvent('pr' | 'rest_end' | 'last_set' | 'session_end' ...)` desde Sesión/Hábitos; el personaje activo elige una línea del banco (con anti-repetición). Sin skin temática, no hace nada.
- **S2 — skin Grecia:** paleta (dirección: mármol/arena y azul egeo en claro; noche egea en oscuro; acentos terracota y oro), tipografía de títulos, ornamentos, citas, bancos de frases de Atenea y Filóctetes, "hazañas" en lugar de logros si se decide gamificar. El diseño final lo resuelve una pasada con `impeccable` y se documenta en DESIGN.md.
- **S3 — selector** en Perfil → Apariencia con vista previa.

Reglas heredadas de DESIGN.md: respetar Reduce Motion, tema claro/oscuro en **cada** skin, 44 pt de objetivo táctil, y el movimiento de cualquier personaje (aparición de una línea, etc.) es sutil y con las mismas curvas. Todo lo nativo se comprueba en el iPhone, no solo en web.

### Citas
Se usan citas de dominio público de autores griegos (Heráclito, Platón, Aristóteles, Epicteto, Sócrates...). **Cuidado con las apócrifas**: muchas frases virales atribuidas a Aristóteles ("somos lo que hacemos repetidamente") son de otro autor. Cada cita se verifica y se guarda con autor y obra cuando se conozca.

### Videojuego (opcional, a decidir)
"Más videojuego" puede quedarse en tono y personajes, o añadir mecánicas ligeras ligadas a la skin: rangos, hazañas por hitos (primer PR, racha de 4 semanas), marcadores de nivel. Es alcance extra: solo si el dueño lo pide; no es necesario para la skin Grecia.

## Capa 2 — voz con IA (futuro)

Requisitos y decisiones ya tomadas o previsibles:
- **La llamada al modelo vive en el backend**, nunca en la app (la clave API no puede ir en el binario). El backend es auto-alojado, así que el coste de tokens lo asume el dueño.
- **Entrada estructurada y resumida**, no la base de datos entera: volumen reciente, PRs, días sin entrenar por grupo muscular, notas ("Sensaciones"), hábitos, **lesiones activas**.
- **Lesiones como restricción dura:** el prompt las recibe siempre y la instrucción es no recomendar ejercicios que las carguen. Además, la respuesta no es consejo médico y la UI lo deja claro; ante dolor, el personaje sugiere parar o consultar a un profesional.
- **Personaje = prompt de sistema** (voz, ámbito, longitud corta) + el evento/pantalla donde habla. Salida corta y en español.
- **Disparo por botón** donde sea costoso (Análisis → "Consultar a Atenea"); en Sesión, las líneas frecuentes salen del banco (capa 1) y la IA se reserva para momentos puntuales (resumen al terminar).
- **Sesión rápida con recomendaciones:** al elegir ejercicios, la IA sugiere según lo que lleva sin entrenar y las lesiones (v3.1 deja el hueco).
- **Modelo:** el más pequeño que dé buena calidad para frases cortas; el análisis puede usar uno mayor. Configurable por entorno. Al implementarlo, consultar la skill `claude-api` para ids y parámetros vigentes.
- **Estimación de datos:** sin histórico suficiente la IA aporta poco; las notas y los hábitos de v3 ya alimentan esto.

### Presupuesto de tokens y superusuarios
- Tabla `ai_usage` (usuario, fecha, tokens de entrada/salida, personaje/funcionalidad) y un chequeo **antes** de cada llamada: cuota diaria/mensual por usuario, con respuesta clara al agotarse ("Atenea descansa hasta mañana") en lugar de un error.
- **Rol de superusuario** (el dueño) con cuota mucho mayor o sin límite.
- Esto solo tiene sentido con **cuentas**, que no existen (la app es de un usuario, sin auth). Mientras haya un único usuario, basta un límite global configurable por entorno para proteger el gasto. Las cuentas son la bifurcación grande de la meta "abrir al mundo" (~1,5 años): ahí entran `user_id`, auth, hosting más allá del PC con túnel, y la foto de perfil subida al servidor.

## Orden propuesto
1. v3 completa (hábitos, eventos, perfil...), sin skins.
2. **S0** al retomar la idea (tocará algo de copy en pantallas ya hechas; es un refactor pequeño).
3. **S1–S3: skin Grecia sin IA** (citas, personajes con bancos de frases). Ya es disfrutable.
4. **IA** (v4): botón de Atenea en Análisis primero (menor frecuencia, mayor valor), con límite global; luego voz de sesión y recomendaciones en Sesión rápida.
5. Cuentas y presupuesto por usuario cuando la apertura al mundo sea real.

## Decisiones abiertas
1. Qué personajes entran en la primera skin (Atenea y Filóctetes fijos; ¿Hipócrates, Hermes?) y si Filóctetes es el entrenador definitivo o se deja elegir.
2. Ilustraciones: ¿iconos/SVG sencillos propios, o assets de imagen? Afecta al tamaño de la app y a derechos de uso: nada de arte con copyright.
3. ¿Mecánicas de videojuego (rangos, hazañas) o solo tono?
4. Otras skins futuras tras Grecia (las del #14 antiguo: fitness, videojuego, minimalista) y si cada una trae sus propios personajes.
