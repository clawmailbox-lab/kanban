from __future__ import annotations

from fastapi.testclient import TestClient


def login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )

    assert response.status_code == 200
    assert response.json() == {"authenticated": True, "username": "user"}


def test_health_and_frontend_fallback(client: TestClient) -> None:
    health_response = client.get("/health")
    index_response = client.get("/")

    assert health_response.status_code == 200
    assert health_response.json() == {"status": "ok"}
    assert index_response.status_code == 200
    assert "frontend" in index_response.text


def test_auth_session_flow(client: TestClient) -> None:
    anonymous_session = client.get("/api/auth/session")
    denied_board = client.get("/api/board")

    assert anonymous_session.status_code == 200
    assert anonymous_session.json() == {"authenticated": False, "username": None}
    assert denied_board.status_code == 401

    login(client)

    authenticated_session = client.get("/api/auth/session")
    logout_response = client.post("/api/auth/logout")
    cleared_session = client.get("/api/auth/session")

    assert authenticated_session.status_code == 200
    assert authenticated_session.json() == {"authenticated": True, "username": "user"}
    assert logout_response.status_code == 200
    assert logout_response.json() == {"message": "Logged out"}
    assert cleared_session.status_code == 200
    assert cleared_session.json() == {"authenticated": False, "username": None}


def test_board_crud_flow(client: TestClient) -> None:
    login(client)

    initial_board = client.get("/api/board")
    assert initial_board.status_code == 200
    assert len(initial_board.json()["columns"]) == 5

    renamed_board = client.patch(
        "/api/columns/backlog",
        json={"name": "Ideas"},
    )
    assert renamed_board.status_code == 200
    assert renamed_board.json()["columns"][0]["name"] == "Ideas"

    created_board = client.post(
        "/api/cards",
        json={
            "column_id": "planning",
            "title": "API contract",
            "details": "Define board and auth responses.",
        },
    )
    assert created_board.status_code == 201

    planning_cards = next(
        column["cards"]
        for column in created_board.json()["columns"]
        if column["id"] == "planning"
    )
    created_card = next(card for card in planning_cards if card["title"] == "API contract")

    edited_board = client.patch(
        f"/api/cards/{created_card['id']}",
        json={
            "title": "API contracts",
            "details": "Define auth, board, and AI preview responses.",
        },
    )
    assert edited_board.status_code == 200

    moved_board = client.post(
        f"/api/cards/{created_card['id']}/move",
        json={"to_column_id": "build", "position": 0},
    )
    assert moved_board.status_code == 200
    build_cards = next(
        column["cards"] for column in moved_board.json()["columns"] if column["id"] == "build"
    )
    assert build_cards[0]["id"] == created_card["id"]

    deleted_board = client.delete(f"/api/cards/{created_card['id']}")
    assert deleted_board.status_code == 200
    build_cards_after_delete = next(
        column["cards"]
        for column in deleted_board.json()["columns"]
        if column["id"] == "build"
    )
    assert all(card["id"] != created_card["id"] for card in build_cards_after_delete)
