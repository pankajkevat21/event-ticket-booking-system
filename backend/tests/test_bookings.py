from datetime import datetime, timedelta, timezone


def get_auth_headers(client, email: str, role: str = "user"):
    client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": email, "password": "Password123", "role": role},
    )
    res = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123"},
    )
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def create_sample_event(client, admin_headers, days_offset: int = 5, seats: int = 20, price: float = 500.0):
    dt = (datetime.now(timezone.utc) + timedelta(days=days_offset)).isoformat()
    res = client.post(
        "/api/events",
        json={
            "event_code": f"BK-{days_offset}-{seats}",
            "name": "Sample Event",
            "venue": "Indore Arena",
            "category": "concert",
            "date_time": dt,
            "ticket_price": price,
            "seats_available": seats,
        },
        headers=admin_headers,
    )
    return res.json()


def test_book_tickets_success_decrements_seats(client):
    admin_headers = get_auth_headers(client, "admin_bk1@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_bk1@example.com", role="user")
    event = create_sample_event(client, admin_headers, days_offset=5, seats=20, price=750.0)

    res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    )
    assert res.status_code == 201
    booking = res.json()
    assert booking["tickets"] == 3
    assert booking["total_price"] == 2250.0
    assert booking["status"] == "confirmed"
    assert "booked_at" in booking

    # Verify seats decremented from 20 to 17
    events_res = client.get("/api/events", headers=user_headers)
    updated_event = [e for e in events_res.json() if e["id"] == event["id"]][0]
    assert updated_event["seats_available"] == 17


def test_book_exceeding_available_seats_fails(client):
    admin_headers = get_auth_headers(client, "admin_bk2@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_bk2@example.com", role="user")
    event = create_sample_event(client, admin_headers, days_offset=4, seats=5, price=300.0)

    res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 6},
        headers=user_headers,
    )
    assert res.status_code == 400
    assert "seats" in res.json()["detail"].lower()

    # Verify seats unchanged
    events_res = client.get("/api/events", headers=user_headers)
    updated_event = [e for e in events_res.json() if e["id"] == event["id"]][0]
    assert updated_event["seats_available"] == 5


def test_book_zero_or_negative_tickets_fails(client):
    admin_headers = get_auth_headers(client, "admin_bk3@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_bk3@example.com", role="user")
    event = create_sample_event(client, admin_headers, days_offset=4, seats=10, price=300.0)

    res_zero = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 0},
        headers=user_headers,
    )
    assert res_zero.status_code == 422


def test_book_past_event_fails(client):
    admin_headers = get_auth_headers(client, "admin_bk4@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_bk4@example.com", role="user")
    past_event = create_sample_event(client, admin_headers, days_offset=-2, seats=10, price=300.0)

    res = client.post(
        f"/api/events/{past_event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert res.status_code == 400
    assert "past" in res.json()["detail"].lower()


def test_admin_add_seats_success_and_user_forbidden(client):
    admin_headers = get_auth_headers(client, "admin_bk5@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_bk5@example.com", role="user")
    event = create_sample_event(client, admin_headers, days_offset=6, seats=10, price=400.0)

    # Regular user forbidden
    user_res = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25},
        headers=user_headers,
    )
    assert user_res.status_code == 403

    # Admin succeeds
    admin_res = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25},
        headers=admin_headers,
    )
    assert admin_res.status_code == 200
    assert admin_res.json()["seats_available"] == 35


def test_get_my_bookings_and_cancel_booking_flow(client):
    admin_headers = get_auth_headers(client, "admin_bk6@example.com", role="admin")
    user1_headers = get_auth_headers(client, "user1_bk6@example.com", role="user")
    user2_headers = get_auth_headers(client, "user2_bk6@example.com", role="user")
    event = create_sample_event(client, admin_headers, days_offset=8, seats=30, price=600.0)

    # User 1 books 4 tickets
    book_res = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 4},
        headers=user1_headers,
    )
    booking_id = book_res.json()["id"]

    # User 1 checks /api/bookings/me
    my_bookings = client.get("/api/bookings/me", headers=user1_headers)
    assert my_bookings.status_code == 200
    assert len(my_bookings.json()) == 1
    assert my_bookings.json()[0]["id"] == booking_id

    # User 2 cannot cancel User 1's booking
    other_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user2_headers)
    assert other_cancel.status_code == 403

    # User 1 cancels booking
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user1_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    # Seats restored back to 30
    events_res = client.get("/api/events", headers=user1_headers)
    updated_event = [e for e in events_res.json() if e["id"] == event["id"]][0]
    assert updated_event["seats_available"] == 30

    # Cancelling twice fails
    double_cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=user1_headers)
    assert double_cancel.status_code == 400
