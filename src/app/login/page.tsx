"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "signup") {
        await api("/api/auth/signup", { method: "POST", json: { email, password, displayName } });
      } else {
        await api("/api/auth/login", { method: "POST", json: { email, password } });
      }
      router.push("/");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    setErr("");
    setBusy(true);
    try {
      await api("/api/auth/login", { method: "POST", json: { email: "demo-nir@calmevie.local", password: "demo1234" } });
      router.push("/");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <div className="brand">
        <div className="logo">🐾</div>
        <h1>Calm Evie</h1>
        <p className="muted">מאמן אילוף רגוע, אישי ומשותף</p>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 16 }}>
          <button className={`btn ${mode === "login" ? "primary" : "ghost"}`} onClick={() => setMode("login")} type="button">
            כניסה
          </button>
          <button className={`btn ${mode === "signup" ? "primary" : "ghost"}`} onClick={() => setMode("signup")} type="button">
            הרשמה
          </button>
        </div>

        <form onSubmit={submit} className="stack">
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="name">השם שלך</label>
              <input id="name" type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="למשל: ניר" required />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">אימייל</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" required />
          </div>
          <div className="field">
            <label htmlFor="pw">סיסמה</label>
            <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" required />
          </div>
          {err && <p className="err">{err}</p>}
          <button className="btn primary big" disabled={busy} type="submit">
            {busy ? <span className="spinner" /> : mode === "login" ? "כניסה" : "יצירת חשבון"}
          </button>
        </form>
      </div>

      <div style={{ marginTop: "auto" }}>
        <button className="btn ghost" onClick={demo} disabled={busy} type="button">
          כניסה לחשבון הדגמה (Demo)
        </button>
        <p className="tiny muted center" style={{ marginTop: 8 }}>
          חשבון ההדגמה מכיל נתונים לדוגמה בלבד, מבודד מנתונים אמיתיים.
        </p>
      </div>
    </div>
  );
}
