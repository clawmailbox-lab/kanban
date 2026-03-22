# PLAN.md

## Goal

Build a local, Docker-based Kanban project management MVP with:

- Next.js frontend
- FastAPI backend
- SQLite database
- Gemini AI integration
- Hardcoded local auth
- One user, one board
- Exactly 5 fixed columns

## Locked Decisions

- The canonical plan lives in `docs/PLAN.md`
- The existing `frontend/` MVP is the UI baseline
- Authentication uses a signed HTTP-only cookie
- FastAPI is the single backend and also serves the built frontend
- Packaging is a single Docker container
- SQLite is created automatically on first run
- Seed data is idempotent
- AI suggestions return structured operations plus a preview before `Apply`

## Part 1: Planning

### Tasks

- [x] Review current frontend MVP and preserve its working interactions
- [x] Define the minimal backend data model
- [ ] Define API contracts for auth, board, and AI preview/apply flows
- [ ] Define the structured AI response format and validation rules
- [x] Confirm all scope boundaries match `AGENTS.md`

### Success Criteria

- Clear agreement on:
  - 5 fixed columns
  - login/session approach
  - API surface
  - AI operation schema
  - preview-before-apply workflow

## Part 2: Project Structure

### Tasks

- [x] Create and/or confirm:
  - `backend/`
  - `frontend/`
  - `docs/`
  - `scripts/`
- [x] Add minimal root documentation
- [ ] Keep the repo clean and MVP-focused

### Success Criteria

- Repo layout is obvious
- Planning docs live in `docs/`
- The project can be started locally with a small number of commands

## Part 3: Backend Scaffolding

### Tasks

- [x] Set up FastAPI app
- [x] Add `/health`
- [x] Add config loading for `GEMINI_API_KEY`
- [x] Add static serving for the built frontend
- [x] Add request/response models

### Success Criteria

- FastAPI starts locally
- `/health` returns OK
- The app has a clear place for auth, board, and AI routes

## Part 4: Authentication

### Tasks

- [x] Create a login page in the frontend
- [x] Hardcode credentials:
  - `user`
  - `password`
- [x] Implement a signed HTTP-only cookie session
- [x] Protect board routes
- [x] Add logout

### Success Criteria

- Unauthenticated users cannot access the board
- Login works with the hardcoded credentials
- Logout clears the session

## Part 5: Database

### Tasks

- [x] Define schema:
  - `users`
  - `boards`
  - `columns`
  - `cards`
- [x] Implement SQLite startup initialization
- [x] Auto-create the DB if it is missing
- [x] Seed one user, one board, 5 columns, and demo cards
- [x] Make seeding idempotent

### Success Criteria

- The database initializes automatically
- Restarting does not duplicate seeded data
- The signed-in user always has exactly one usable board

## Part 6: Board API

### Tasks

- [x] Add board fetch endpoint
- [x] Add column rename endpoint
- [x] Add card create endpoint
- [x] Add card edit endpoint
- [x] Add card delete endpoint
- [x] Add card move endpoint
- [x] Add card reorder support

### Success Criteria

- All board actions needed by the MVP are exposed by the backend
- API behavior is simple and predictable
- Validation errors are clear

## Part 7: Frontend Integration

### Tasks

- [x] Connect the existing frontend MVP to the backend board API
- [x] Preserve:
  - editable column names
  - card creation
  - card deletion
  - drag and drop
- [x] Add card editing UI
- [x] Add login and logout flow

### Success Criteria

- The frontend is no longer demo-only
- Board state persists through the backend and database
- Core board interactions still feel polished

## Part 8: AI Sidebar

### Tasks

- [ ] Add a chat sidebar UI
- [ ] Send the current board context to the backend AI endpoint
- [ ] Call Gemini with the structured response format
- [ ] Parse AI output into explicit operations
- [ ] Show a preview list of proposed changes
- [ ] Add an `Apply` button
- [ ] Apply validated operations to the current user board

### Success Criteria

- The AI can propose create, edit, and move actions
- The user sees a preview before changes are applied
- Multiple card operations can be applied from one AI response
- Invalid or unsafe operations are rejected

## Part 9: Docker and Scripts

### Tasks

- [ ] Create a single-container `Dockerfile`
- [ ] Use `uv` for Python dependency management in Docker
- [ ] Build the Next.js frontend for production
- [ ] Serve the built frontend from FastAPI
- [ ] Add start/stop scripts for:
  - macOS
  - Windows
  - Linux

### Success Criteria

- The whole app runs in one container
- One clear script starts the app on each platform
- The container launches the usable MVP locally

## Part 10: Testing

### Tasks

- [x] Add backend tests for auth, board operations, and AI operation validation
- [x] Keep unit tests for frontend board logic/components
- [ ] Add frontend integration coverage for login and board flows
- [x] Add Playwright coverage for:
  - login
  - board load
  - card create/edit/move/delete
  - AI preview/apply
- [ ] Test Docker startup and `/health`

### Success Criteria

- Core user flows are covered
- AI preview/apply is covered
- Container startup is verified
- The MVP can be changed with confidence

## Part 11: Final Verification

### Tasks

- [ ] Run linting
- [ ] Run backend tests
- [ ] Run frontend unit tests
- [ ] Run end-to-end tests
- [ ] Run Docker locally
- [ ] Verify login, board interactions, and AI preview/apply manually
- [ ] Keep README minimal and accurate

### Success Criteria

- The app works locally end-to-end
- Docker run is successful
- The board, auth, and AI flows all function as specified
- Documentation is minimal but sufficient
