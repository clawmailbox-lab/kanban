# CLAUDE.md

## Project Overview

Single-board Kanban MVP with a Next.js frontend and FastAPI backend. SQLite for persistence. Hardcoded local auth. One user, one board, five fixed columns. AI sidebar (Gemini) planned but not yet implemented.

Canonical requirements live in `AGENTS.md`. The development roadmap lives in `docs/PLAN.md`.

## Repository Structure

```
kanban/
  backend/
    app/
      main.py          # FastAPI app factory, all route handlers
      db.py            # SQLite database layer (raw SQL, no ORM)
      auth.py          # Session handling (signed HTTP-only cookies)
      config.py        # Settings with env var / .env support
      schemas.py       # Pydantic request/response models
    tests/
      conftest.py      # pytest fixtures (temp DB, test client)
      test_app.py      # Backend integration tests
  frontend/
    src/
      app/             # Next.js App Router pages
        page.tsx        # Home route (renders BoardApp)
        layout.tsx      # Root layout
        login/page.tsx  # Login page
      components/
        board-app.tsx   # Board container, API integration
        kanban-board.tsx # Core board with drag-drop (dnd-kit)
        login-screen.tsx # Login form
        *.module.css    # Component-scoped styles
      lib/
        api.ts          # Fetch-based API client
        board.ts        # Pure board state helpers
        board-data.ts   # Initial demo board data
      types/            # TypeScript type definitions
      test/setup.ts     # vitest setup (mocks)
    e2e/
      kanban.spec.ts    # Playwright end-to-end tests
    package.json
    tsconfig.json
    next.config.ts
    vitest.config.ts
    playwright.config.ts
  docs/
    PLAN.md            # Development roadmap with task checklist
  community_contributions/
  pyproject.toml       # Python project config (uv)
  uv.lock
```

## Tech Stack

- **Backend**: Python 3.9+, FastAPI, uvicorn, SQLite
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript
- **Drag-and-drop**: @dnd-kit
- **Python deps**: managed with `uv`
- **Frontend deps**: managed with `npm`
- **Testing**: pytest (backend), vitest (frontend unit), Playwright (e2e)

## Development Commands

### Backend

```bash
uv sync                                          # Install Python dependencies
uv run uvicorn backend.app.main:app --reload     # Start backend on :8000
uv run pytest                                    # Run backend tests
```

### Frontend

```bash
cd frontend
npm install                          # Install JS dependencies
npm run dev                          # Start dev server on :3000
npm run lint                         # ESLint
npm run test:unit                    # vitest unit tests
npm run test:e2e                     # Playwright e2e tests (starts both servers)
npm run build                        # Production build
```

### Full test suite

```bash
uv run pytest                        # Backend tests
cd frontend && npm run lint          # Lint
cd frontend && npm run test:unit     # Frontend unit tests
cd frontend && npm run test:e2e      # E2E tests
```

## API Endpoints

All board/card endpoints require authentication (session cookie).

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| POST | `/api/auth/login` | Login (username + password) |
| GET | `/api/auth/session` | Check current session |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/board` | Fetch board with columns and cards |
| PATCH | `/api/columns/{column_id}` | Rename a column |
| POST | `/api/cards` | Create a card |
| PATCH | `/api/cards/{card_id}` | Edit card title/details |
| DELETE | `/api/cards/{card_id}` | Delete a card |
| POST | `/api/cards/{card_id}/move` | Move card to column/position |
| GET | `/` and `/{path}` | Serve built frontend (SPA fallback) |

## Authentication

Hardcoded credentials: `user` / `password`. Session is a signed token stored in an HTTP-only cookie. The backend validates the signature on every protected request.

## Database

SQLite at `data/kanban.sqlite3` (configurable via `DATABASE_PATH`). Auto-created and seeded on startup. Schema: `users`, `boards`, `columns`, `cards`. Seeding is idempotent.

Five fixed columns per board: Backlog, Planning, Design, Build, Launch. Columns cannot be created or deleted.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SESSION_SECRET` | `local-dev-session-secret` | Cookie signing secret |
| `DATABASE_PATH` | `data/kanban.sqlite3` | SQLite file path |
| `FRONTEND_DIST_DIR` | `frontend/dist` | Built frontend directory |
| `APP_USERNAME` | `user` | Login username |
| `APP_PASSWORD` | `password` | Login password |
| `CORS_ALLOWED_ORIGINS` | `localhost:3000,127.0.0.1:3000` | CORS origins |
| `GEMINI_API_KEY` | (none) | Required for AI (not yet implemented) |
| `NEXT_PUBLIC_API_BASE_URL` | (none) | Frontend API base URL override |

## Architecture Patterns

- **Backend**: Factory pattern (`create_app(settings)`) for testability. FastAPI `Depends()` for dependency injection. Raw SQL queries (no ORM). Custom `NotFoundError` / `ValidationError` exceptions mapped to HTTP status codes.
- **Frontend**: React hooks for state. Controlled components. CSS Modules for styling. Pure functions in `lib/board.ts` for state transformations. Fetch-based API client with `credentials: "include"`.
- **Testing**: Backend tests use httpx `TestClient` with temp DB. Frontend unit tests use vitest + testing-library. E2E uses Playwright with auto-started servers.

## Key Conventions

1. No emojis anywhere in the project
2. Keep everything simple; never over-engineer
3. No unnecessary abstractions
4. Focus only on MVP scope (see `AGENTS.md` for boundaries)
5. Find root cause before fixing issues; do not guess
6. Keep README minimal
7. Planning/docs go in `docs/`
8. All board mutations return the full updated board state
9. Card position management uses integer ordering with gap rebalancing

## Design System

| Token | Value | Usage |
|-------|-------|-------|
| Accent Yellow | `#ecad0a` | Accents and highlights |
| Blue Primary | `#209dd7` | Links and key UI elements |
| Purple Secondary | `#753991` | Primary actions |
| Dark Navy | `#032147` | Headings |
| Grey Text | `#888888` | Secondary text |

## Important Notes for Next.js

The frontend uses **Next.js 16** which has breaking changes from earlier versions. Before writing frontend code, read the relevant guide in `node_modules/next/dist/docs/` and heed deprecation notices. See `frontend/CLAUDE.md` for details.

## Not Yet Implemented

Per `docs/PLAN.md`, the following are planned but not built:

- AI chat sidebar (Gemini integration)
- Docker containerization (single container)
- Start/stop scripts for Mac/Windows/Linux
- Frontend integration test coverage for login/board flows
