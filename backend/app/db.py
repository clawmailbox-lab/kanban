from __future__ import annotations

from contextlib import closing
from pathlib import Path
import sqlite3
from typing import Any, Optional
from uuid import uuid4

from .config import Settings


DEFAULT_COLUMNS = [
    ("backlog", "Backlog", 0),
    ("planning", "Planning", 1),
    ("design", "Design", 2),
    ("build", "Build", 3),
    ("launch", "Launch", 4),
]

DEFAULT_CARDS = [
    (
        "stakeholder-interviews",
        "backlog",
        "Stakeholder interviews",
        "Collect product goals, constraints, and launch expectations from the core team.",
        0,
    ),
    (
        "experience-audit",
        "backlog",
        "Experience audit",
        "Review the current workflow and capture the friction points we want this board to calm down.",
        1,
    ),
    (
        "mvp-scope",
        "planning",
        "MVP scope pass",
        "Lock the five-column structure and strip away every non-essential workflow.",
        0,
    ),
    (
        "surface-system",
        "design",
        "Surface system",
        "Shape the premium board look with layered panels, warm highlights, and sharp typography.",
        0,
    ),
    (
        "drag-flow",
        "build",
        "Drag flow",
        "Wire card movement between columns and keep the interactions smooth on desktop and mobile.",
        0,
    ),
    (
        "qa-signoff",
        "launch",
        "QA signoff",
        "Run the smoke pass and make sure the handoff feels ready for a live demo.",
        0,
    ),
]


class BoardError(Exception):
    pass


class NotFoundError(BoardError):
    pass


class ValidationError(BoardError):
    pass


