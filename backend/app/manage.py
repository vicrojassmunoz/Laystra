"""Usuarios desde la terminal. En producción, desde backend/:

docker compose exec backend /app/.venv/bin/python -m app.manage invite
"""

import argparse
import getpass

from app import auth, models
from app.db import SessionLocal, init_db
from app.services import catalog


def main() -> None:
    parser = argparse.ArgumentParser(prog="app.manage")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("users", help="lista los usuarios")
    commands.add_parser("invite", help="crea un código de registro de un solo uso")
    password = commands.add_parser("password", help="cambia la contraseña y cierra sus sesiones")
    password.add_argument("username")
    commands.add_parser("exercises", help="lista los que solo tiene quien los creó")
    promote = commands.add_parser("promote", help="hace generales esos ejercicios")
    promote.add_argument("ids", type=int, nargs="+")
    copy = commands.add_parser("copy-routines", help="copia las rutinas de un usuario a otro")
    copy.add_argument("source")
    copy.add_argument("target")
    args = parser.parse_args()

    def find(username: str) -> models.User:
        user = db.query(models.User).filter_by(username=username.lower()).one_or_none()
        if user is None:
            parser.error(f"no existe el usuario {username}")
        return user

    init_db()
    with SessionLocal() as db:
        if args.command == "users":
            for user in db.query(models.User).order_by(models.User.id):
                print(user.id, user.username, "" if user.password_hash else "(sin contraseña)")
        elif args.command == "invite":
            print(f"{auth.create_invite(db)}  (vale {auth.INVITE_DAYS} días y para un registro)")
        elif args.command == "exercises":
            for id_, name, username in catalog.own_exercises(db):
                print(id_, name, f"({username})")
        elif args.command == "promote":
            for id_ in args.ids:
                try:
                    print(f"General: {catalog.promote(db, id_)}")
                except ValueError as error:
                    print(f"No: {error}")
        elif args.command == "copy-routines":
            try:
                names = catalog.copy_routines(db, find(args.source), find(args.target))
                print("Copiadas:", ", ".join(names) or "ninguna, ya las tenía")
            except ValueError as error:
                parser.error(str(error))
        else:
            user = find(args.username)
            new = getpass.getpass("Contraseña nueva (8 caracteres o más): ")
            if len(new) < 8:
                parser.error("demasiado corta")
            if new != getpass.getpass("Otra vez: "):
                parser.error("no coinciden")
            user.password_hash = auth.hash_password(new)
            db.query(models.AuthToken).filter_by(user_id=user.id).delete()
            db.commit()
            print("Hecho.")


if __name__ == "__main__":
    main()
