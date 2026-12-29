# tools/figuras — de dónde salen las figuras y el icono

Generan los PNG de `mobile/assets`. `siluetas/` guarda las figuras ya recortadas de las fotos de las vasijas (origen y licencias en `mobile/assets/figuras/CREDITOS.md`); el recorte se hizo a mano, foto a foto, y no está aquí.

Desde la raíz del repo, con `uv run --no-project --with pillow python tools/figuras/<guion> <salida>`:

| Guion | Salida | Genera |
|---|---|---|
| `medallones.py` | `mobile/assets/figuras` | Medallones y escenas de Aquiles, Áyax, Nike y Hermes |
| `friso.py` | `mobile/assets/figuras` | Los cuatro cuadros del friso |
| `atleta.py` | `mobile/assets/figuras` | El atleta de Análisis, cortado por músculos |
| `musculos.py` | `mobile/assets/figuras` | Los medallones de músculo de Progreso (después de `atleta.py` y `corredor.py`) |
| `anfora.py` | `mobile/assets/figuras` | El ánfora del agua: contorno e interior |
| `bota.py` | `mobile/assets/figuras` | La bota alada de los pasos: contorno e interior |
| `corredor.py` | `mobile/assets/figuras` | El corredor de las semanas de Análisis |
| `descanso.py` | `mobile/assets/figuras` | Heracles recostado, para los días sin entreno |
| `jabali.py` | `mobile/assets/figuras` | Heracles con el jabalí, para Progreso |
| `vasija.py` | `mobile/assets/figuras` | Laurel, escudo y cenefas de Historial y Progreso |
| `icono.py` | `mobile/assets` | El icono (trazado en `casco.py`) y `casco.svg` |
| `letra_salida.py` | `mobile/assets` | La letra (trazado en `letra.py`): arranque, avatar y `marca.svg` |

Atenea, Heracles, Teseo, los corredores y `octogono.png` no tienen guion aquí. El icono y el arranque son nativos: cambiarlos pide subir `version` y hacer build.
