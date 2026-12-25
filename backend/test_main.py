from io import BytesIO

import pytest
import zxingcpp
from fastapi.testclient import TestClient
from PIL import Image

import main

URL = "https://example.com/path?a=b%20c&x=4#part"
BASE = "https://short.example"
LINKS = "/api/v1/links"


@pytest.fixture
def client(tmp_path):
    with TestClient(main.create_app(tmp_path / "test.db", BASE)) as c:
        yield c


def test_restart(tmp_path):
    path = tmp_path / "test.db"
    with TestClient(main.create_app(path, BASE)) as c:
        result = c.post(LINKS, json={"url": URL}, headers={"host": "fake.example"})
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
    assert client.post(LINKS, json=dict(data, url="https://other.example")).status_code == 409
    assert client.get("/summer", follow_redirects=False).headers["location"] == URL
    assert client.post(LINKS, json=dict(data, custom_alias="docs")).status_code == 409
    monkeypatch.setattr(main, "generate_code", iter(["summer", "next123"]).__next__)
    assert client.post(LINKS, json={"url": URL}).json()["short_code"] == "next123"


@pytest.mark.parametrize("url", ["javascript:alert(1)", "https://127.0.0.1", BASE + "/foo",
                                 "http://localhost", "https://user@example.org", "bad"])
def test_invalid(client, url):
    assert client.post(LINKS, json={"url": url}).status_code == 422


@pytest.mark.parametrize("url", [URL, BASE + "/summer"])
def test_qr(client, url):
    response = client.post("/api/v1/qr", json={"url": url})
    assert response.headers["content-type"] == "image/png"
    assert zxingcpp.read_barcode(Image.open(BytesIO(response.content)).convert("RGB")).text == url


def test_limit(client, monkeypatch):
    monkeypatch.setattr(main, "monotonic", lambda: 120)
    for _ in range(20):
        assert client.post(LINKS, json={"url": URL}).status_code == 201
    assert client.post(LINKS, json={"url": URL}).status_code == 429
