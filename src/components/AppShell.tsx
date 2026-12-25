"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client";
import { TRACKS, GOAL_LABELS } from "@/lib/catalog";

type Props = {
  greeting: string;
  dogName: string;
  householdName: string;
  members: { name: string; role: string }[];
  role: string;
  isDemo: boolean;
  aiEnabled: boolean;
  children: React.ReactNode;
};

const TABS = [
  { href: "/today", label: "היום", ico: "🏠" },
  { href: "/sos", label: "SOS", ico: "🆘", cls: "sos" },
  { href: "/progress", label: "התקדמות", ico: "📈" },
];

export default function AppShell(props: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <div className="title">{props.greeting}</div>
          <div className="sub">
            {props.isDemo && <span className="badge info" style={{ marginInlineEnd: 6 }}>Demo</span>}
            מתאמנים עם {props.dogName}
          </div>
        </div>
        <button className="icon-btn" aria-label="הגדרות" onClick={() => setOpen(true)}>⚙️</button>
      </header>

      <main className="app-main">{props.children}</main>

      <nav className="tabbar">
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link key={t.href} href={t.href} className={`${t.cls ?? ""} ${active ? "active" : ""}`}>
              <span className="ico">{t.ico}</span>
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>

      {open && <SettingsSheet {...props} onClose={() => setOpen(false)} onLoggedOut={() => { router.push("/login"); router.refresh(); }} />}
    </div>
  );
}

function SettingsSheet(props: Props & { onClose: () => void; onLoggedOut: () => void }) {
  const [invite, setInvite] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function makeInvite() {
    setBusy(true);
    setMsg("");
    try {
      const r = await api<{ link: string }>("/api/invites", { method: "POST", json: {} });
      setInvite(r.link);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    props.onLoggedOut();
  }

  async function del() {
    setBusy(true);
    try {
      await api("/api/account", { method: "DELETE" });
      props.onLoggedOut();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "שגיאה");
      setBusy(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={props.onClose}>
      <div className="sheet stack" onClick={(e) => e.stopPropagation()}>
        <div className="row spread">
          <h2 style={{ margin: 0 }}>הגדרות</h2>
          <button className="icon-btn" onClick={props.onClose} aria-label="סגירה">✕</button>
        </div>

        <div className="card flat stack">
          <div className="row spread">
            <strong>{props.householdName}</strong>
            {props.isDemo && <span className="badge info">Demo</span>}
          </div>
          <div className="muted tiny">
            חברי הבית: {props.members.map((m) => m.name).join(" · ")}
          </div>
        </div>

        <GoalEditor onSaved={(m) => setMsg(m)} />

        {props.role === "owner" && (
          <div className="card flat stack">
            <strong>הזמנת בן/בת זוג</strong>
            <p className="tiny muted">קישור חד-פעמי פרטי עם תוקף של 7 ימים. אין שיתוף ציבורי.</p>
            {invite ? (
              <>
                <input type="text" value={invite} readOnly dir="ltr" onFocus={(e) => e.currentTarget.select()} />
                <button className="btn ghost" onClick={() => { navigator.clipboard?.writeText(invite); setMsg("הקישור הועתק"); }}>
                  העתקת הקישור
                </button>
              </>
            ) : (
              <button className="btn primary" onClick={makeInvite} disabled={busy}>יצירת קישור הזמנה</button>
            )}
          </div>
        )}

        <div className="card flat stack">
          <strong>פרטיות ונתונים</strong>
          <p className="tiny muted">
            מדיה גולמית נמחקת כברירת מחדל לאחר עיבוד ואישור, אלא אם בחרתם לשמור. הנתונים שלכם מבודדים ממשקי בית אחרים.
          </p>
          <a className="btn ghost" href="/api/export" target="_blank" rel="noreferrer">ייצוא כל הנתונים (JSON)</a>
        </div>

        <div className="card flat stack">
          <div className="row spread">
            <span>מנוע AI</span>
            <span className={`badge ${props.aiEnabled ? "ok" : "info"}`}>{props.aiEnabled ? "פעיל" : "לא מוגדר — מצב בטוח"}</span>
          </div>
          <p className="tiny muted">
            ללא מפתח AI, המסכים עובדים ומוצגת הדרכת בטיחות סטטית; לא מוצג פלט מומצא.
          </p>
        </div>

        {msg && <p className="ok-text center">{msg}</p>}

        <button className="btn ghost" onClick={logout}>יציאה מהחשבון</button>

        {!confirmDelete ? (
          <button className="btn outline-danger" onClick={() => setConfirmDelete(true)}>מחיקת החשבון</button>
        ) : (
          <div className="banner danger stack">
            <span>למחוק את החשבון וכל הנתונים? פעולה זו אינה הפיכה.</span>
            <div className="row">
              <button className="btn ghost" onClick={() => setConfirmDelete(false)}>ביטול</button>
              <button className="btn danger" onClick={del} disabled={busy}>מחיקה סופית</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function GoalEditor({ onSaved }: { onSaved: (m: string) => void }) {
  const router = useRouter();
  const [goals, setGoals] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const me = await api<{ dog: { goals: string[] } | null }>("/api/me");
    setGoals(me.dog?.goals ?? ["settle", "arousal"]);
  }

  function toggle(k: string) {
    if (!goals) return;
    if (goals.includes(k)) setGoals(goals.filter((x) => x !== k));
    else if (goals.length < 2) setGoals([...goals, k]);
    else setGoals([goals[1], k]);
  }

  async function save() {
    if (!goals?.length) return;
    setBusy(true);
    try {
      await api("/api/dog", { method: "PATCH", json: { goals } });
      await api("/api/plan/adjust", { method: "POST", json: { mode: "goals", goals } });
      onSaved("היעדים עודכנו והתוכנית חושבה מחדש");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card flat stack">
      <div className="row spread">
        <strong>יעדי אימון</strong>
        {goals === null && <button className="btn auto ghost" onClick={load}>עריכה</button>}
      </div>
      {goals !== null && (
        <>
          <div className="chips">
            {TRACKS.map((t) => (
              <button type="button" key={t.key} className={`chip ${goals.includes(t.key) ? "on" : ""}`} onClick={() => toggle(t.key)}>
                {GOAL_LABELS[t.key] ?? t.label}
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={save} disabled={busy || !goals.length}>
            {busy ? <span className="spinner" /> : "שמירה"}
          </button>
        </>
      )}
    </div>
  );
}
