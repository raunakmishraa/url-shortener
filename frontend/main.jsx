import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Link2,
  QrCode,
  ArrowRight,
  Moon,
  Sun,
  Clipboard,
  ChevronDown,
  Copy,
  Check,
  Download,
  X,
  CircleHelp,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 1440 520"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: 38 }, (_, i) => (
        <path
          key={i}
          d={`M-20 ${60 + i * 8} C220 ${90 + i * 2} 260 ${500 + i * 3} 710 ${340 + i * 5} S1180 ${-40 + i * 13} 1460 ${125 + i * 6}`}
        />
      ))}
    </svg>
  );
}

function App() {
  const [dark, theme] = useState(false),
    help = useRef(),
    input = useRef();
  const [qr, mode] = useState(false),
    [url, edit] = useState(""),
    [alias, name] = useState("");
  const [custom, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [result, show] = useState(""),
    [copied, copy] = useState(false);
  useEffect(
    () => () => {
      if (result.startsWith("blob:")) URL.revokeObjectURL(result);
    },
    [result],
  );
  function clear() {
    warn("");
    show("");
    copy(false);
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      clear();
      edit(text.trim());
    } catch {
      input.current.focus();
      warn("Paste directly into the URL field using Ctrl+V or ⌘V.");
    }
  }
  async function submit(e) {
    e.preventDefault();
    clear();
    const raw = url.trim();
    const destination = /^[a-z][\w+.-]*:/i.test(raw) ? raw : "https://" + raw;
    try {
      const parsed = new URL(destination);
      if (
        !raw ||
        !/^https?:\/\//i.test(destination) ||
        parsed.username ||
        parsed.password
      )
        throw Error();
    } catch {
      return warn("Enter a valid HTTP or HTTPS URL.");
    }
    wait(true);
    try {
      const body = { url: destination };
      if (!qr && custom && alias) body.custom_alias = alias;
      const response = await fetch(qr ? "/api/v1/qr" : "/api/v1/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        return warn(
          {
            409: "That alias is taken. Try another one.",
            422: "Check the URL. Use a public website address and avoid shortening a Shortly link.",
            429: "Too many requests. Try again in a minute.",
          }[response.status] || "Something went wrong. Please try again.",
        );
      if (qr) show(URL.createObjectURL(await response.blob()));
      else {
        const { short_url, short_code } = await response.json();
        show(
          new URL(short_url).hostname === "localhost"
            ? location.origin + "/" + short_code
            : short_url,
        );
      }
    } catch {
      warn("Could not connect. Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className={dark ? "page dark" : "page"}>
      <Waves />
      <header>
        <a className="brand" href="/">
          <b>
            <Link2 size={30} strokeWidth={2.7} />
          </b>
          Shortly
        </a>
        <button className="help" onClick={() => help.current.showModal()}>
          <CircleHelp size={17} />
          How it works
        </button>
        <button
          className="theme"
          aria-label="Toggle color theme"
          onClick={() => theme(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      <main>
        <h1>
          Short links.{" "}
          <em>
            Big impact.
            <svg viewBox="0 0 250 15" aria-hidden="true">
              <path d="M3 13 Q115 -4 246 10 Q125 3 3 15" />
            </svg>
          </em>
        </h1>
        <p>Shorten URLs and create QR codes in seconds.</p>
        <section>
          <nav>
            {["Shorten URL", "QR Code"].map((label, i) => (
              <button
                key={label}
                disabled={busy}
                aria-pressed={qr === !!i}
                onClick={() => {
                  if (qr !== !!i) {
                    clear();
                    mode(!!i);
                  }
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
                <Link2 />
                <input
                  ref={input}
                  id="url"
                  required
                  inputMode="url"
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="https://example.com/your-long-url"
                  value={url}
                  onChange={(e) => {
                    edit(e.target.value);
                    clear();
                  }}
                />
                {url ? (
                  <button
                    type="button"
                    aria-label="Clear URL"
                    onClick={() => {
                      edit("");
                      clear();
                      input.current.focus();
                    }}
                  >
                    <X />
                  </button>
                ) : (
                  <button className="paste" type="button" onClick={paste}>
                    <Clipboard />
                    Paste
                  </button>
                )}
              </div>
              {!qr && (
                <>
                  <button
                    aria-expanded={custom}
                    className="custom"
                    type="button"
                    onClick={() => {
                      toggle(!custom);
                      clear();
                    }}
                  >
                    <SlidersHorizontal />
                    Customize link <ChevronDown />
                  </button>
                  {custom && (
                    <div className="field alias">
                      <input
                        aria-label="Custom alias"
                        placeholder="Custom alias (3–48 characters)"
                        value={alias}
                        pattern="[a-zA-Z0-9_\-]{3,48}"
                        title="Use 3–48 letters, digits, underscores or hyphens"
                        onChange={(e) => {
                          name(e.target.value);
                          clear();
                        }}
                      />
                    </div>
                  )}
                </>
              )}
              <button className="primary">
                {busy ? "Creating…" : qr ? "Generate QR Code" : "Shorten URL"}{" "}
                <ArrowRight />
              </button>
            </fieldset>
            {error && <div role="alert">{error}</div>}
            {result && (
              <aside aria-live="polite">
                {qr ? (
                  <>
                    <img src={result} alt="Generated QR code" />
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
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(result);
                          copy(true);
                        } catch {
                          warn("Select the short link and copy it manually.");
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
          </form>
        </section>
        <small>
          <ShieldCheck size={17} />
          Free to use <span>•</span> No sign-up required
        </small>
      </main>
      <dialog ref={help}>
        <button aria-label="Close" onClick={() => help.current.close()}>
          <X />
        </button>
        <h2>How it works</h2>
        <strong>Shorten URL</strong>
        <p>
          Paste a public web address. Choose Customize link to pick a name, or
          leave it blank for a random code. Shorten and copy the link to share
          it.
        </p>
        <strong>QR Code</strong>
        <p>
          Paste the original or shortened address, generate the code and
          download the PNG. Scan it to check the destination before printing.
        </p>
        Anyone with a short link can open its destination. Avoid private URLs.
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
