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


def future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def test_admin_can_create_event(client):
    headers = get_auth_headers(client, "admin_ev@example.com", role="admin")
    payload = {
        "event_code": "EVT-101",
        "name": "Coldplay Live",
        "venue": "DY Patil Stadium",
        "category": "concert",
        "date_time": future_iso(10),
        "ticket_price": 4500.0,
        "seats_available": 100,
    }
    res = client.post("/api/events", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert data["event_code"] == "EVT-101"
    assert data["name"] == "Coldplay Live"
    assert data["seats_available"] == 100


def test_regular_user_cannot_create_event(client):
    headers = get_auth_headers(client, "user_ev@example.com", role="user")
    payload = {
        "event_code": "EVT-102",
        "name": "Tech Summit",
        "venue": "Bangalore",
        "category": "conference",
        "date_time": future_iso(5),
        "ticket_price": 1500.0,
        "seats_available": 50,
    }
    res = client.post("/api/events", json=payload, headers=headers)
    assert res.status_code == 403


def test_duplicate_event_code_rejected(client):
    headers = get_auth_headers(client, "admin_dup@example.com", role="admin")
    payload = {
        "event_code": "UNIQUE-01",
        "name": "Event One",
        "venue": "Indore",
        "category": "theatre",
        "date_time": future_iso(3),
        "ticket_price": 500.0,
        "seats_available": 40,
    }
    res1 = client.post("/api/events", json=payload, headers=headers)
    assert res1.status_code == 201

    payload["name"] = "Event Two Different Name"
    res2 = client.post("/api/events", json=payload, headers=headers)
    assert res2.status_code == 400
    assert "event code" in res2.json()["detail"].lower()


def test_get_upcoming_events_excludes_past_events(client):
    admin_headers = get_auth_headers(client, "admin_list@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_list@example.com", role="user")

    # Create future event
    client.post(
        "/api/events",
        json={
            "event_code": "FUT-01",
            "name": "Future Concert",
            "venue": "Mumbai",
            "category": "concert",
            "date_time": future_iso(7),
            "ticket_price": 2000.0,
            "seats_available": 80,
        },
        headers=admin_headers,
    )
    # Create past event
    client.post(
        "/api/events",
        json={
            "event_code": "PAST-01",
            "name": "Past Match",
            "venue": "Delhi",
            "category": "sports",
            "date_time": past_iso(2),
            "ticket_price": 1000.0,
            "seats_available": 50,
        },
        headers=admin_headers,
    )

    res = client.get("/api/events", headers=user_headers)
    assert res.status_code == 200
    events = res.json()
    codes = [e["event_code"] for e in events]
    assert "FUT-01" in codes
    assert "PAST-01" not in codes


def test_search_events_by_filters(client):
    admin_headers = get_auth_headers(client, "admin_search@example.com", role="admin")
    user_headers = get_auth_headers(client, "user_search@example.com", role="user")

    client.post(
        "/api/events",
        json={
            "event_code": "SRCH-01",
            "name": "PyCon India",
            "venue": "Hyderabad",
            "category": "conference",
            "date_time": future_iso(12),
            "ticket_price": 1200.0,
            "seats_available": 200,
        },
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json={
            "event_code": "SRCH-02",
            "name": "IPL Final",
            "venue": "Ahmedabad",
            "category": "sports",
            "date_time": future_iso(15),
            "ticket_price": 5000.0,
            "seats_available": 500,
        },
        headers=admin_headers,
    )

    res = client.get(
        "/api/events/search?category=conference&max_price=2000&venue=Hyderabad",
        headers=user_headers,
    )
    assert res.status_code == 200
    results = res.json()
    assert len(results) == 1
    assert results[0]["event_code"] == "SRCH-01"


def test_admin_update_and_delete_event(client):
    admin_headers = get_auth_headers(client, "admin_ud@example.com", role="admin")
    create_res = client.post(
        "/api/events",
        json={
            "event_code": "UPD-01",
            "name": "Old Title",
            "venue": "Pune",
            "category": "theatre",
            "date_time": future_iso(6),
            "ticket_price": 800.0,
            "seats_available": 60,
        },
        headers=admin_headers,
    )
    event_id = create_res.json()["id"]

    # Update
    upd_res = client.put(
        f"/api/events/{event_id}",
        json={"name": "New Title", "ticket_price": 950.0},
        headers=admin_headers,
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["name"] == "New Title"
    assert upd_res.json()["ticket_price"] == 950.0

    # Delete
    del_res = client.delete(f"/api/events/{event_id}", headers=admin_headers)
    assert del_res.status_code == 204
