"""Cada dato es de un usuario. Aquí se garantiza, no en cada endpoint.

`UserSession` filtra por dueño toda consulta sobre un modelo `Owned` y pone el dueño a
las filas nuevas. Falla cerrado: sin usuario no se lee nada y guardar lanza un error.

No cubre: SQL crudo ni los modelos hijos (WorkoutSet, RoutineExercise, HabitLog...), a
los que hay que llegar por su padre."""

from sqlalchemy import ForeignKey, event
from sqlalchemy.orm import Mapped, ORMExecuteState, Session, mapped_column, with_loader_criteria

_NOBODY = -1


class Owned:
    # En bases de datos anteriores a los usuarios la columna admite NULL (se añadió con
    # ALTER TABLE); quien impide las filas sin dueño es _set_owner.
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)


class UserSession(Session):
    pass


def act_as(db: Session, user_id: int) -> None:
    """A partir de aquí, `db` solo ve y crea datos de este usuario."""
    db.info["user_id"] = user_id


@event.listens_for(UserSession, "do_orm_execute")
def _only_own_rows(state: ORMExecuteState) -> None:
    if state.is_column_load or state.is_relationship_load:
        return
    user_id = state.session.info.get("user_id", _NOBODY)
    state.statement = state.statement.options(
        with_loader_criteria(Owned, lambda cls: cls.user_id == user_id, include_aliases=True)
    )


@event.listens_for(UserSession, "before_flush")
def _set_owner(session: Session, flush_context, instances) -> None:
    user_id = session.info.get("user_id")
    for row in [*session.new, *session.dirty]:
        if not isinstance(row, Owned):
            continue
        if user_id is None:
            raise RuntimeError(f"{type(row).__name__} without a user: call act_as() first")
        if row.user_id is None:
            row.user_id = user_id
        elif row.user_id != user_id:
            raise RuntimeError(f"{type(row).__name__} belongs to another user")
