from datetime import datetime, timedelta, timezone


def get_auth_headers(client, email: str, role: str = "user"):
    client.post(
        "/api/auth/register",
        json={"name": "User", "email": email, "password": "Password123", "role": role},
    )
    res = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def create_sample_event(client, admin_headers, code="BK-01", days_offset=5, seats=10, price=500.0):
    dt = (datetime.now(timezone.utc) + timedelta(days=days_offset)).isoformat()
    res = client.post(
        "/api/events",
        json={
            "event_code": code,
            "name": f"Event {code}",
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
    admin_h = get_auth_headers(client, "admin_bk1@example.com", "admin")
    user_h = get_auth_headers(client, "user_bk1@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-101", seats=20, price=750.0)

    res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 3}, headers=user_h)
    assert res.status_code == 201
    booking = res.json()
    assert booking["tickets"] == 3
    assert booking["total_price"] == 2250.0
    assert booking["status"] == "confirmed"
    assert booking["event_id"] == event["id"]

    # Check remaining seats
    ev_list = client.get("/api/events", headers=user_h).json()
    updated_ev = next(e for e in ev_list if e["id"] == event["id"])
    assert updated_ev["seats_available"] == 17


def test_book_invalid_ticket_counts_rejected(client):
    admin_h = get_auth_headers(client, "admin_bk2@example.com", "admin")
    user_h = get_auth_headers(client, "user_bk2@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-102", seats=5, price=300.0)

    # 0 tickets
    res_zero = client.post(f"/api/events/{event['id']}/book", json={"tickets": 0}, headers=user_h)
    assert res_zero.status_code in (400, 422)

    # Negative tickets
    res_neg = client.post(f"/api/events/{event['id']}/book", json={"tickets": -2}, headers=user_h)
    assert res_neg.status_code in (400, 422)

    # More than available seats
    res_over = client.post(f"/api/events/{event['id']}/book", json={"tickets": 6}, headers=user_h)
    assert res_over.status_code == 400
    assert "seats" in res_over.json()["detail"].lower()


def test_cannot_book_past_event(client):
    admin_h = get_auth_headers(client, "admin_bk3@example.com", "admin")
    user_h = get_auth_headers(client, "user_bk3@example.com", "user")
    past_event = create_sample_event(client, admin_h, code="BK-PAST", days_offset=-1, seats=10)

    res = client.post(f"/api/events/{past_event['id']}/book", json={"tickets": 1}, headers=user_h)
    assert res.status_code == 400
    assert "past" in res.json()["detail"].lower()


def test_admin_can_add_seats_and_user_cannot(client):
    admin_h = get_auth_headers(client, "admin_bk4@example.com", "admin")
    user_h = get_auth_headers(client, "user_bk4@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-SEATS", seats=10)

    # Regular user forbidden
    res_user = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 25}, headers=user_h)
    assert res_user.status_code == 403

    # Admin succeeds
    res_admin = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 25}, headers=admin_h)
    assert res_admin.status_code == 200
    assert res_admin.json()["seats_available"] == 35


def test_get_my_bookings(client):
    admin_h = get_auth_headers(client, "admin_bk5@example.com", "admin")
    user1_h = get_auth_headers(client, "user1_bk5@example.com", "user")
    user2_h = get_auth_headers(client, "user2_bk5@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-ME", seats=20)

    client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user1_h)
    client.post(f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user2_h)

    res = client.get("/api/bookings/me", headers=user1_h)
    assert res.status_code == 200
    bookings = res.json()
    assert len(bookings) == 1
    assert bookings[0]["tickets"] == 2
    assert bookings[0]["event"]["event_code"] == "BK-ME"


def test_cancel_booking_restores_seats_and_blocks_double_cancel(client):
    admin_h = get_auth_headers(client, "admin_bk6@example.com", "admin")
    user_h = get_auth_headers(client, "user_bk6@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-CAN", seats=10)

    bk_res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user_h)
    booking_id = bk_res.json()["id"]

    # Cancel once
    can_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_h)
    assert can_res.status_code == 200
    assert can_res.json()["status"] == "cancelled"

    # Verify seats restored to 10
    ev_list = client.get("/api/events", headers=user_h).json()
    updated_ev = next(e for e in ev_list if e["id"] == event["id"])
    assert updated_ev["seats_available"] == 10

    # Cancel second time fails
    can_again = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_h)
    assert can_again.status_code == 400
    assert "already cancelled" in can_again.json()["detail"].lower()


def test_other_user_cannot_cancel_booking(client):
    admin_h = get_auth_headers(client, "admin_bk7@example.com", "admin")
    owner_h = get_auth_headers(client, "owner_bk7@example.com", "user")
    intruder_h = get_auth_headers(client, "intruder_bk7@example.com", "user")
    event = create_sample_event(client, admin_h, code="BK-AUTH", seats=10)

    bk_res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=owner_h)
    booking_id = bk_res.json()["id"]

    res = client.post(f"/api/bookings/{booking_id}/cancel", headers=intruder_h)
    assert res.status_code == 403
