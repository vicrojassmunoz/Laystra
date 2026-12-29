# De dónde salen las sugerencias de peso

Constantes de `src/utils/suggest.ts` y en qué se apoyan (revisado el 2026-12-29, pensando en hipertrofia).

| Pieza | Valor | Apoyo |
|---|---|---|
| Reps ↔ fuerza (`REP_*`) | `peso × (1 + (reps − 1)^0,85 / k)`, con `k = 1,25 × (−2,55 + 4,58 × ln kg)` | La forma, de [303.494 series de una app](https://arxiv.org/abs/2603.17495) (preprint, su autor trabaja en ella): cada rep vale más con poco peso. El 1,25 es nuestro, para cuadrar con [Nuzzo 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10933212) en press banca |
| Cansancio por serie (`TIRING`, `MAX_LOSS`, `LOSS_SETS`) | Al fallo cansa 1,6 veces lo que dejando una rep; como mucho se pierde un 22 % | Ajustado a las reps por serie de [Refalo 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9908800) (tabla S4.3 del suplemento). El tope con muchas series es una extrapolación |
| Descanso corto (`REST_*`) | Falta un 7 % al minuto, un 4 % a los dos y un 2 % a los tres | Aproximado a [Rahimi 2005](https://pmc.ncbi.nlm.nih.gov/articles/PMC3899651/) (sentadilla, 1, 2 y 5 min) |
| Parón (`BREAK_DAYS`) | Baja desde las tres semanas | La fuerza aguanta [unas cuatro](https://www.strongerbyscience.com/detraining/); se deja una de prudencia |
| Reps que sobran por esfuerzo, músculos compartidos, arrastre de otros días, super-serie, bajadas, progreso | Sin cambios | Estimaciones propias |

## Comprobado con los datos reales

Error medio del peso calculado, antes de redondear a los discos, frente al que se cogió:

| Entreno | Antes | Ahora |
|---|---|---|
| 22 dic, empuje (27 series) | 15,7 % | 14,5 % |
| 26 dic, tirón (17) | 7,6 % | 6,8 % |
| 29 dic, empuje (31) | 11,8 % | 9,5 % |

Ya redondeado casi no cambia (15,9 → 15,3 %, 5,0 → 5,2 % y 10,0 → 9,4 %): con saltos de 5 kg, las dos versiones suelen caer en el mismo disco. Son tres entrenos y el peso cogido no siempre es el mejor posible, así que sirve para descartar errores, no para afinar decimales.

Probado y descartado por no mejorar: más reps de reserva por esfuerzo, la última serie sin margen, el salto al siguiente disco tras una serie con margen y dejar pasar un 5-10 % al redondear.
