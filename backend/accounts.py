import hashlib, hmac, os, secrets, sqlite3
from contextlib import closing
from time import time
from ipaddress import ip_address
from fastapi import HTTPException, Request, Response, Depends
from pydantic import BaseModel, Field

LIMITS = {"Free": 5, "Plus": 50, "Pro": 200}
DAY = 86400
COOKIE = "shortly_session"


def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt BLOB, password BLOB,plan TEXT DEFAULT 'Free',until INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);
    CREATE TABLE IF NOT EXISTS codes(token TEXT PRIMARY KEY,plan TEXT);
    CREATE TABLE IF NOT EXISTS uses(owner TEXT,day INTEGER,n INTEGER,PRIMARY KEY(owner,day));
    CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,pepper BLOB);
    INSERT OR IGNORE INTO settings VALUES(1,randomblob(32));
    """)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def issue(database, plan):
    if plan not in ("Plus", "Pro"):
        raise ValueError("Unknown plan")
    code = secrets.token_urlsafe(24)
    with closing(sqlite3.connect(database)) as db, db:
        init(db)
        db.execute("INSERT INTO codes VALUES(?,?)", (digest(code), plan))
    return code


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,32}$")
    password: str = Field(min_length=10, max_length=128)


class Activation(BaseModel):
    code: str = Field(min_length=1, max_length=128)


def identity(request):
    ip = request.client.host if request.client else "unknown"
    try:
        addr = ip_address(ip)
        ip = str(getattr(addr, "ipv4_mapped", None) or addr)
    except ValueError:
        pass
    return ip


def session(db, request):
    token = digest(request.cookies.get(COOKIE, ""))
    row = db.execute(
        "SELECT users.name,plan,until FROM sessions JOIN users USING(name) WHERE token=? AND expires>?",
        (token, int(time())),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Sign in to continue.")
    return row


def usage(db, request, charge=False):
    name, plan, until = session(db, request)
    now = int(time())
    day = now // DAY
    owner = "user:" + name
    if until <= now:
        plan, until = "Free", 0
        pepper = db.execute("SELECT pepper FROM settings WHERE id=1").fetchone()[0]
        owner = hmac.digest(pepper, identity(request).encode(), "sha256").hex()
    limit = LIMITS[plan]
    if charge:
        if not db.execute(
            """INSERT INTO uses VALUES(?,?,1) ON CONFLICT(owner,day)
            DO UPDATE SET n=n+1 WHERE n<?""",
            (owner, day, limit),
        ).rowcount:
            raise HTTPException(
                429, "Daily limit reached. Your allowance resets at midnight UTC."
            )
    row = db.execute(
        "SELECT n FROM uses WHERE owner=? AND day=?", (owner, day)
    ).fetchone()
    return dict(
        username=name,
        plan=plan,
        until=until,
        limit=limit,
        used=row[0] if row else 0,
        limits=LIMITS,
    )


def routes(app, database, secure, throttle):
    def require(request: Request):
        with closing(sqlite3.connect(database)) as db:
            return usage(db, request)

    @app.get("/api/v1/me")
    def me(response: Response, user=Depends(require)):
        response.headers["Cache-Control"] = "no-store"
        return user

    def authenticate(data, request, response, register):
        name = data.username.lower()
        with closing(sqlite3.connect(database)) as db, db:
            row = db.execute(
                "SELECT salt,password FROM users WHERE name=?", (name,)
            ).fetchone()
            salt = row[0] if row else secrets.token_bytes(16)
            key = hashlib.pbkdf2_hmac("sha256", data.password.encode(), salt, 600000)
            if register:
                if not db.execute(
                    "INSERT OR IGNORE INTO users(name,salt,password) VALUES(?,?,?)",
                    (name, salt, key),
                ).rowcount:
                    raise HTTPException(409, "Username unavailable.")
            elif not row or not hmac.compare_digest(key, row[1]):
                raise HTTPException(401, "Incorrect username or password.")
            token = secrets.token_urlsafe(32)
            now = int(time())
            db.execute(
                "DELETE FROM sessions WHERE expires<=? OR token=?",
                (now, digest(request.cookies.get(COOKIE, ""))),
            )
            db.execute("DELETE FROM uses WHERE day<?", (now // DAY,))
            db.execute(
                "INSERT INTO sessions VALUES(?,?,?)",
                (digest(token), name, now + 7 * DAY),
            )
            response.set_cookie(
                COOKIE,
                token,
                max_age=7 * DAY,
                secure=secure,
                httponly=True,
                samesite="lax",
            )
            return {"username": name}

    @app.post("/api/v1/register", dependencies=[Depends(throttle)])
    def register(data: Credentials, request: Request, response: Response):
        return authenticate(data, request, response, True)

    @app.post("/api/v1/login", dependencies=[Depends(throttle)])
    def login(data: Credentials, request: Request, response: Response):
        return authenticate(data, request, response, False)

    @app.post("/api/v1/logout", status_code=204)
    def logout(request: Request, response: Response):
        with closing(sqlite3.connect(database)) as db, db:
            db.execute(
                "DELETE FROM sessions WHERE token=?",
                (digest(request.cookies.get(COOKIE, "")),),
            )
        response.delete_cookie(COOKIE)

    @app.post("/api/v1/activate", dependencies=[Depends(throttle)])
    def activate(request: Request, data: Activation):
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            name, _, until = session(db, request)
            if until > time():
                raise HTTPException(409, "Your plan is still active.")
            row = db.execute(
                "DELETE FROM codes WHERE token=? RETURNING plan",
                (digest(data.code.strip()),),
            ).fetchone()
            if not row:
                raise HTTPException(400, "Invalid or already used code.")
            db.execute(
                "UPDATE users SET plan=?,until=? WHERE name=?",
                (row[0], int(time()) + 30 * DAY, name),
            )
            return usage(db, request)

    return require


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("plan", choices=["Plus", "Pro"])
    print(issue(os.getenv("DATABASE_PATH", "links.sqlite3"), parser.parse_args().plan))
