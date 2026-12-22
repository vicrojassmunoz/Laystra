# Diseño de Laystra: "La vasija"

Lectura obligatoria antes de tocar la interfaz. Decidido con el dueño el 2026-12-22. El producto está en [PRODUCT.md](PRODUCT.md).

**Estado: solo Home está migrada.** Las demás pantallas siguen con [Native Calm](docs/DESIGN-native-calm.md) y no se tocan sin el OK del dueño. No mezcles los dos sistemas en una pantalla.

## Idea
Laystra se ve como una vasija griega: figuras de cerámica ática real, planas, en negro y dorado. Referencia: el juego *Apotheon*. Al abrirla debe dar épica, orgullo y ganas de entrenar.

La épica vive en Home y en los récords y logros. Donde se apunta (Sesión, formularios) manda la rapidez: sin figuras. Los mitos no entran en botones ni en textos normales.

## Color
Tokens `vasija` en `mobile/src/theme/theme.ts`. Nunca hex sueltos en una pantalla.

Pigmentos de las escenas, iguales en claro y oscuro (`pigment`):

| Dorado | Tinta | Marfil | Bronce |
|---|---|---|---|
| `#C9973F` | `#110E09` | `#F6E8CC` | `#7A381C` |

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | `#E9DCBF` | `#110E09` | Fondo |
| `surface` | `#DCCB9F` | `#241D12` | Avisos y campos |
| `label` | `#110E09` | `#F6E8CC` | Texto y fondo del botón principal |
| `labelSecondary` | `#5A4D34` | `#BBAA85` | Texto secundario |
| `labelTertiary` | `#63553A` | `#93835F` | Texto de apoyo |
| `separator` | `rgba(17,14,9,.28)` | `rgba(201,151,63,.35)` | Filetes de 1 pt |
| `tint` | `#110E09` | `#C9973F` | Marca de hoy, Λ, controles |
| `onTint` | `#F6E8CC` | `#110E09` | Texto sobre `tint` o sobre el botón |

- El dorado es plano. En claro nunca va como texto sobre arena: no se lee.
- El bronce solo aparece dentro de las figuras.
- `success`, `danger`, `warning` y `water` solo comunican estado.

## Tipografía
Dos familias gratuitas (OFL) en `mobile/assets/fonts/`. Siempre a través de `Txt`.

- **Piazzolla Black**: `largeTitle` 34/41, `title1` 28/34, `title2` 22/28, `title3` 20/25. Títulos y botón principal.
- **Sofia Sans**: el resto. Medium (500) normal; Bold (700) para datos, enlaces y nombres.
- Mayúscula solo inicial. Sin versalitas ni interletrado.
- Cada peso es una familia distinta: en React Native `fontWeight` no cambia de archivo en una fuente propia. `Txt` ya lo resuelve.

## Composición
- Franjas de lado a lado, esquinas rectas. Márgenes: 24 pt para texto y filas, 16 pt para la semana.
- Las filas se separan con filetes, no con tarjetas. Altura mínima 50 pt. Texto a la izquierda, dato en negrita a la derecha; sin icono ni flecha.
- Botón principal: 60 pt de alto, a todo el ancho, pegado a la escena, fondo `label`. Uno por pantalla.
- Acción secundaria: texto en negrita, 44 pt.
- Las tarjetas solo sobreviven en los avisos (sin conexión, versión nueva).

## Figuras
Componentes en `mobile/src/components/Figures.tsx`; origen y licencias en `mobile/assets/figuras/CREDITOS.md`.

- **Escena** (`Scene`): a todo el ancho, **una por pantalla**, con filete dorado de 3 pt arriba y abajo.
- **Medallón** (`Medallion`): busto en marco **octogonal**, para cuando la figura no sale entera. 100 pt para elegir entreno, 54 pt en la semana (menos si no caben).
- **Λ** (`Lambda`): un día sin nada. 16 pt, opacidad 0,55.
- Las figuras negras van sobre dorado y las doradas sobre negro, en ambos modos. No se invierten: las caras se deforman.
- Preparado pero sin hacer: el mismo medallón con opacidad 0,38.

| Entreno | Figura | Se deduce de |
|---|---|---|
| Pull | Heracles | "pull", "tirón", "espalda", "bíceps", "dominad…" |
| Push | Atenea | "push", "empuje", "pecho", "hombro", "tríceps" |
| Pierna o cardio | Corredores | "leg", "pierna", "cardio", "correr", "carrera" |
| Libre | Cástor | sin rutina |

Una rutina sin pistas en el nombre recibe siempre la misma figura (`utils/figure.ts`).

Una figura nueva sale de una foto de cerámica real con licencia que lo permita, se limpia sin redibujarla y se acredita. Ni generada por IA ni construida con formas geométricas.

## Home
De arriba abajo: "Laystra" y Perfil, título, escena, acción, semana, filas.

| Situación | Título | Escena | Acción |
|---|---|---|---|
| Sesión abierta | Rutina y reloj | La suya | Volver a la sesión |
| Entreno hecho hoy | Rutina, series y kg | La suya | Hacer otro entreno |
| Entreno preparado | Rutina, ejercicios y series | La suya | Empezar sesión |
| Sin plan | ¿Qué entrenas hoy? | Corredores | Un medallón por rutina, y Libre |

La semana cuenta lo hecho: un día pasado sin entrenar queda con la Λ, sin marca de fallo. Hoy va subrayado.

## Movimiento
Solo respuesta al toque: `PressableScale` y los hápticos de `motion/motion.ts`, con sus duraciones actuales. Las figuras no se animan. Se respeta Reducir movimiento.

## Accesibilidad
Toque mínimo de 44 pt. Texto normal con contraste de 4,5:1 o más. Las figuras no se leen en VoiceOver; el control que las contiene lleva su etiqueta.

## Prohibido
- Mármol, terracota o naranja de fondo.
- Dorado metálico, degradados, brillos, sombras y desenfoques.
- Grecas, columnas y laureles como adorno.
- Figuras geométricas, 3D o con aspecto de IA.
- Figuras en Sesión o en formularios.
- Más de una escena por pantalla.
- Tarjetas para agruparlo todo, esquinas redondeadas y píldoras.
- Iconos decorativos y emoji.
- Textos de relleno, frases motivacionales y cifras inventadas.

## Comprobar un cambio
Capturas en claro y oscuro a 390×844 y a 320 pt de ancho (`tools/visual/README.md`), comparadas con este documento. Después, el iPhone con Expo Go: la web no detecta errores nativos.
