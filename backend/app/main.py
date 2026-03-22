from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
import sqlite3
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .auth import (
    SessionUser,
    clear_session_cookie,
    get_optional_session_user,
    get_session_user,
    set_session_cookie,
)
from .config import Settings, get_settings
from .db import (
    NotFoundError,
    ValidationError,
    create_card,
    delete_card,
    edit_card,
    get_board,
    get_user_by_id,
    get_user_by_username,
    init_database,
    move_card,
    open_connection,
    rename_column,
)
from .schemas import (
    BoardResponse,
    CreateCardRequest,
    EditCardRequest,
    LoginRequest,
    MessageResponse,
    MoveCardRequest,
    RenameColumnRequest,
    SessionResponse,
)


def get_runtime_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_db(
    settings: Settings = Depends(get_runtime_settings),
):
    connection = open_connection(settings.database_path)

    try:
        yield connection
    finally:
        connection.close()


def _resolve_frontend_file(base_dir: Path, requested_path: str) -> Optional[Path]:
    if not base_dir.exists():
        return None

    candidate = (base_dir / requested_path.lstrip("/")).resolve()

    try:
        candidate.relative_to(base_dir.resolve())
    except ValueError:
        return None

    if candidate.is_file():
        return candidate

    return None


def _board_or_http_error(callback):
    try:
        return callback()
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


def create_app(settings: Optional[Settings] = None) -> FastAPI:
    runtime_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        init_database(runtime_settings)
        yield

    app = FastAPI(title=runtime_settings.app_name, lifespan=lifespan)
    app.state.settings = runtime_settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(runtime_settings.cors_allowed_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/api/auth/login", response_model=SessionResponse)
    def login(
        payload: LoginRequest,
        response: Response,
        connection: sqlite3.Connection = Depends(get_db),
        settings: Settings = Depends(get_runtime_settings),
    ) -> SessionResponse:
        if (
            payload.username != settings.hardcoded_username
            or payload.password != settings.hardcoded_password
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials",
            )

        user_row = get_user_by_username(connection, payload.username)

        if user_row is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Seed user not available",
            )

        session_user = SessionUser(
            user_id=user_row["id"],
            username=user_row["username"],
        )
        set_session_cookie(response, settings, session_user)
        return SessionResponse(authenticated=True, username=session_user.username)

    @app.get("/api/auth/session", response_model=SessionResponse)
    def read_session(
        session_user: Optional[SessionUser] = Depends(get_optional_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> SessionResponse:
        if session_user is None:
            return SessionResponse(authenticated=False)

        user_row = get_user_by_id(connection, session_user.user_id)

        if user_row is None:
            return SessionResponse(authenticated=False)

        return SessionResponse(authenticated=True, username=user_row["username"])

    @app.post("/api/auth/logout", response_model=MessageResponse)
    def logout(response: Response) -> MessageResponse:
        clear_session_cookie(response)
        return MessageResponse(message="Logged out")

    @app.get("/api/board", response_model=BoardResponse)
    def read_board(
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        return BoardResponse.model_validate(
            _board_or_http_error(lambda: get_board(connection, session_user.user_id))
        )

    @app.patch("/api/columns/{column_id}", response_model=BoardResponse)
    def update_column_name(
        column_id: str,
        payload: RenameColumnRequest,
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        def action() -> dict[str, object]:
            with connection:
                rename_column(connection, session_user.user_id, column_id, payload.name)
                return get_board(connection, session_user.user_id)

        return BoardResponse.model_validate(_board_or_http_error(action))

    @app.post("/api/cards", response_model=BoardResponse, status_code=status.HTTP_201_CREATED)
    def add_board_card(
        payload: CreateCardRequest,
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        def action() -> dict[str, object]:
            with connection:
                create_card(
                    connection,
                    session_user.user_id,
                    payload.column_id,
                    payload.title,
                    payload.details,
                )
                return get_board(connection, session_user.user_id)

        return BoardResponse.model_validate(_board_or_http_error(action))

    @app.patch("/api/cards/{card_id}", response_model=BoardResponse)
    def update_board_card(
        card_id: str,
        payload: EditCardRequest,
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        def action() -> dict[str, object]:
            with connection:
                edit_card(
                    connection,
                    session_user.user_id,
                    card_id,
                    payload.title,
                    payload.details,
                )
                return get_board(connection, session_user.user_id)

        return BoardResponse.model_validate(_board_or_http_error(action))

    @app.delete("/api/cards/{card_id}", response_model=BoardResponse)
    def remove_board_card(
        card_id: str,
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        def action() -> dict[str, object]:
            with connection:
                delete_card(connection, session_user.user_id, card_id)
                return get_board(connection, session_user.user_id)

        return BoardResponse.model_validate(_board_or_http_error(action))

    @app.post("/api/cards/{card_id}/move", response_model=BoardResponse)
    def move_board_card(
        card_id: str,
        payload: MoveCardRequest,
        session_user: SessionUser = Depends(get_session_user),
        connection: sqlite3.Connection = Depends(get_db),
    ) -> BoardResponse:
        def action() -> dict[str, object]:
            with connection:
                move_card(
                    connection,
                    session_user.user_id,
                    card_id,
                    payload.to_column_id,
                    payload.position,
                )
                return get_board(connection, session_user.user_id)

        return BoardResponse.model_validate(_board_or_http_error(action))

    @app.get("/", include_in_schema=False)
    def serve_frontend_index(request: Request):
        settings = get_runtime_settings(request)
        index_file = _resolve_frontend_file(settings.frontend_dist_dir, "index.html")

        if index_file is None:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={"message": "Frontend build not available yet"},
            )

        return FileResponse(index_file)

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend_path(full_path: str, request: Request):
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

        settings = get_runtime_settings(request)
        asset_file = _resolve_frontend_file(settings.frontend_dist_dir, full_path)

        if asset_file is not None:
            return FileResponse(asset_file)

        index_file = _resolve_frontend_file(settings.frontend_dist_dir, "index.html")

        if index_file is not None:
            return FileResponse(index_file)

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Frontend build not available",
        )

    return app


app = create_app()
