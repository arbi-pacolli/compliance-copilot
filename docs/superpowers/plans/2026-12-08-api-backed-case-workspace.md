# API-Backed Case Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the frontend's fictional case state with persisted FastAPI/SQLite case operations and real derived dashboard metrics.

**Architecture:** Keep the existing React/Vite and FastAPI/SQLite stack. Add an isolated test database, focused API integration tests, a small frontend API client, and backend dashboard serialization. Preserve existing case fields and CRUD behavior while tightening status transitions and audit history.

**Tech Stack:** Python, FastAPI, SQLAlchemy, SQLite, Pydantic, pytest, React, Vite

**Spec:** The supplied Compliance Copilot requirements, especially Steps 1-2 and sections 10, 17, and 18.

## Global Constraints

- Do not rebuild the project, migrate SQLite, or replace FastAPI/React.
- Do not reset or delete the existing development database.
- Never use fictional or hardcoded compliance statistics or screening results.
- Store all monetary values as integer minor units when monetary entities are introduced.
- Add isolated tests and never run tests against the development database.
- Preserve existing working case endpoints and API behavior where compatible.
- Every status change and important case edit must be auditable.

## Review Focus

- Invalid status transitions must fail without changing the stored case or audit history.
- API and UI failures must show explicit error states rather than invented data.
- A missing backend or empty database must produce zero real metrics and an empty state.
- Case searches and filters must operate on backend records, not stale React fixtures.
- Deletion must preserve evidence and not silently destroy retained case records.

---

### Task 1: Establish an Isolated Backend Test Harness

**Files:**
- Create: `backend/tests/conftest.py`
- Create: `backend/tests/test_cases_api.py`
- Modify: `backend/app/database.py`
- Modify: `backend/requirements.txt`

**Interfaces:**
- Consumes: existing `app.main.app`, `app.database.Base`, `get_db`
- Produces: `client` fixture backed by an isolated SQLite database and `override_get_db` dependency

- [ ] **Step 1: Add tests for list, create, retrieve, update, and missing-case behavior.**

Create tests that assert:
- `GET /cases/` returns persisted cases.
- `POST /cases/` creates a case and returns `201`.
- `GET /cases/{id}` returns the created case.
- `PATCH /cases/{id}` persists field updates.
- `GET /cases/missing` returns `404`.

- [ ] **Step 2: Run the focused tests and confirm the new harness behavior fails before implementation.**

Run: `cd backend && pytest tests/test_cases_api.py -v`

Expected: collection/setup failure or behavior failure because the isolated database fixture is not complete.

- [ ] **Step 3: Implement an isolated SQLite test database fixture and dependency override.**

Create a temporary SQLite engine and session factory. Install it through `app.dependency_overrides[get_db]`, create all tables before tests, and drop all tables afterward.

- [ ] **Step 4: Add test dependencies without changing runtime dependencies unnecessarily.**

Add `pytest` and `httpx` to `backend/requirements.txt` only if absent.

- [ ] **Step 5: Run the focused tests and confirm they pass.**

Run: `cd backend && pytest tests/test_cases_api.py -v`

Expected: PASS.

### Task 2: Validate Case Statuses and Record Case Audit History

**Files:**
- Create: `backend/app/models/audit.py` only if package restructuring is required
- Modify: `backend/app/models.py`
- Modify: `backend/app/schemas/case.py`
- Modify: `backend/app/routes/cases.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_case_transitions.py`

**Interfaces:**
- Consumes: `CaseUpdate.status`
- Produces: validated transitions and `CaseStatusHistory` records

- [ ] **Step 1: Write transition tests for allowed and rejected status changes.**

Test `pending -> in_review`, `in_review -> pending`, `in_review -> completed`, and reject:
- `pending -> completed`
- `completed -> pending`
- unknown status

- [ ] **Step 2: Run the transition tests and confirm they fail.**

Run: `cd backend && pytest tests/test_case_transitions.py -v`

Expected: FAIL because transitions and history are not implemented.

- [ ] **Step 3: Add a case audit/history model with an immutable audit entry for status changes.**

