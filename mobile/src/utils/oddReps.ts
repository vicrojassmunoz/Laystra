// Reps que casi seguro son un dedo de más en el teclado (101 por 10, 88 por 8): muchas de
// por sí y muy por encima de las que se buscaban. Devuelve las que parecen querer decir;
// null = nada raro.
const ALWAYS_ODD = 50;
const ODD_WITH_TARGET = 30;

export function likelyReps(reps: number | null, target?: number): number | null {
  if (reps === null) return null;
  const odd = target ? reps >= Math.max(ODD_WITH_TARGET, target * 3) : reps >= ALWAYS_ODD;
  // Lo que se cuela es la última cifra.
  return odd ? Math.floor(reps / 10) : null;
}
