# The Project Management MVP Web App

## Overview

This project is an MVP for a local, Docker-based project management web app built around a Kanban board.

The goal is to keep the implementation simple, clear, and functional. The app allows a signed-in user to manage cards on a single Kanban board and use an AI assistant to create, edit, and move cards.

## Core Requirements

- A user can sign in
- After signing in, the user sees their Kanban board
- Each user has exactly one board in the MVP
- The board has exactly 5 fixed columns
- Column titles can be renamed
- Columns cannot be created or deleted in the MVP
- Cards can be created, edited, moved, and deleted manually
- Cards can be reordered via drag and drop
- An AI chat sidebar is available
- The AI can create, edit, and move one or more cards
- AI-proposed changes must be shown as a preview before the user applies them

## MVP Constraints

- Authentication is hardcoded:
  - username: `user`
  - password: `password`
- Session handling uses a simple signed HTTP-only cookie
- The data model should support future multi-user expansion
- The app runs locally only
- The app runs inside a Docker container
- Only one board per user
- The existing `frontend/` MVP is the visual baseline and should be preserved where practical

## Out of Scope

- Real authentication
- Multiple boards per user
- Board sharing or collaboration
- Roles and permissions
- Comments
- Notifications
- File uploads
- Activity logs
- Cloud deployment
- Creating or deleting columns

## Technical Stack

- Frontend: Next.js
- Backend: FastAPI
- FastAPI serves the built frontend at `/`
- Everything is packaged into a single Docker container
- Use a single container only for the MVP; no docker-compose unless it becomes strictly necessary
- Python dependency management inside Docker must use `uv`
- SQLite is used as the local database
- The database must be created automatically if it does not exist
- Start/stop scripts for Mac, Windows, Linux in `scripts/`

## AI Integration

The application uses Gemini as the only AI provider.

### Configuration

Environment variables:

- `GEMINI_API_KEY` — required

### Model

- `gemini-1.5-pro`

### AI Capabilities

The AI must be able to:

- Create cards
- Edit cards
- Move cards between columns
- Update multiple cards in a single request
- Return a structured preview of proposed board operations before anything is applied

### Rules

- The AI operates only on the current user’s board
- The AI must not create hidden or undefined entities
- All AI actions must map to explicit card operations
- Responses should be structured and actionable (not just text)
- The backend is responsible for validating every proposed AI operation before apply
- The UI must present proposed AI operations in a preview list with an explicit `Apply` action

### Response Format

Use a single structured response shape for AI suggestions:

```json
{
  "message": "Short explanation for the user",
  "operations": [
    {
      "type": "create_card",
      "column_id": "backlog",
      "title": "Draft onboarding flow",
      "details": "Prepare the first-run card content."
    },
    {
      "type": "move_card",
      "card_id": "card_123",
      "to_column_id": "in_progress",
      "position": 0
    }
  ]
}
```

Supported operation types:

- `create_card`
- `edit_card`
- `move_card`

## Data Model (Minimal)

- User
- Board
- Column
- Card

Relationships:

- User → 1 Board
- Board → many Columns
- Column → many Cards

## Starting Point

A working frontend MVP already exists in the `frontend/` directory.

It is currently a frontend-only demo and is not yet integrated with the backend or Docker setup.

## Design System

### Colour Scheme

- Accent Yellow: `#ecad0a` — accents and highlights
- Blue Primary: `#209dd7` — links and key UI elements
- Purple Secondary: `#753991` — primary actions
- Dark Navy: `#032147` — headings
- Grey Text: `#888888` — secondary text

## Engineering Principles

1. Use modern, idiomatic approaches
2. Keep everything simple
3. Never over-engineer
4. Do not add unnecessary abstractions
5. Focus only on MVP scope
6. Keep README minimal
7. No emojis anywhere in the project
8. Always find root cause before fixing issues
9. Do not guess — validate with evidence

## Documentation

All planning and execution documents must be stored in:

- `docs/`

Before starting development, review:

- `docs/PLAN.md`
