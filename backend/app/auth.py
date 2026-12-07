"""Verifies Supabase-issued access tokens locally against the project's JWKS (ES256)."""
from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status
from jwt import PyJWKClient

from .config import get_settings

_settings = get_settings()
_jwks = PyJWKClient(f"{_settings.supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=3600)


@dataclass
class User:
    id: str
    email: str | None
    name: str | None = None
    role: str | None = None


def _decode(token: str) -> User:
    try:
        key = _jwks.get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token, key, algorithms=["ES256", "RS256"], audience="authenticated",
            issuer=f"{_settings.supabase_url}/auth/v1", options={"require": ["exp", "sub"]},
        )
    except Exception as exc:  # noqa: BLE001 - any failure means unauthenticated
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session", {"WWW-Authenticate": "Bearer"}) from exc
    meta = claims.get("user_metadata") or {}
    return User(id=claims["sub"], email=claims.get("email"), name=meta.get("full_name") or meta.get("name"),
                role=(claims.get("app_metadata") or {}).get("role"))


def optional_user(authorization: Annotated[str | None, Header()] = None) -> User | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    return _decode(authorization[7:].strip())


def current_user(user: Annotated[User | None, Depends(optional_user)]) -> User:
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue", {"WWW-Authenticate": "Bearer"})
    return user


CurrentUser = Annotated[User, Depends(current_user)]
OptionalUser = Annotated[User | None, Depends(optional_user)]


def admin_user(user: Annotated[User | None, Depends(optional_user)]) -> User:
    """app_metadata.role can only be set server-side (service key), never by the user themselves."""
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue", {"WWW-Authenticate": "Bearer"})
    if user.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin access required")
    return user


AdminUser = Annotated[User, Depends(admin_user)]
