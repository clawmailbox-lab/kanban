# Kanban MVP

Single-board Kanban MVP with a Next.js frontend baseline and a FastAPI backend.

## Run

```bash
brew install uv
cd /Users/artemio/Test/kanban
uv sync
uv run uvicorn backend.app.main:app --reload
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000/login` and sign in with `user` / `password`.

## Tests

```bash
cd frontend
npm run lint
npm run test:unit
npm run test:e2e
```

```bash
uv run pytest
```
