# Pendiente de probar en el iPhone

Build de referencia: EAS `preview` `552b388a` (1.3.0, 2026-12-23). La versión en ejecución sale al final de Perfil. Marcar lo que funcione; debajo de lo que falle, apuntar qué pasó.

## Primero
- [x] La app instalada es el build nuevo y recibe actualizaciones (la versión sale en Perfil; 2026-12-21)

## Sesión
- [ ] Elegir ejercicio con los medallones de músculo (2026-12-29, publicado): la tira se desliza, filtra, y con el teclado abierto deja sitio a los resultados
- [ ] Sesión rápida: empezar, loguear y guardar; aparece en Historial con su duración
- [ ] "Guardar como rutina" crea una rutina usable en Semana
- [ ] Cerrar la app a mitad de sesión y reabrir: siguen el cronómetro y las series
- [ ] Descanso con el móvil bloqueado: suena el aviso
- [ ] Saltar el descanso o loguear la siguiente serie antes: no suena
- [ ] Pausar la sesión: no llegan avisos sueltos

- [x] Tocar "Completar" dos veces seguidas guarda un solo entreno (2026-12-21: se guardó uno; a mano no da tiempo al segundo toque)
- [ ] Editar la rutina de hoy a mitad de sesión no borra las series escritas

## Cambios del 2026-12-22 (publicados; cerrar y abrir la app para recibirlos)
- [ ] Los selectores de ejercicio (Sesión, Rutinas, Historial) abren, buscan y se cierran bien con el teclado
- [ ] "Descartar entreno" con series escritas pide confirmación
- [ ] Dejar la app en segundo plano de un día para otro: Sesión y Hábitos muestran el día nuevo
- [ ] En Historial, cambiar una serie a PC pone tu peso corporal
- [ ] Dejar series sin guardar, cerrar la app y abrirla al día siguiente: pregunta y guarda con la fecha de ayer

## Super-series a mitad de entreno (2026-12-29, sin publicar)
- [ ] "Añadir ejercicio" > "Super-serie": elegir dos, poner su objetivo y ver las rondas
- [ ] Tres puntos > "Hacer super-serie" con un ejercicio ya empezado: no se pierde nada y la hoja se cierra sin bloquear la pantalla
- [ ] "Separar la super-serie" deja cada ejercicio con sus series
- [ ] Historial > Editar: agrupar dos ejercicios y guardar
- [ ] Un entreno con objetivo se guarda bien (el CSV lleva `target_reps` y `suggested_weight`)

## Barra de Sesión en dos franjas (2026-12-29, publicada)
- [ ] Con más de una hora de entreno, pausa, rojo y "Guardar" siguen en su fila
- [ ] Un ejercicio de nombre largo ocupa dos líneas y "Serie 3 de 5" no se mueve
- [ ] Con el teclado abierto queda sitio para la serie que se apunta
- [ ] Pausar cambia el color de las dos franjas a la vez

## Actualizaciones (Perfil > Versión)
- [ ] "Buscar actualizaciones" dice "Al día" cuando no hay nada
- [ ] Con código nuevo ofrece reiniciar, y al reiniciar cambia la fecha de la versión
- [ ] Con un build nuevo, iOS pregunta si instalarlo sin abrir la web

## Home (2026-12-23)
- [ ] Tocar hoy o un día futuro abre su hoja; elegir rutina cambia la semana (y el título si es hoy)
- [ ] El friso se ve entero y cada cuadro abre su sección
- [ ] Las piezas se hunden al pulsarlas, sin tirones
- [ ] La pieza del día abre Hoy; el lápiz y el marco de la semana abren Semana
- [ ] Desactivar agua o pasos en Hábitos los quita de Home
- [ ] Pasos y un evento con fecha se leen bien en su pieza

## Icono del casco (build 1.3.0)
- [ ] Se ve bien en la pantalla de inicio, en claro, oscuro y tintado

## Sesión y cierre
- [ ] Quitar un ejercicio con reps desde los tres puntos: el aviso sale sobre la hoja; cancelar vuelve a ella
- [ ] "Guardar" con un peso sin poner enseña el error bajo la barra
- [ ] "Guardar y hacer otro" guarda y abre el selector; al completar después sale el cierre
- [ ] Mientras guarda no se puede volver atrás (ni gesto ni flecha)
- [ ] Guardar una rutina con Aquiles, Áyax, Hermes o Nike (el backend va antes que la app)

## Arranque (no se ve en Expo Go)
- [ ] Al abrir se ve la letra dorada sobre negro y pasa a Home sin destello blanco

