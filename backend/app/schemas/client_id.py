from typing import Annotated

from pydantic import Field

# Id que pone la app al crear (milisegundos x 1000 + azar): sirve sin conexión y repetir el
# guardado no duplica. El mínimo lo separa de los que pone SQLite en una base nueva; el
# máximo deja sitio a los siguientes dentro de lo que JavaScript representa sin perder.
ClientId = Annotated[int, Field(ge=10**15, le=2**52)]
