from __future__ import annotations

import base64
import hashlib
import hmac
import json
from dataclasses import dataclass
from typing import Dict, Optional

from fastapi import Depends, HTTPException, Request, Response, status

from .config import Settings


SESSION_COOKIE_NAME = "kanban_session"


@dataclass(frozen=True)
class SessionUser:
    user_id: str
    username: str


def get_settings_from_request(request: Request) -> Settings:
    return request.app.state.settings


def _encode_payload(payload: dict[str, str]) -> str:
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("utf-8")


def _decode_payload(payload: str) -> Optional[Dict[str, str]]:
    try:
        decoded = base64.urlsafe_b64decode(payload.encode("utf-8"))
        value = json.loads(decoded.decode("utf-8"))
    except (ValueError, json.JSONDecodeError):
        return None

    if not isinstance(value, dict):
        return None

    user_id = value.get("user_id")
    username = value.get("username")

    if not isinstance(user_id, str) or not isinstance(username, str):
        return None

    return {
        "user_id": user_id,
        "username": username,
    }


def _create_signature(payload: str, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256)
    return digest.hexdigest()


def create_session_token(user: SessionUser, secret: str) -> str:
    payload = _encode_payload(
        {
            "user_id": user.user_id,
            "username": user.username,
        }
    )
    signature = _create_signature(payload, secret)
    return f"{payload}.{signature}"


def read_session_token(token: str, secret: str) -> Optional[SessionUser]:
    if "." not in token:
        return None

    payload, signature = token.split(".", 1)
    expected_signature = _create_signature(payload, secret)

    if not hmac.compare_digest(signature, expected_signature):
        return None

    decoded = _decode_payload(payload)

    if decoded is None:
        return None

    return SessionUser(
        user_id=decoded["user_id"],
        username=decoded["username"],
    )


def set_session_cookie(response: Response, settings: Settings, user: SessionUser) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=create_session_token(user, settings.session_secret),
        httponly=True,
        samesite="lax",
        secure=False,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=False,
        path="/",
    )


def get_optional_session_user(
    request: Request,
    settings: Settings = Depends(get_settings_from_request),
) -> Optional[SessionUser]:
    token = request.cookies.get(SESSION_COOKIE_NAME)

    if not token:
        return None

    return read_session_token(token, settings.session_secret)


def get_session_user(
    session_user: Optional[SessionUser] = Depends(get_optional_session_user),
) -> SessionUser:
    if session_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    return session_user
