from io import BytesIO

import pytest
import zxingcpp
from fastapi.testclient import TestClient
from PIL import Image

import main

AUTH = {"username": "tester", "password": "testing-123456"}


def signup(c):
    assert c.post("/api/v1/register", json=AUTH).status_code == 200


URL = "https://example.com/path?a=b%20c&x=4#part"
BASE = "https://short.example"
LINKS = "/api/v1/links"


@pytest.fixture
def client(tmp_path):
    with TestClient(main.create_app(tmp_path / "test.db", BASE), base_url=BASE) as c:
        signup(c)
        yield c


def test_restart(tmp_path):
    path = tmp_path / "test.db"
    with TestClient(main.create_app(path, BASE), base_url=BASE) as c:
        signup(c)
        result = c.post(LINKS, json={"url": URL})
        assert result.status_code == 201
        code = result.json()["short_code"]
        assert len(code) == 7 and code.isalnum()
        assert result.json()["short_url"] == BASE + "/" + code
    with TestClient(main.create_app(path, BASE), follow_redirects=False) as c:
        for method in (c.get, c.head):
            response = method("/" + code)
            assert response.status_code == 302
            assert response.headers["location"] == URL
        assert c.get("/missing").status_code == 404


def test_alias(client, monkeypatch):
    data = {"url": URL, "custom_alias": "summer"}
    assert client.post(LINKS, json=data).status_code == 201
    assert (
        client.post(LINKS, json=dict(data, url="https://other.example")).status_code
        == 409
    )
    assert client.get("/summer", follow_redirects=False).headers["location"] == URL
    assert client.post(LINKS, json=dict(data, custom_alias="docs")).status_code == 409
    monkeypatch.setattr(main, "generate_code", iter(["summer", "next123"]).__next__)
    assert client.post(LINKS, json={"url": URL}).json()["short_code"] == "next123"


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "https://127.0.0.1",
        BASE + "/foo",
        "http://localhost",
        "https://user@example.org",
        "bad",
    ],
)
def test_invalid(client, url):
    assert client.post(LINKS, json={"url": url}).status_code == 422


@pytest.mark.parametrize("url", [URL, BASE + "/summer"])
def test_qr(client, url):
    response = client.post("/api/v1/qr", json={"url": url})
    assert response.headers["content-type"] == "image/png"
    assert (
        zxingcpp.read_barcode(Image.open(BytesIO(response.content)).convert("RGB")).text
        == url
    )


def test_limit(client, monkeypatch):
    import accounts

    day = int(accounts.time()) // 86400
    monkeypatch.setattr(accounts, "time", lambda: day * 86400 + 12)
    data = {"url": URL, "custom_alias": "hello"}
    assert client.post(LINKS, json=data).status_code == 201
    assert client.post(LINKS, json=data).status_code == 409
    assert client.post("/api/v1/qr", json={"url": URL}).status_code == 200
    assert client.post("/api/v1/logout").status_code == 204
    assert client.post(LINKS, json=data).status_code == 401
    assert client.post("/api/v1/qr", json={"url": URL}).status_code == 401
    assert client.get("/hello", follow_redirects=False).status_code == 302
    client.post("/api/v1/register", json=dict(AUTH, username="other"))
    for _ in range(3):
        assert client.post(LINKS, json={"url": URL}).status_code == 201
    for endpoint in (LINKS, "/api/v1/qr"):
        assert client.post(endpoint, json={"url": URL}).status_code == 429
    assert client.post("/api/v1/login", json=AUTH).status_code == 200
    assert client.get("/api/v1/me").json()["used"] == 5
    day += 1
    assert client.post(LINKS, json={"url": URL}).status_code == 201


@pytest.mark.parametrize("plan,limit", [("Plus", 50), ("Pro", 200)])
def test_plan(client, tmp_path, plan, limit, monkeypatch):
    import accounts

    code = accounts.issue(tmp_path / "test.db", plan)
    result = client.post("/api/v1/activate", json={"code": code}).json()
    assert result["limit"] == limit
    for i in range(6):
        assert client.post(LINKS, json={"url": URL}).status_code == 201
    client.post("/api/v1/register", json=dict(AUTH, username="other"))
    assert client.post("/api/v1/activate", json={"code": code}).status_code == 400
    monkeypatch.setattr(accounts, "time", lambda: result["until"] + 1)
    client.post("/api/v1/login", json=AUTH)
    assert client.get("/api/v1/me").json()["plan"] == "Free"


def test_concurrent(client):
    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(8) as pool:
        statuses = list(
            pool.map(
                lambda _: client.post(LINKS, json={"url": URL}).status_code, range(8)
            )
        )
    assert sorted(statuses) == [201] * 5 + [429] * 3
