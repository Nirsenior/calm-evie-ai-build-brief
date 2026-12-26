"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import ExerciseVisual from "@/components/ExerciseVisual";

type Item = {
  id: string;
  title: string;
  goalOneLine: string;
  suggestedMinutes: number;
  status: string;
  steps: string[];
  props: string[];
  successCriteria: string;
  stopCriteria: string;
  troubleshooting: string[];
  visualKey: string | null;
  reviewStatus: string;
};

type Phase = "intro" | "steps" | "outcome" | "detail";

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: sessionId } = use(params);
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [stepIdx, setStepIdx] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // outcome detail
  const [pendingOutcome, setPendingOutcome] = useState<"success" | "hard" | "stopped" | "not_measured" | null>(null);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [calmSeconds, setCalmSeconds] = useState<number | null>(null);
  const [note, setNote] = useState("");

  // timer
  const [timer, setTimer] = useState(0);
  const [timerOn, setTimerOn] = useState(false);

  useEffect(() => {
    api<{ items: Item[] }>("/api/today")
      .then((d) => {
        // start at the first not-done item
        const first = d.items.findIndex((i) => i.status === "todo");
        setItems(d.items);
        setIdx(first >= 0 ? first : 0);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "שגיאה"));
  }, []);

  useEffect(() => {
    if (!timerOn) return;
    const t = setInterval(() => setTimer((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timerOn]);

  function speak(text: string) {
    try {
      if (typeof window === "undefined" || !window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "he-IL";
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch {
      /* TTS not available on this device — silent, it is optional */
    }
  }
  function stopSpeak() {
    try { window.speechSynthesis?.cancel(); } catch {}
  }

  async function finishSessionAndSummary() {
    setBusy(true);
    try {
      await api(`/api/sessions/${sessionId}/finish`, { method: "POST" });
      router.push(`/session/${sessionId}/summary`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
      setBusy(false);
    }
  }

  function nextItemOrFinish() {
    stopSpeak();
    const next = items ? items.findIndex((it, i) => i > idx && it.status === "todo") : -1;
    // reset per-item state
    setPendingOutcome(null);
    setDifficulty(null);
    setCalmSeconds(null);
    setNote("");
    setTimer(0);
    setTimerOn(false);
    setStepIdx(0);
    if (next >= 0) {
      setIdx(next);
      setPhase("intro");
    } else {
      finishSessionAndSummary();
    }
  }

  async function recordOutcome(outcome: "success" | "hard" | "stopped" | "not_measured") {
    if (!items) return;
    const item = items[idx];
    setBusy(true);
    setErr("");
    try {
      await api("/api/attempts", {
        method: "POST",
        json: {
          sessionId,
          planItemId: item.id,
          completed: outcome !== "stopped",
          outcome,
          difficulty: difficulty,
          calmSeconds: calmSeconds ?? (timer > 0 ? timer : null),
          contextNote: note || undefined,
          clientKey: `${sessionId}:${item.id}`, // idempotent per session+item
        },
      });
      // reflect done locally
      setItems((prev) => prev && prev.map((it) => (it.id === item.id ? { ...it, status: outcome === "stopped" ? "skipped" : "done" } : it)));
      nextItemOrFinish();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  function exit() {
    stopSpeak();
    router.push("/today");
  }

  if (err) return <div className="screen"><div className="banner danger">{err}</div><button className="btn ghost" onClick={exit}>חזרה</button></div>;
  if (!items) return <div className="screen center"><span className="spinner" /></div>;
  if (!items.length) return <div className="screen"><p>אין תרגילים להיום.</p><button className="btn primary" onClick={exit}>חזרה</button></div>;

  const item = items[idx];
  const totalTodo = items.filter((i) => i.status === "todo").length;

  return (
    <div className="screen stack">
      <div className="row spread">
        <button className="icon-btn" onClick={exit} aria-label="עצירה">✕</button>
        <span className="muted tiny">אפשר לעצור בכל שלב — ההתקדמות נשמרת</span>
      </div>

      {/* INTRO */}
      {phase === "intro" && (
        <div className="card stack">
          <ExerciseVisual visualKey={item.visualKey} />
          <div className="row spread">
            <h1 style={{ margin: 0 }}>{item.title}</h1>
            <span className="muted">כ-{item.suggestedMinutes} דק'</span>
          </div>
          <p className="muted">{item.goalOneLine}</p>
          {item.props.length > 0 && (
            <div className="banner sage">הכנה: {item.props.join(" · ")}</div>
          )}
          {item.reviewStatus !== "reviewed" && <span className="badge review">תוכן כללי — ממתין לביקורת מקצועית</span>}
          <button className="btn primary big" onClick={() => { setPhase("steps"); setStepIdx(0); }}>בואו נתחיל</button>
        </div>
      )}

      {/* STEPS */}
      {phase === "steps" && (
        <div className="card stack">
          <div className="row spread">
            <span className="muted tiny">שלב {stepIdx + 1}/{item.steps.length}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="icon-btn" onClick={() => speak(item.steps[stepIdx])} aria-label="הקראה">🔊</button>
              <button className="icon-btn" onClick={stopSpeak} aria-label="עצירת הקראה">⏹</button>
            </div>
          </div>
          <div className="steps-ind">
            {item.steps.map((_, i) => <span key={i} className={i <= stepIdx ? "on" : ""} />)}
          </div>
          {stepIdx === 0 && <ExerciseVisual visualKey={item.visualKey} size="sm" />}
          <p style={{ fontSize: "1.15rem" }}>{item.steps[stepIdx]}</p>

          <div className="card flat sage">
            <strong className="tiny">איך לדעת שזה הצליח</strong>
            <p className="tiny" style={{ margin: "4px 0 0" }}>{item.successCriteria}</p>
          </div>

          {item.troubleshooting.length > 0 && (
            <details className="tshoot card flat">
              <summary>נתקעתם? רעיונות שיעזרו</summary>
              <ul>{item.troubleshooting.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </details>
          )}

          <div className="card flat stack">
            <div className="row spread">
              <span className="tiny muted">טיימר עזר (אופציונלי)</span>
              <strong>{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, "0")}</strong>
            </div>
            <div className="row">
              <button className="btn ghost" onClick={() => setTimerOn((v) => !v)}>{timerOn ? "השהה" : "הפעל"}</button>
              <button className="btn ghost" onClick={() => { setTimer(0); setTimerOn(false); }}>איפוס</button>
            </div>
          </div>

          <div className="row">
            <button className="btn ghost" disabled={stepIdx === 0} onClick={() => setStepIdx((s) => s - 1)}>הקודם</button>
            {stepIdx < item.steps.length - 1 ? (
              <button className="btn primary" onClick={() => { stopSpeak(); setStepIdx((s) => s + 1); }}>השלב הבא</button>
            ) : (
              <button className="btn primary" onClick={() => { stopSpeak(); setPhase("outcome"); }}>סיימנו את התרגיל</button>
            )}
          </div>
          <button className="btn outline-danger" onClick={() => { stopSpeak(); setPendingOutcome("stopped"); setPhase("detail"); }}>
            לעצור — איבי לא רגועה
          </button>
        </div>
      )}

      {/* OUTCOME */}
      {phase === "outcome" && (
        <div className="card stack">
          <h2>איך הלך?</h2>
          <p className="muted tiny">"לא הצליח" זה בסדר גמור — זו לא ענישה, ונלמד מזה לפעם הבאה.</p>
          <button className="btn primary big" disabled={busy} onClick={() => { setPendingOutcome("success"); setPhase("detail"); }}>ביצענו והצלחנו</button>
          <button className="btn" disabled={busy} onClick={() => { setPendingOutcome("hard"); setPhase("detail"); }}>ביצענו, היה קשה</button>
          <button className="btn ghost" disabled={busy} onClick={() => { setPendingOutcome("stopped"); setPhase("detail"); }}>עצרנו / דילגנו</button>
          <button className="btn ghost" disabled={busy} onClick={() => recordOutcome("not_measured")}>לא בטוחים</button>
        </div>
      )}

      {/* DETAIL (optional context) */}
      {phase === "detail" && pendingOutcome && (
        <div className="card stack">
          <h2>{pendingOutcome === "success" ? "יופי! " : ""}עוד משהו? (לא חובה)</h2>
          {pendingOutcome === "hard" && <div className="banner warn">אל דאגה — נציע גרסה קלה יותר. לא מעלים דרישה כשקשה.</div>}
          {pendingOutcome === "stopped" && <div className="banner info">עצירה היא בחירה טובה כשצריך. אפשר לנסות שוב ביום אחר.</div>}

          <div className="field">
            <label>רמת קושי (אופציונלי)</label>
            <div className="btn-grid cols-3" style={{ gridTemplateColumns: "repeat(5,1fr)" }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={`btn ${difficulty === n ? "primary" : "ghost"}`} onClick={() => setDifficulty(n)}>{n}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>שניות רגיעה מרצון שנמדדו (אופציונלי)</label>
            <input type="number" min={0} value={calmSeconds ?? (timer > 0 ? timer : "")} onChange={(e) => setCalmSeconds(e.target.value ? Number(e.target.value) : null)} placeholder={timer > 0 ? `מהטיימר: ${timer}` : "למשל 40"} />
          </div>

          <div className="field">
            <label>הערה קצרה (אופציונלי)</label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="מה עזר? מה קרה?" />
          </div>

          <button className="btn primary big" disabled={busy} onClick={() => recordOutcome(pendingOutcome)}>
            {busy ? <span className="spinner" /> : totalTodo > 1 ? "שמירה והמשך" : "שמירה וסיכום"}
          </button>
          <button className="btn ghost" disabled={busy} onClick={() => recordOutcome(pendingOutcome)}>דילוג על הפרטים</button>
        </div>
      )}
    </div>
  );
}
