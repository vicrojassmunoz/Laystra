# De dónde salen las sugerencias de peso

Constantes de `src/utils/suggest.ts` y en qué se apoyan (revisado el 2026-12-29, pensando en hipertrofia).

| Pieza | Valor | Apoyo |
|---|---|---|
| Reps ↔ fuerza (`REP_*`) | `peso × (1 + (reps − 1)^0,85 / k)`, con `k = 1,25 × (−2,55 + 4,58 × ln kg)` | La forma, de [303.494 series de una app](https://arxiv.org/abs/2603.17495) (preprint, su autor trabaja en ella): cada rep vale más con poco peso. El 1,25 es nuestro, para cuadrar con [Nuzzo 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10933212) en press banca |
| Cansancio por serie (`TIRING`, `MAX_LOSS`, `LOSS_SETS`) | Al fallo cansa 1,6 veces lo que dejando una rep; como mucho se pierde un 22 % | Ajustado a las reps por serie de [Refalo 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9908800) (tabla S4.3 del suplemento). El tope con muchas series es una extrapolación |
| Descanso corto (`REST_*`) | Falta un 7 % al minuto, un 4 % a los dos y un 2 % a los tres | Aproximado a [Rahimi 2005](https://pmc.ncbi.nlm.nih.gov/articles/PMC3899651/) (sentadilla, 1, 2 y 5 min) |
| Parón (`BREAK_DAYS`) | Baja desde las tres semanas | La fuerza aguanta [unas cuatro](https://www.strongerbyscience.com/detraining/); se deja una de prudencia |
| Reps que sobran por esfuerzo, músculos compartidos, arrastre de otros días, super-serie, bajadas, progreso | Sin cambios | Estimaciones propias |
| Otra máquina (`OTHER_MACHINE`) | Si la fuerza de hoy y la de otro día difieren más de un 30 %, ese día no cuenta | Datos propios: en la misma máquina varía hasta un 15 %; en el remo amplio, al cambiar, un 80 % |
| Placa de arriba (`ROUND_UP`) | Entre dos placas, la más cercana si se pasa menos de un 6 % | Datos propios, abajo |
| Espacio (`sessionsOf`) | En máquina y polea, lo hecho en el espacio de hoy; si no hay, lo apuntado sin espacio; si tampoco, lo de otro, y se dice | Las placas cambian de un gimnasio a otro. La barra y las mancuernas pesan igual |
| Saltos del peso libre (`freeWeights`) | Barra, 2,5 kg contados desde lo ya usado; dos mancuernas, 2 kg entre las dos hasta 20 y luego 5; una, 1 kg hasta 10 y luego 2,5 | Los juegos de mancuernas habituales |
| Erratas (`TYPO`) | Cinco veces las reps buscadas cuentan como las buscadas | El 30 dic se apuntó 101 por 10 |

## Comprobado con los datos reales

Error medio del peso calculado, antes de redondear a los discos, frente al que se cogió:

| Entreno | Antes | Ahora |
|---|---|---|
| 22 dic, empuje (27 series) | 15,7 % | 14,5 % |
| 26 dic, tirón (17) | 7,6 % | 6,8 % |
| 29 dic, empuje (31) | 11,8 % | 9,5 % |

Ya redondeado casi no cambia (15,9 → 15,3 %, 5,0 → 5,2 % y 10,0 → 9,4 %): con saltos de 5 kg, las dos versiones suelen caer en el mismo disco. Son tres entrenos y el peso cogido no siempre es el mejor posible, así que sirve para descartar errores, no para afinar decimales.

Probado y descartado por no mejorar: más reps de reserva por esfuerzo, la última serie sin margen, el salto al siguiente disco tras una serie con margen y dejar pasar un 5-10 % al redondear.

## Con el entreno del 2026-12-30

Aquí el error del peso sugerido (ya redondeado) se mide contra el que habría dado las reps buscadas dejando una, según el esfuerzo anotado; no se compara con la tabla anterior.

| Entreno | Antes | Ahora |
|---|---|---|
| 26 dic, tirón (17) | 6,1 % | 5,7 % |
| 29 dic, empuje (31) | 12,1 % | 10,0 % |
| 30 dic, tirón (28) | 7,7 % | 6,5 % |

Son los mismos datos con los que se ajustó. El 22 dic no sirve: lleva dropsets apuntados como series sueltas. Redondear hacia arriba hasta un 10 % mejora el 29 dic y empeora los otros dos: se queda en el 6 %. La primera serie en otra máquina sigue saliendo mal (nada avisa del cambio); se corrige desde la segunda.

## Con lastre o ayuda (2026-12-30)

Se calcula con lo que se mueve (cuerpo ± kilos) y luego se convierte en lastre o ayuda: uno ya usado que esté cerca, o saltos de 2,5 kg de lastre y de 5 kg de ayuda. Son saltos habituales, no medidos. Solo se propone lo que ya se ha usado en ese ejercicio. La ayuda cuenta por espacio, como una máquina. Hay un solo día con ayuda (Fondos, 22 dic): sin comprobar todavía con datos.

El historial va por equipo: lo hecho en máquina no sirve para mancuerna. Repitiendo los entrenos del 26, 29 y 30 de diciembre, el error no cambia (5,7, 10,0 y 6,3 %).

## Con espacio y equipo (2026-12-30)

Los mismos entrenos y la misma medida, con las dominadas ya en PC (por eso el 30 dic tiene 25 series) y el curl martillo del 26 dic corregido:

| Entreno | Antes | Ahora |
|---|---|---|
| 26 dic, tirón (17) | 5,7 % | 5,7 % |
| 29 dic, empuje (31) | 10,0 % | 10,0 % |
| 30 dic, tirón (25) | 6,7 % | 6,3 % |

La mejora sale de una sola serie, la de la barra romana. El efecto del espacio aún no se puede medir: ninguna máquina se ha repetido en el mismo gimnasio tras pasar por otro.

Probado y descartado por empeorar: usar los saltos del peso libre también entre dos pesos ya usados (26 dic, 6,4 %).
