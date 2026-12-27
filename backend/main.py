import accounts
from collections import OrderedDict
from asyncio import to_thread
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os
import secrets
import sqlite3
import string
from time import monotonic
from contextlib import asynccontextmanager, closing
from io import BytesIO
from threading import Lock

import qrcode
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator


class Destination(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: HttpUrl

    @field_validator("url", mode="before")
    @classmethod
    def check_input(cls, value):
        if not isinstance(value, str) or not value.lower().startswith(
            ("http://", "https://")
        ):
            raise ValueError("Include http:// or https://")
        if "\\" in value or any(c.isspace() or ord(c) < 32 for c in value):
            raise ValueError("Invalid URL characters")
        return value


class LinkInput(Destination):
    custom_alias: str | None = Field(None, pattern=r"^[a-zA-Z0-9_-]{3,48}$")

    @field_validator("url")
    @classmethod
    def check_host(cls, url):
        host = url.host.rstrip(".").lower()
        if (
            url.username
            or url.password
            or "." not in host
            or host.endswith((".localhost", ".local", ".internal"))
        ):
            raise ValueError("Use a public domain without credentials")
        if host.startswith("[") or host.split(".")[-1].isdigit():
            raise ValueError("IP addresses are unsupported")
        return url


class Link(BaseModel):
    short_code: str
    short_url: str
    original_url: str


def generate_code():
    return "".join(
        secrets.choice(string.ascii_letters + string.digits) for _ in range(7)
    )


def create_app(database, origin):
    base = HttpUrl(origin)
    if (
        base.path != "/"
        or base.query
        or base.fragment
        or base.username
        or base.password
    ):
        raise ValueError("PUBLIC_URL must be an HTTP(S) origin")
    origin = str(base).rstrip("/")

    @asynccontextmanager
    async def lifespan(app):
        with closing(sqlite3.connect(database)) as db:
            accounts.init(db)
            db.execute(
                "CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, url TEXT NOT NULL)"
            )
        yield

    app = FastAPI(title="Shortly", lifespan=lifespan)
    counts = {}
    lock = Lock()
    window = 0

    def throttle(request: Request):
        nonlocal window
        now = int(monotonic())
        key = accounts.identity(request)
        with lock:
            if now // 60 != window:
                counts.clear()
                window = now // 60
            if counts.get(key, 0) >= 20:
                raise HTTPException(
                    429, "Try again later", headers={"Retry-After": str(60 - now % 60)}
                )
            counts[key] = counts.get(key, 0) + 1

    require = accounts.routes(app, database, base.scheme == "https", throttle)

    @app.post("/api/v1/links", status_code=201, dependencies=[Depends(throttle)])
    def shorten(data: LinkInput, request: Request, user=Depends(require)) -> Link:
        if data.url.host.rstrip(".") == base.host.rstrip("."):
            raise HTTPException(422, "Cannot shorten this service's own links")
        reserved = {"assets", "api", "docs", "redoc", "admin", "login", "health"}
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            accounts.usage(db, request, True)
            for _ in range(8):
                code = data.custom_alias or generate_code()
                if code.lower() not in reserved:
                    result = db.execute(
                        "INSERT INTO links VALUES (?, ?) ON CONFLICT(code) DO NOTHING",
                        (code, str(data.url)),
                    )
                    if result.rowcount:
                        return Link(
                            short_code=code,
                            short_url=f"{origin}/{code}",
                            original_url=str(data.url),
                        )
                if data.custom_alias:
                    raise HTTPException(409, "Alias unavailable")
            raise HTTPException(503, "Please retry")

    @app.post(
        "/api/v1/qr",
        dependencies=[Depends(throttle)],
        response_class=Response,
        responses={
            200: {
                "content": {
                    "image/png": {"schema": {"type": "string", "format": "binary"}}
                }
            }
        },
    )
    def qr(data: Destination, request: Request, user=Depends(require)):
        if user["used"] >= user["limit"]:
            raise HTTPException(
                429, "Daily limit reached. Your allowance resets at midnight UTC."
            )
        # Low error correction allows the full HttpUrl length in byte mode.
        image = qrcode.make(
            str(data.url), error_correction=qrcode.constants.ERROR_CORRECT_L
        )
        buffer = BytesIO()
        image.save(buffer, format="PNG")
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            accounts.usage(db, request, True)
        return Response(
            buffer.getvalue(),
            media_type="image/png",
            headers={
                "Content-Disposition": 'attachment; filename="qr.png"',
                "Cache-Control": "no-store",
            },
        )

    web = Path(__file__).resolve().parent / "web"
    if web.is_dir():
        app.mount("/assets", StaticFiles(directory=web / "assets"))

        @app.get("/", include_in_schema=False)
        def home():
            return FileResponse(web / "index.html")

    cache = OrderedDict()

    def lookup(code):
        with closing(sqlite3.connect(database)) as db:
            return db.execute(
                "SELECT url FROM links WHERE code = ?", (code,)
            ).fetchone()

    @app.get("/{code}", response_class=RedirectResponse, status_code=302)
    @app.head("/{code}", include_in_schema=False)
    async def redirect(code: str):
        # Only the event loop mutates the cache. Misses run off the loop.
        entry = cache.get(code)
        if entry and entry[0] > monotonic():
            cache.move_to_end(code)
            url = entry[1]
        else:
            row = await to_thread(lookup, code)
            if not row:
                raise HTTPException(404, "Link unavailable")
            url = row[0]
            cache[code] = (monotonic() + 60, url)
            if len(cache) > 4096:
                cache.popitem(last=False)
        return RedirectResponse(
            url, status_code=302, headers={"Cache-Control": "no-store"}
        )

    return app


app = create_app(
    os.getenv("DATABASE_PATH", "links.sqlite3"),
    os.getenv("PUBLIC_URL", "http://localhost:8000"),
)
