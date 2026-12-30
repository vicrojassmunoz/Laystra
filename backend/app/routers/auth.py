from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import auth, models
from app.db import get_db
from app.schemas.auth import Credentials, Registration, SignedIn, User
from app.seed import seed_catalog
from app.tenancy import act_as

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=SignedIn, status_code=201)
def register(payload: Registration, db: Session = Depends(get_db)) -> SignedIn:
    if not auth.use_invite(db, payload.invite_code):
        raise HTTPException(status_code=403, detail="Invalid or used invite code")
    user = models.User(
        username=payload.username,
        password_hash=auth.hash_password(payload.password),
        is_admin=db.query(models.User).first() is None,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()  # la invitación queda sin gastar
        raise HTTPException(status_code=409, detail="Username already taken") from None
    act_as(db, user.id)
    # Solo en una base nueva: los ejercicios generales los comparten todos.
    if db.query(models.Exercise).first() is None:
        seed_catalog(db)
    token = auth.open_session(db, user)
    db.commit()
    return SignedIn(token=token, user=User.model_validate(user))


@router.post("/login", response_model=SignedIn)
def login(payload: Credentials, db: Session = Depends(get_db)) -> SignedIn:
    user = db.query(models.User).filter_by(username=payload.username).one_or_none()
    if not auth.verify_password(payload.password, user.password_hash if user else None):
        # 403 y no 401: para la app, un 401 es una sesión caducada.
        raise HTTPException(status_code=403, detail="Wrong username or password")
    token = auth.open_session(db, user)
    db.commit()
    return SignedIn(token=token, user=User.model_validate(user))


@router.get("/me", response_model=User)
def me(user: models.User = Depends(auth.current_user)) -> models.User:
    return user


@router.post("/logout", status_code=204)
def logout(
    request: Request,
    user: models.User = Depends(auth.current_user),
    db: Session = Depends(get_db),
) -> None:
    """Cierra solo la sesión de este dispositivo."""
    token = auth.bearer_token(request)
    if token is not None:
        db.query(models.AuthToken).filter_by(token_hash=auth.token_hash(token)).delete()
        db.commit()
