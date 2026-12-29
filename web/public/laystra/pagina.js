const raiz = document.documentElement;

// Claro u oscuro: cambia la página y todas las capturas.
const temas = document.querySelectorAll(".tema button");
function ponerTema(tema) {
  raiz.dataset.tema = tema;
  temas.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tema === tema)));
}
temas.forEach((b) => b.addEventListener("click", () => ponerTema(b.dataset.tema)));
ponerTema(raiz.dataset.tema);

// Como en Análisis: tocar un músculo lo enciende en el cuerpo; tocarlo otra vez lo apaga.
const musculos = document.querySelectorAll(".musculos button");
const piezas = document.querySelectorAll(".pieza");
musculos.forEach((b) =>
  b.addEventListener("click", () => {
    const elegido = b.getAttribute("aria-pressed") === "true" ? null : b.dataset.musculo;
    musculos.forEach((m) => m.setAttribute("aria-pressed", String(m.dataset.musculo === elegido)));
    piezas.forEach((p) => p.classList.toggle("elegido", p.dataset.musculo === elegido));
  })
);
