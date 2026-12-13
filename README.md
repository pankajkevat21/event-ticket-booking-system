# TicketCraft — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)**, clean architecture, and SOLID principles. Users can register, authenticate via JWT, browse and filter upcoming events, book tickets with real-time seat inventory updates, and cancel eligible bookings. Admins have full lifecycle management over events and seat allocations.

---

## Tech Stack

- **Backend:** Python 3, FastAPI, SQLAlchemy ORM, SQLite, PyJWT, Passlib (bcrypt), Pytest
- **Frontend:** React 19, Vite, Tailwind CSS, Axios, Lucide Icons
- **Workflow:** Strict Red-Green-Refactor TDD, Git conventional commits with AI co-authorship

---

## Project Structure

    event-ticket-booking-system/
    ├── backend/
    │   ├── app/
    │   │   ├── main.py                # FastAPI app initialization & CORS middleware
    │   │   ├── database.py            # SQLAlchemy engine & session management
    │   │   ├── models.py              # User, Event, and Booking ORM models
    │   │   ├── schemas.py             # Pydantic request/response validation schemas
    │   │   ├── auth.py                # Password hashing, JWT tokens & RBAC dependencies
    │   │   └── routers/
    │   │       ├── auth_router.py     # /api/auth/* endpoints
    │   │       ├── events_router.py   # /api/events/* endpoints & multi-filter search
    │   │       └── bookings_router.py # /api/events/:id/book, add-seats & /api/bookings/*
    │   ├── tests/
    │   │   ├── conftest.py            # Isolated in-memory SQLite test fixtures
    │   │   ├── test_auth.py           # Authentication & authorization tests
    │   │   ├── test_events.py         # Event CRUD, unique code & search filter tests
    │   │   └── test_bookings.py       # Booking rules, seat inventory & cancellation tests
    │   └── requirements.txt
    ├── frontend/
    │   ├── src/
    │   │   ├── api.js                 # Centralized Axios API client with JWT interceptor
    │   │   ├── App.jsx                # Responsive SPA (Auth, Dashboard, Bookings, Admin UI)
    │   │   └── index.css              # Tailwind CSS configuration
    │   └── package.json
    ├── prompts/
    │   └── gemini-session-1.md        # Complete unedited AI chat transcript
    ├── screenshots/                   # Application UI screenshots
    └── README.md

---

## Local Setup & Running Instructions

### 1. Backend Setup

    cd backend
    python3 -m venv venv
    source venv/bin/activate        # On Windows: venv\Scripts\activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload

The backend API runs at `http://127.0.0.1:8000` (Interactive Swagger docs available at `http://127.0.0.1:8000/docs`).

### 2. Frontend Setup

Open a new terminal window:

    cd frontend
    npm install
    npm run dev

The frontend SPA runs at `http://localhost:5173`.

---

## Test Report

All backend features and business rules were developed following a strict **Red-Green-Refactor** TDD cycle. To run the test suite:

    cd backend
    pytest -v

### Test Execution Output (18 passed)

    tests/test_auth.py::test_register_user_success PASSED                                    [  5%]
    tests/test_auth.py::test_register_admin_user_success PASSED                              [ 11%]
    tests/test_auth.py::test_register_duplicate_email_fails PASSED                           [ 16%]
    tests/test_auth.py::test_login_success_returns_jwt PASSED                                [ 22%]
    tests/test_auth.py::test_login_invalid_credentials_fails PASSED                          [ 27%]
    tests/test_bookings.py::test_book_tickets_success_decrements_seats PASSED                [ 33%]
    tests/test_bookings.py::test_book_invalid_ticket_counts_rejected PASSED                  [ 38%]
    tests/test_bookings.py::test_cannot_book_past_event PASSED                               [ 44%]
    tests/test_bookings.py::test_admin_can_add_seats_and_user_cannot PASSED                  [ 50%]
    tests/test_bookings.py::test_get_my_bookings PASSED                                      [ 55%]
    tests/test_bookings.py::test_cancel_booking_restores_seats_and_blocks_double_cancel PASSED [ 61%]
    tests/test_bookings.py::test_other_user_cannot_cancel_booking PASSED                     [ 66%]
    tests/test_events.py::test_admin_can_create_event PASSED                                 [ 72%]
    tests/test_events.py::test_regular_user_cannot_create_event PASSED                       [ 77%]
    tests/test_events.py::test_duplicate_event_code_rejected PASSED                          [ 83%]
    tests/test_events.py::test_get_upcoming_events_excludes_past_events PASSED               [ 88%]
    tests/test_events.py::test_search_events_by_filters PASSED                               [ 94%]
    tests/test_events.py::test_admin_update_and_delete_event PASSED                          [100%]

    18 passed in 14.12s

---

## Screenshots

### 1. Authentication (Sign In & Role-Based Registration)
![Authentication Screen](screenshots/01-auth.png)

### 2. Upcoming Events Dashboard & Multi-Filter Search
![Events Dashboard](screenshots/02-events-dashboard.png)

### 3. Ticket Booking & Admin Event Management
![Booking Modal](screenshots/03-booking-modal.png)

### 4. My Bookings & Cancellation
![My Bookings](screenshots/04-my-bookings.png)

---

## My AI Usage

### AI Tools Used
- **Google Gemini:** Used as a pair-programming collaborator throughout the development lifecycle.

### How I Used AI
1. **Architecture & TDD Planning:** Collaborated with Gemini to structure the project into clean, modular layers (`models`, `schemas`, `auth`, and domain-specific `routers`) and break down the requirements into incremental Red-Green-Refactor TDD cycles.
2. **Test Suite Scaffolding:** Used Gemini to help draft comprehensive `pytest` test cases covering edge cases such as duplicate event codes, negative/excess ticket quantities, past-event booking restrictions, role-based access control (RBAC), and idempotent booking cancellations.
3. **Backend & Frontend Boilerplate:** Generated initial FastAPI route structures, SQLAlchemy models, Pydantic validators, and React + Tailwind CSS UI components, reviewing and verifying each module locally against the test suite.
4. **Debugging:** Used test feedback loops (such as catching a validation message assertion mismatch in `test_cannot_book_past_event`) to refine error responses.

### Reflection on AI Impact
Working with AI inside a strict TDD workflow significantly accelerated boilerplate creation and allowed me to focus more on domain invariants, edge-case coverage, and user experience. Writing failing tests first acted as a safety net—ensuring that every AI-assisted implementation was verified against explicit business rules before moving forward.
