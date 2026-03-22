from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CardResponse(StrictModel):
    id: str
    title: str
    details: str
    position: int


class ColumnResponse(StrictModel):
    id: str
    name: str
    position: int
    cards: list[CardResponse]


class BoardResponse(StrictModel):
    id: str
    columns: list[ColumnResponse]


class LoginRequest(StrictModel):
    username: str
    password: str


class SessionResponse(StrictModel):
  authenticated: bool
  username: Optional[str] = None


class MessageResponse(StrictModel):
    message: str


class RenameColumnRequest(StrictModel):
    name: str


class CreateCardRequest(StrictModel):
    column_id: str
    title: str
    details: str = ""


class EditCardRequest(StrictModel):
  title: Optional[str] = None
  details: Optional[str] = None


class MoveCardRequest(StrictModel):
    to_column_id: str
    position: int
