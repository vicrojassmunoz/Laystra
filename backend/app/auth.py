import hashlib
import os
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import Depends, HTTPException, Request
from sqlalchemy import update
from sqlalchemy.orm import Session

from app import models
from app.db import get_db
from app.tenancy import act_as

INVITE_DAYS = 7
SCRYPT_N = 2**14
# Sin O/0 ni I/1: se dicta o se copia a mano.
_INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _scrypt(password: str, salt: bytes) -> str:
    return hashlib.scrypt(password.encode(), salt=salt, n=SCRYPT_N, r=8, p=5).hex()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt)}"


def verify_password(password: str, stored: str | None) -> bool:
    if stored is None:
        # Usuario inexistente o sin contraseña: se tarda lo mismo en decir que no.
        _scrypt(password, b"x" * 16)
        return False
    salt, digest = stored.split("$")
    return secrets.compare_digest(_scrypt(password, bytes.fromhex(salt)), digest)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def open_session(db: Session, user: models.User) -> str:
    """Devuelve el token; en la base de datos solo queda su hash."""
    token = secrets.token_urlsafe(32)
    db.add(models.AuthToken(user_id=user.id, token_hash=token_hash(token), created_at=_now()))
    return token


def create_invite(db: Session) -> str:
    code = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(10))
    db.add(models.Invite(code=code, created_at=_now()))
    db.commit()
    return code


def use_invite(db: Session, code: str) -> bool:
    """Gasta la invitación sin confirmar la transacción: si el registro falla, sigue
    valiendo. En un solo UPDATE para que dos registros a la vez no usen la misma."""
    result = db.execute(
        update(models.Invite)
        .where(
            models.Invite.code == code.strip().upper(),
            models.Invite.used_at.is_(None),
            models.Invite.created_at > _now() - timedelta(days=INVITE_DAYS),
        )
        .values(used_at=_now())
    )
    return result.rowcount == 1


def bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization")
    if header is None:
        return None
    return header.removeprefix("Bearer ").strip()


def current_user(request: Request, db: Session = Depends(get_db)) -> models.User:
    """Quién llama. Deja `db` (la misma sesión que recibe el endpoint) limitada a sus datos."""
    token = bearer_token(request)
    user = None
    if token is not None:
        user = (
            db.query(models.User)
            .join(models.AuthToken, models.AuthToken.user_id == models.User.id)
            .filter(models.AuthToken.token_hash == token_hash(token))
            .one_or_none()
        )
    elif legacy := os.environ.get("LAYSTRA_LEGACY_USER"):
        # Transición: la app anterior a los usuarios no manda token y es la del dueño.
        # Un token malo nunca llega aquí. Quitar la variable cuando ya se haya actualizado.
        # Con más de un usuario ya no se sabe quién llama: deja de valer aunque siga puesta.
        users = db.query(models.User).limit(2).all()
        if len(users) == 1 and users[0].username == legacy.lower():
            user = users[0]
    if user is None:
        # La cabecera distingue "vuelve a entrar" de una X-API-Key mala, que también es 401.
        raise HTTPException(401, "Not signed in", headers={"WWW-Authenticate": "Bearer"})
    act_as(db, user.id, user.is_admin)
    return user
