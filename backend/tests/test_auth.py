def test_register_user_success(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Pankaj",
            "email": "pankaj@example.com",
            "password": "StrongPassword123",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "pankaj@example.com"
    assert data["name"] == "Pankaj"
    assert data["role"] == "user"
    assert "password" not in data
    assert "hashed_password" not in data


def test_register_admin_user_success(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Admin User",
            "email": "admin@example.com",
            "password": "AdminPassword123",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["role"] == "admin"


def test_register_duplicate_email_fails(client):
    payload = {
        "name": "Pankaj",
        "email": "duplicate@example.com",
        "password": "Password123",
    }
    res1 = client.post("/api/auth/register", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/auth/register", json=payload)
    assert res2.status_code == 400
    assert "already registered" in res2.json()["detail"].lower()


def test_login_success_returns_jwt(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Pankaj",
            "email": "login@example.com",
            "password": "Password123",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={
            "email": "login@example.com",
            "password": "Password123",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "login@example.com"


def test_login_invalid_credentials_fails(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Pankaj",
            "email": "wrongpass@example.com",
            "password": "Password123",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={
            "email": "wrongpass@example.com",
            "password": "WrongPassword",
        },
    )
    assert response.status_code == 401