Store the case ID, previous status, new status, and UTC timestamp. Add an index for case ID and timestamp.

- [ ] **Step 4: Add a single backend transition map and validate updates atomically.**

Persist the case and audit entry in one transaction. Return HTTP 409 for an invalid transition.

- [ ] **Step 5: Add delete audit/retention behavior.**

Do not permanently delete a case until a retention rule exists. The initial implementation may keep the existing delete endpoint only, but must record a deletion audit entry or return HTTP 409 when evidence retention cannot be validated.

- [ ] **Step 6: Run backend tests and confirm they pass.**

Run: `cd backend && pytest -v`

Expected: PASS.

### Task 3: Add a Real Dashboard Summary API

**Files:**
- Create: `backend/app/routes/dashboard.py`
- Create: `backend/app/schemas/dashboard.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_dashboard_api.py`

**Interfaces:**
- Consumes: persisted `Case` records
- Produces: `DashboardSummary` with real counts and recent cases

- [ ] **Step 1: Write dashboard tests using only persisted test records.**

Assert total cases, pending reviews, missing-information counts, completed cases, and recent-case ordering are derived from database rows.

- [ ] **Step 2: Run the dashboard tests and confirm they fail.**

Run: `cd backend && pytest tests/test_dashboard_api.py -v`

Expected: FAIL because `/dashboard/summary` does not exist.

- [ ] **Step 3: Implement `GET /dashboard/summary` in a dedicated router.**

Use SQLAlchemy aggregate queries only for case fields that exist. Return actual counts and up to five recently updated cases.

- [ ] **Step 4: Run backend tests and confirm they pass.**

Run: `cd backend && pytest -v`

Expected: PASS.

### Task 4: Replace Frontend Fixtures with a Shared API Client

**Files:**
- Create: `frontend/src/api/client.js`
- Modify: `frontend/src/App.jsx`
- Create: `frontend/src/components/` only if the existing single-file implementation becomes unwieldy
- Modify: `frontend/src/App.css`

**Interfaces:**
- Consumes: `/cases/` and `/dashboard/summary`
- Produces: `getCases`, `getCase`, `createCase`, `updateCase`, `deleteCase`, `getDashboardSummary`

- [ ] **Step 1: Add a frontend API client with an environment-configurable base URL.**

Use `VITE_API_BASE_URL` with a default of `http://127.0.0.1:8000`.

- [ ] **Step 2: Replace `initialCases` and all case mutations with API requests.**

Remove invented case and date values. Map backend status values to existing UI labels only for presentation; retain backend values for requests.

- [ ] **Step 3: Load dashboard metrics and recent cases from `/dashboard/summary`.**

Show loading, empty, and explicit error states. Do not render sample values while requests are in progress.

- [ ] **Step 4: Replace the local-only status and notes behavior with persisted case updates.**

Create real case records from submitted form data. Save status changes and notes through backend endpoints. If notes have no endpoint yet, keep the field read-only and label the limitation instead of saving locally.

- [ ] **Step 5: Run the frontend build and lint checks.**

Run: `cd frontend && npm run build && npm run lint`

Expected: PASS with no runtime compilation or lint errors.

### Task 5: Add End-to-End Case and Dashboard Verification

**Files:**
- Create: `frontend` browser test only if an existing browser-test runner is added
- Modify: `README.md`

**Interfaces:**
- Consumes: a running backend and frontend
- Produces: verified create/list/open/update behavior

- [ ] **Step 1: Start the backend and frontend for local verification.**

Run the backend with Uvicorn and the frontend with Vite.

- [ ] **Step 2: Verify in the browser that dashboard counts and case lists come from SQLite records.**

Check loading, successful list, empty database, create case, open case, update status, and API failure behavior.

- [ ] **Step 3: Document the actual development commands and API URL.**

Update [README.md](/C:/Users/Auroras/Downloads/compliance-copilot-main/README.md) only with verified setup details.

- [ ] **Step 4: Run final backend and frontend verification.**

Run: `cd backend && pytest -v`

Run: `cd frontend && npm run build && npm run lint`

Expected: all PASS.