## Descanso (2026-12-22, versión 1.1.0)
- [x] La cuenta atrás sale en la pantalla bloqueada
- [x] El diseño nuevo llega por actualización, sin build
- [ ] Los botones 1:00–3:00 cuentan desde la última serie, también con el descanso terminado
- [ ] Al apuntar una serie sale "Descanso m:ss" encima y se puede corregir
- [ ] El descanso anotado sigue en Historial al editar y guardar

## Hábitos, eventos y pasos
- [ ] Un hábito sin marcar recuerda a su hora; marcado antes, no
- [ ] Los pasos de hoy salen en Home y no se duplican al reabrir
- [ ] Un evento con fecha (calendario) muestra "faltan N días" y sale de Home al completarlo

## Perfil
- [ ] Retrato (2026-12-29, publicado): tocar la foto la cambia, "Quitar foto" funciona y el nombre se escribe y se guarda sin cortarse
- [ ] La foto sigue tras cerrar y reabrir
- [ ] Una lesión en rodilla avisa al añadir sentadilla; al desactivarla, no

## Descanso
- [ ] Los días sin entreno llevan a Heracles recostado en Home y Semana, y se distinguen de los entrenados de un vistazo

## Agua
- [ ] Al añadir agua, el ánfora sube con suavidad en Agua; Home, Hoy y Hábitos enseñan el mismo nivel
- [ ] La bota de los pasos se llena en Home y en Hábitos según lo andado, y entera al cumplir la meta

## Historial
- [ ] El calendario enseña los días entrenados; tocar uno abre su entreno y las flechas cambian de mes
- [ ] Editar y borrar un entreno desde el calendario; mientras se edita, no se puede cambiar de día
- [ ] Al abrir un entreno se ven su escena, las grecas sin cortes y los escudos entrando en fila; un día de récord los lleva en marfil

## Rutinas
- [ ] Friso (2026-12-29, publicado): abrir y cerrar una rutina va fluido, "Editar" abre el formulario desde arriba y con el teclado se llega a "Guardar"

## Eventos
- [ ] Marcar un evento como cumplido lo baja al panel de Nike, y tocar su casilla lo devuelve (2026-12-29, publicado)

## Progreso
- [ ] Buscador (2026-12-29, publicado): al tocar el campo sube arriba, los resultados se ven con el teclado abierto y se abren al primer toque
- [ ] Tocar un músculo filtra sin que la pantalla salte; tocarlo otra vez lo quita
- [ ] Lista por músculos (2026-12-29, publicado): baja fluida, las ramas se ven bien teñidas y tocar un ejercicio lo abre desde arriba
- [ ] La escena del jabalí sale entera; al abrir un ejercicio se ve desde arriba, y "Todos" vuelve a la lista
- [ ] La rama se abre por la punta, brotan las últimas hojas, se desliza con suavidad y tocar una hoja dice su día y sus reps

## Análisis
- [ ] Se ven la comparación con los 7 días anteriores, la carrera de 8 semanas y los récords
- [ ] El atleta sale entero y bien teñido; al tocar un músculo se enciende en marfil y al repetir se apaga

## Dropsets y entreno libre (2026-12-29)
- [ ] Añadir dos bajadas con el teclado abierto: el botón responde al primer toque
- [ ] "Añadir serie" copia las bajadas con su peso; el descanso cuenta desde la última
- [ ] Cerrar la app a mitad y reabrir: siguen las bajadas
- [ ] Al completar un entreno libre, el cierre dice "Empuje" (o lo que toque) y "Libre: …"

## Esfuerzo (2026-12-29)
- [ ] Tras las reps, elegir el esfuerzo con el teclado abierto responde al primer toque
- [ ] Se guarda y se puede cambiar en Historial

## Sugerencias (2026-12-29)
- [ ] Al repetir un ejercicio salen peso y reps en gris, con el porqué; escribir solo las reps pone el peso
- [ ] Con otro peso escrito, tocar la sugerencia con el teclado abierto lo cambia al primer toque
- [ ] El objetivo de Perfil sigue puesto al cerrar y abrir la app
- [ ] Escribir reps va fluido, sin retrasos

## Objetivo de un ejercicio (2026-12-29)
- [ ] Al añadir uno o varios ejercicios, la hoja pregunta por cada uno y el teclado no tapa "Listo"
- [ ] Al crear un ejercicio nuevo mientras se añade, la hoja pasa a preguntar sin quedarse en blanco
- [ ] Desde los tres puntos se cambia a mitad y las series hechas siguen
- [ ] Cerrar la app a mitad y reabrir: sigue el objetivo

## Tacto (arrastrado del 2026-11-02)
- [ ] Hápticos, pulsación de botones y modo oscuro se sienten bien
