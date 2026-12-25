"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export default function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [state, setState] = useState<{ valid: boolean; householdName: string | null; invitedName: string | null; reason: string | null } | null>(null);
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ valid: boolean; householdName: string | null; invitedName: string | null; reason: string | null }>(`/api/invites/${token}`)
      .then((r) => { setState(r); if (r.invitedName) setDisplayName(r.invitedName); })
      .catch(() => setState({ valid: false, householdName: null, invitedName: null, reason: "ההזמנה לא נמצאה" }));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "signup") {
        await api("/api/auth/signup", { method: "POST", json: { email, password, displayName, inviteToken: token } });
      } else {
        await api("/api/auth/login", { method: "POST", json: { email, password } });
        await api("/api/invites/accept", { method: "POST", json: { token } });
      }
      router.push("/");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
      setBusy(false);
    }
  }

  if (!state) return <div className="screen center"><span className="spinner" /></div>;

  if (!state.valid) {
    return (
      <div className="screen stack">
        <div className="brand"><div className="logo">🐾</div><h1>Calm Evie</h1></div>
        <div className="banner danger">{state.reason ?? "ההזמנה אינה תקפה."}</div>
        <a className="btn primary" href="/login">למסך הכניסה</a>
      </div>
    );
  }

  return (
    <div className="screen stack">
      <div className="brand"><div className="logo">🐾</div><h1>הצטרפות ל{state.householdName}</h1></div>
      <p className="muted center">הוזמנתם לנהל את האימון יחד. הצטרפו כדי לראות אותה תוכנית ואותם אירועים.</p>

      <div className="card">
        <div className="row" style={{ marginBottom: 16 }}>
          <button className={`btn ${mode === "signup" ? "primary" : "ghost"}`} onClick={() => setMode("signup")} type="button">חשבון חדש</button>
          <button className={`btn ${mode === "login" ? "primary" : "ghost"}`} onClick={() => setMode("login")} type="button">יש לי חשבון</button>
        </div>
        <form onSubmit={submit} className="stack">
          {mode === "signup" && (
            <div className="field"><label>השם שלך</label><input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></div>
          )}
          <div className="field"><label>אימייל</label><input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div className="field"><label>סיסמה</label><input type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          {err && <p className="err">{err}</p>}
          <button className="btn primary big" disabled={busy} type="submit">{busy ? <span className="spinner" /> : "הצטרפות"}</button>
        </form>
      </div>
    </div>
  );
}
