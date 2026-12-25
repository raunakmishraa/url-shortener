import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Link2,
  QrCode,
  ArrowRight,
  Moon,
  Sun,
  Clipboard,
  Copy,
  Check,
  Download,
  X,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

function Plane() {
  return (
    <svg
      className="plane"
      aria-hidden="true"
      viewBox="0 0 245 134"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        strokeDasharray="5 7"
        d="M4 101C57 138 120 92 87 75C56 60 45 148 144 79"
      />
      <g stroke="#302411">
        <path fill="#f49e4c" d="M125 51L235 9L200 101L172 76L154 90L153 63Z" />
        <path fill="#f5ee9e" d="M153 63L235 9L165 70L154 90Z" />
        <path fill="#302411" d="M165 70L172 76L154 90Z" />
        <path d="M165 70L199 100M113 27L122 34M139 11L141 23M216 101L231 94M219 112L229 115" />
      </g>
    </svg>
  );
}
async function api(path, data) {
  const r = await fetch(
    "/api/v1/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!r.ok) {
    const detail = (await r.json().catch(() => ({}))).detail;
    throw Object.assign(
      new Error(
        typeof detail === "string"
          ? detail
          : "Check the address and try again.",
      ),
      { status: r.status },
    );
  }
  if (path === "qr") return URL.createObjectURL(await r.blob());
  if (r.status !== 204) return r.json();
}
function App() {
  const [me, user] = useState(null),
    [qr, mode] = useState(false),
    [panel, set] = useState(""),
    [err, warn] = useState(""),
    [busy, wait] = useState(false),
    [url, edit] = useState(""),
    [alias, name] = useState(""),
    [result, show] = useState(""),
    [copied, copy] = useState(false),
    [dark, theme] = useState(false);
  const modal = useRef(),
    field = useRef();
  const plans = panel === "plans",
    signup = panel === "register";
  function change(p) {
    warn("");
    set(p);
  }
  async function refresh() {
    try {
      user(await api("me"));
    } catch (e) {
      if (e.status === 401) user(null);
      else warn("Unable to load your account. Please refresh.");
    }
  }
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    if (panel) modal.current.showModal();
    else modal.current.close();
  }, [panel]);
  useEffect(
    () => () => {
      if (result.startsWith("blob:")) URL.revokeObjectURL(result);
    },
    [result],
  );
  function reset() {
    warn("");
    show("");
    copy(false);
  }
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!panel && !me) return change("login");
    wait(true);
    warn("");
    try {
      if (panel) {
        await api(plans ? "activate" : panel, data);
        await refresh();
        change("");
      } else {
        reset();
        const raw = url.trim();
        const dest = /^[a-z][\w+.-]*:/i.test(raw) ? raw : "https://" + raw;
        if (!/^https?:\/\//i.test(dest) || !raw)
          throw Error("Enter a website address.");
        const value = await api(qr ? "qr" : "links", {
          url: dest,
          ...(!qr && alias ? { custom_alias: alias } : {}),
        });
        show(
          qr
            ? value
            : new URL(value.short_url).hostname === "localhost"
              ? location.origin + "/" + value.short_code
              : value.short_url,
        );
        await refresh();
      }
    } catch (e) {
      if (e.status === 401 && !panel) {
        user(null);
        set("login");
      }
      warn(e.message);
      if (e.status === 429) await refresh();
    } finally {
      wait(false);
    }
  }
  async function logout() {
    try {
      await api("logout", {});
      user(null);
      reset();
      edit("");
      name("");
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <div className={dark ? "page dark" : "page"}>
      <header>
        <a href="/" className="brand">
          <Link2 size={35} strokeWidth={3} />
          Shortly
        </a>
        <button onClick={() => change("plans")}>Plans</button>
        <button aria-label="Switch theme" onClick={() => theme(!dark)}>
          {dark ? <Sun /> : <Moon />}
        </button>
        <button
          disabled={busy}
          className="outline"
          onClick={me ? logout : () => change("login")}
        >
          {me ? "Sign out" : "Sign in"}
        </button>
      </header>
      <main>
        <div className="intro">
          <h1>
            {qr ? "Create a " : "Shorten a "}
            <em>{qr ? "QR code" : "link"}</em>
          </h1>
          <Plane />
        </div>
        <nav>
          {["Short link", "QR code"].map((label, i) => (
            <button
              key={label}
              disabled={busy}
              aria-pressed={qr === !!i}
              onClick={() => {
                reset();
                mode(!!i);
              }}
            >
              {i ? <QrCode /> : <Link2 />}
              {label}
            </button>
          ))}
        </nav>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label htmlFor="url">Destination URL</label>
            <div className="field">
              <input
                ref={field}
                id="url"
                required
                inputMode="url"
                placeholder="https://example.com/your-page"
                value={url}
                onChange={(e) => {
                  edit(e.target.value);
                  reset();
                }}
              />
              {url ? (
                <button
                  type="button"
                  aria-label="Clear URL"
                  onClick={() => {
                    edit("");
                    reset();
                    field.current.focus();
                  }}
                >
                  <X />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      edit((await navigator.clipboard.readText()).trim());
                      reset();
                    } catch {
                      field.current.focus();
                      warn("Paste the link directly into the field.");
                    }
                  }}
                >
                  <Clipboard />
                  Paste
                </button>
              )}
            </div>
            {!qr && (
              <details
                onToggle={(e) => {
                  if (!e.currentTarget.open) name("");
                }}
              >
                <summary>Custom alias {alias && " /" + alias}</summary>
                <input
                  aria-label="Custom alias"
                  placeholder="3–48 letters, numbers, _ or -"
                  pattern="[a-zA-Z0-9_\-]{3,48}"
                  value={alias}
                  onChange={(e) => {
                    name(e.target.value);
                    reset();
                  }}
                />
              </details>
            )}
            <button className="primary">
              {busy
                ? "Please wait…"
                : (me ? "" : "Sign in to ") +
                  (qr
                    ? me
                      ? "Generate QR code"
                      : "generate QR code"
                    : me
                      ? "Shorten link"
                      : "shorten link")}
              <ArrowRight />
            </button>
          </fieldset>
        </form>
        {!panel && err && <p role="alert">{err}</p>}
        {result && (
          <aside aria-live="polite">
            {qr ? (
              <>
                <img src={result} alt="Your QR code" />
                <a download="shortly.png" href={result}>
                  <Download />
                  Download PNG
                </a>
              </>
            ) : (
              <>
                <a href={result} target="_blank" rel="noopener noreferrer">
                  {result}
                </a>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(result);
                      copy(true);
                    } catch {
                      warn("Select the link to copy it manually.");
                    }
                  }}
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </>
            )}
          </aside>
        )}
        <footer>
          <div>
            {me ? (
              <>
                <strong>
                  {me.username} · {me.plan}
                </strong>{" "}
                · {me.used} of {me.limit} used today
              </>
            ) : (
              "5 free uses per IP address each day."
            )}
            <br />
            {me?.plan === "Free" || !me
              ? "Links and QR codes share this limit. "
              : ""}
            Resets at 00:00 UTC.
          </div>
          <button onClick={() => change("plans")}>View plans</button>
        </footer>
      </main>
      <dialog ref={modal} onCancel={() => change("")} aria-labelledby="title">
        <button aria-label="Close" className="close" onClick={() => change("")}>
          <X />
        </button>
        <h2 id="title">
          {plans ? "Plans" : signup ? "Create account" : "Sign in"}
        </h2>
        <form key={panel} onSubmit={submit}>
          <fieldset disabled={busy}>
            {plans ? (
              <>
                {Object.entries(
                  me?.limits || { Free: 5, Plus: 50, Pro: 200 },
                ).map(([plan, n]) => (
                  <div className="row" key={plan}>
                    <strong>{plan}</strong>
                    {n} / day per {plan === "Free" ? "IP" : "account"}
                  </div>
                ))}
                <p>
                  Ask the administrator for a single-use code. Plus and Pro last
                  30 days from activation.
                </p>
                {me?.until ? (
                  <p>
                    {me.plan} expires {new Date(me.until * 1000).toUTCString()}
                  </p>
                ) : me ? (
                  <>
                    <label>
                      Activation code
                      <input name="code" required />
                    </label>
                    <button className="primary">Activate plan</button>
                  </>
                ) : (
                  <button
                    className="primary"
                    type="button"
                    onClick={() => change("login")}
                  >
                    Sign in
                  </button>
                )}
              </>
            ) : (
              <>
                <label>
                  Username
                  <input
                    name="username"
                    autoComplete="username"
                    required
                    pattern="[a-zA-Z0-9_\-]{3,32}"
                    title="3–32 letters, numbers, underscores or hyphens"
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    required
                    name="password"
                    minLength={10}
                    maxLength={128}
                    placeholder="At least 10 characters"
                  />
                </label>
                <button className="primary">
                  {signup ? "Create account" : "Sign in"}
                </button>
                <button
                  type="button"
                  className="switch"
                  onClick={() => change(signup ? "login" : "register")}
                >
                  {signup ? "Sign in instead" : "Create an account"}
                </button>
              </>
            )}
          </fieldset>
        </form>
        {err && <p role="alert">{err}</p>}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