def open_connection(database_path: Path) -> sqlite3.Connection:
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_database(settings: Settings) -> None:
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)

    with closing(open_connection(settings.database_path)) as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS boards (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS columns (
                id TEXT PRIMARY KEY,
                board_id TEXT NOT NULL,
                name TEXT NOT NULL,
                position INTEGER NOT NULL,
                FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS cards (
                id TEXT PRIMARY KEY,
                column_id TEXT NOT NULL,
                title TEXT NOT NULL,
                details TEXT NOT NULL DEFAULT '',
                position INTEGER NOT NULL,
                FOREIGN KEY (column_id) REFERENCES columns(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_columns_board_position
            ON columns (board_id, position);

            CREATE INDEX IF NOT EXISTS idx_cards_column_position
            ON cards (column_id, position);
            """
        )

        seed_database(connection, settings)
        connection.commit()


def seed_database(connection: sqlite3.Connection, settings: Settings) -> None:
    user_id = "user-1"
    board_id = "board-user-1"

    connection.execute(
        """
        INSERT INTO users (id, username, password)
        VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            username = excluded.username,
            password = excluded.password
        """,
        (user_id, settings.hardcoded_username, settings.hardcoded_password),
    )

    connection.execute(
        """
        INSERT OR IGNORE INTO boards (id, user_id, name)
        VALUES (?, ?, ?)
        """,
        (board_id, user_id, "Momentum Board"),
    )

    for column_id, name, position in DEFAULT_COLUMNS:
        connection.execute(
            """
            INSERT OR IGNORE INTO columns (id, board_id, name, position)
            VALUES (?, ?, ?, ?)
            """,
            (column_id, board_id, name, position),
        )

    for card_id, column_id, title, details, position in DEFAULT_CARDS:
        connection.execute(
            """
            INSERT OR IGNORE INTO cards (id, column_id, title, details, position)
            VALUES (?, ?, ?, ?, ?)
            """,
            (card_id, column_id, title, details, position),
        )


def get_user_by_username(
    connection: sqlite3.Connection,
    username: str,
) -> Optional[sqlite3.Row]:
    return connection.execute(
        """
        SELECT id, username
        FROM users
        WHERE username = ?
        """,
        (username,),
    ).fetchone()


def get_user_by_id(connection: sqlite3.Connection, user_id: str) -> Optional[sqlite3.Row]:
    return connection.execute(
        """
        SELECT id, username
        FROM users
        WHERE id = ?
        """,
        (user_id,),
    ).fetchone()


def get_board(connection: sqlite3.Connection, user_id: str) -> dict[str, Any]:
    board_row = connection.execute(
        """
        SELECT id
        FROM boards
        WHERE user_id = ?
        """,
        (user_id,),
    ).fetchone()

    if board_row is None:
        raise NotFoundError("Board not found")

    rows = connection.execute(
        """
        SELECT
            columns.id AS column_id,
            columns.name AS column_name,
            columns.position AS column_position,
            cards.id AS card_id,
            cards.title AS card_title,
            cards.details AS card_details,
            cards.position AS card_position
        FROM columns
        LEFT JOIN cards ON cards.column_id = columns.id
        WHERE columns.board_id = ?
        ORDER BY columns.position ASC, cards.position ASC
        """,
        (board_row["id"],),
    ).fetchall()

    columns: list[dict[str, Any]] = []
    column_map: dict[str, dict[str, Any]] = {}

    for row in rows:
        column_id = row["column_id"]

        if column_id not in column_map:
            column = {
                "id": column_id,
                "name": row["column_name"],
                "position": row["column_position"],
                "cards": [],
            }
            column_map[column_id] = column
            columns.append(column)

        if row["card_id"] is not None:
            column_map[column_id]["cards"].append(
                {
                    "id": row["card_id"],
                    "title": row["card_title"],
                    "details": row["card_details"],
                    "position": row["card_position"],
                }
            )

    return {
        "id": board_row["id"],
        "columns": columns,
    }


def rename_column(
    connection: sqlite3.Connection,
    user_id: str,
    column_id: str,
    name: str,
) -> None:
    next_name = name.strip() or "Untitled"
    _require_owned_column(connection, user_id, column_id)

    connection.execute(
        """
        UPDATE columns
        SET name = ?
        WHERE id = ?
        """,
        (next_name, column_id),
    )


def create_card(
    connection: sqlite3.Connection,
    user_id: str,
    column_id: str,
    title: str,
    details: str,
) -> str:
    _require_owned_column(connection, user_id, column_id)

    next_title = title.strip()
    next_details = details.strip()

    if not next_title:
        raise ValidationError("Card title is required")

    position = connection.execute(
        """
        SELECT COALESCE(MAX(position) + 1, 0)
        FROM cards
        WHERE column_id = ?
        """,
        (column_id,),
    ).fetchone()[0]

    card_id = f"card-{uuid4().hex[:12]}"

    connection.execute(
        """
        INSERT INTO cards (id, column_id, title, details, position)
        VALUES (?, ?, ?, ?, ?)
        """,
        (card_id, column_id, next_title, next_details, position),
    )

    return card_id


def edit_card(
    connection: sqlite3.Connection,
    user_id: str,
    card_id: str,
    title: Optional[str],
    details: Optional[str],
) -> None:
    card_row = _require_owned_card(connection, user_id, card_id)

    if title is None and details is None:
        raise ValidationError("At least one field must be provided")

    next_title = card_row["title"] if title is None else title.strip()
    next_details = card_row["details"] if details is None else details.strip()

    if not next_title:
        raise ValidationError("Card title is required")

    connection.execute(
        """
        UPDATE cards
        SET title = ?, details = ?
        WHERE id = ?
        """,
        (next_title, next_details, card_id),
    )


def delete_card(connection: sqlite3.Connection, user_id: str, card_id: str) -> None:
    card_row = _require_owned_card(connection, user_id, card_id)

    connection.execute(
        """
        DELETE FROM cards
        WHERE id = ?
        """,
        (card_id,),
    )
    _reindex_column(connection, card_row["column_id"], _list_card_ids(connection, card_row["column_id"]))


def move_card(
    connection: sqlite3.Connection,
    user_id: str,
    card_id: str,
    to_column_id: str,
    position: int,
) -> None:
    if position < 0:
        raise ValidationError("Position must be zero or greater")

    source_card = _require_owned_card(connection, user_id, card_id)
    _require_owned_column(connection, user_id, to_column_id)

    source_column_id = source_card["column_id"]
    source_card_ids = _list_card_ids(connection, source_column_id)

    if card_id not in source_card_ids:
        raise NotFoundError("Card not found")

    source_card_ids.remove(card_id)

    if source_column_id == to_column_id:
        target_card_ids = source_card_ids
    else:
        target_card_ids = _list_card_ids(connection, to_column_id)

    bounded_position = max(0, min(position, len(target_card_ids)))
    target_card_ids.insert(bounded_position, card_id)

    if source_column_id == to_column_id:
        _reindex_column(connection, source_column_id, target_card_ids)
        return

    _reindex_column(connection, source_column_id, source_card_ids)
    _reindex_column(connection, to_column_id, target_card_ids)


def _require_owned_column(
    connection: sqlite3.Connection,
    user_id: str,
    column_id: str,
) -> sqlite3.Row:
    row = connection.execute(
        """
        SELECT columns.id, columns.name
        FROM columns
        JOIN boards ON boards.id = columns.board_id
        WHERE columns.id = ? AND boards.user_id = ?
        """,
        (column_id, user_id),
    ).fetchone()

    if row is None:
        raise NotFoundError("Column not found")

    return row


def _require_owned_card(
    connection: sqlite3.Connection,
    user_id: str,
    card_id: str,
) -> sqlite3.Row:
    row = connection.execute(
        """
        SELECT cards.id, cards.title, cards.details, cards.column_id
        FROM cards
        JOIN columns ON columns.id = cards.column_id
        JOIN boards ON boards.id = columns.board_id
        WHERE cards.id = ? AND boards.user_id = ?
        """,
        (card_id, user_id),
    ).fetchone()

    if row is None:
        raise NotFoundError("Card not found")

    return row


def _list_card_ids(connection: sqlite3.Connection, column_id: str) -> list[str]:
    rows = connection.execute(
        """
        SELECT id
        FROM cards
        WHERE column_id = ?
        ORDER BY position ASC
        """,
        (column_id,),
    ).fetchall()

    return [row["id"] for row in rows]


def _reindex_column(
    connection: sqlite3.Connection,
    column_id: str,
    card_ids: list[str],
) -> None:
    for position, current_card_id in enumerate(card_ids):
        connection.execute(
            """
            UPDATE cards
            SET column_id = ?, position = ?
            WHERE id = ?
            """,
            (column_id, position, current_card_id),
        )
