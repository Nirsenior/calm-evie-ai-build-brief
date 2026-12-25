"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { NEED_OPTIONS, SITUATION_OPTIONS, TRIED_OPTIONS } from "@/lib/ui-constants";
import { TRACKS, GOAL_LABELS } from "@/lib/catalog";

function Chips({ options, value, onChange }: { options: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (k: string) => (value.includes(k) ? onChange(value.filter((x) => x !== k)) : onChange([...value, k]));
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" key={o.key} className={`chip ${value.includes(o.key) ? "on" : ""}`} onClick={() => toggle(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // profile
  const [name, setName] = useState("");
  const [breed, setBreed] = useState("");
  const [age, setAge] = useState("");
  const [medical, setMedical] = useState("");
  // questionnaire
  const [needs, setNeeds] = useState<string[]>([]);
  const [situations, setSituations] = useState<string[]>([]);
  const [tried, setTried] = useState<string[]>([]);
  const [relaxHard, setRelaxHard] = useState(3);
  const [freeMinutes, setFreeMinutes] = useState(10);
  const [painSuspicion, setPainSuspicion] = useState(false);
  const [biteRisk, setBiteRisk] = useState(false);
  // goals
  const [goals, setGoals] = useState<string[]>(["settle", "arousal"]);

  const total = 4;

  function toggleGoal(k: string) {
    if (goals.includes(k)) setGoals(goals.filter((x) => x !== k));
    else if (goals.length < 2) setGoals([...goals, k]);
    else setGoals([goals[1], k]); // keep last two
  }

  async function finish() {
    setErr("");
    setBusy(true);
    try {
      await api("/api/onboarding", {
        method: "POST",
        json: {
          name,
          breed: breed || undefined,
          approximateBirth: age || undefined,
          medicalNotes: medical || undefined,
          needs,
          goals,
          intake: { situations, tried, relaxHard, freeMinutes, painSuspicion, biteRisk },
        },
      });
      router.push("/today");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <div className="steps-ind">
        {Array.from({ length: total }).map((_, i) => (
          <span key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>

      {step === 0 && (
        <div className="stack">
          <h1>בואו נכיר את הכלבה</h1>
          <p className="muted">נשתמש רק במה שצריך לאילוף. אפשר לעדכן בהמשך.</p>
          <div className="card stack">
            <div className="field">
              <label>שם הכלבה</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: איבי" />
            </div>
            <div className="field">
              <label>גזע (אופציונלי)</label>
              <input type="text" value={breed} onChange={(e) => setBreed(e.target.value)} placeholder="Australian Shepherd" />
            </div>
            <div className="field">
              <label>גיל משוער (אופציונלי)</label>
              <input type="text" value={age} onChange={(e) => setAge(e.target.value)} placeholder="כ-11 חודשים" />
            </div>
            <div className="field">
              <label>אילוצים רפואיים לשיתוף (אופציונלי)</label>
              <textarea value={medical} onChange={(e) => setMedical(e.target.value)} placeholder="רק מה שחשוב לדעת לאילוף" />
            </div>
          </div>
          <button className="btn primary big" disabled={!name.trim()} onClick={() => setStep(1)}>
            המשך
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <h1>מה מטריד אתכם?</h1>
          <div className="card stack">
            <div>
              <label>בחרו כל מה שרלוונטי</label>
              <Chips options={NEED_OPTIONS} value={needs} onChange={setNeeds} />
            </div>
            <div>
              <label>באילו מצבים?</label>
              <Chips options={SITUATION_OPTIONS} value={situations} onChange={setSituations} />
            </div>
            <div>
              <label>מה כבר ניסיתם?</label>
              <Chips options={TRIED_OPTIONS} value={tried} onChange={setTried} />
            </div>
            <div className="field">
              <label>עד כמה קשה לה להירגע? ({relaxHard}/5)</label>
              <input type="range" min={1} max={5} value={relaxHard} onChange={(e) => setRelaxHard(Number(e.target.value))} style={{ width: "100%" }} />
            </div>
            <div className="field">
              <label>כמה זמן פנוי ביום?</label>
              <div className="btn-grid cols-3">
                {[5, 10, 15].map((m) => (
                  <button key={m} type="button" className={`btn ${freeMinutes === m ? "primary" : "ghost"}`} onClick={() => setFreeMinutes(m)}>
                    {m} דק'
                  </button>
                ))}
              </div>
            </div>
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={painSuspicion} onChange={(e) => setPainSuspicion(e.target.checked)} />
              <span>יש חשד לכאב</span>
            </label>
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" style={{ width: "auto", minHeight: 0 }} checked={biteRisk} onChange={(e) => setBiteRisk(e.target.checked)} />
              <span>יש סיכון לנשיכה</span>
            </label>
          </div>
          {(painSuspicion || biteRisk) && (
            <div className="banner warn">
              אם יש חשד לכאב או סיכון לנשיכה — מומלץ להתייעץ עם וטרינר/מאלף מוסמך. האפליקציה אינה תחליף לייעוץ מקצועי.
            </div>
          )}
          <div className="row">
            <button className="btn ghost" onClick={() => setStep(0)}>חזרה</button>
            <button className="btn primary" onClick={() => setStep(2)}>המשך</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h1>בחרו שני יעדים ראשונים</h1>
          <p className="muted">ברירת מחדל: רגיעה מרצון וניהול עוררות. אפשר לשנות.</p>
          <div className="card">
            <div className="chips">
              {TRACKS.map((t) => (
                <button type="button" key={t.key} className={`chip ${goals.includes(t.key) ? "on" : ""}`} onClick={() => toggleGoal(t.key)}>
                  {GOAL_LABELS[t.key] ?? t.label}
                </button>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 10 }}>נבחרו {goals.length}/2</p>
          </div>
          <div className="row">
            <button className="btn ghost" onClick={() => setStep(1)}>חזרה</button>
            <button className="btn primary" disabled={goals.length < 1} onClick={() => setStep(3)}>המשך</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <h1>התוכנית שלכם מוכנה</h1>
          <div className="card sage stack">
            <p>נתחיל ברמה קלה כדי לקבוע נקודת בסיס, ונתאים את התוכנית לפי מה שיעבוד בפועל — בלי להעלות דרישות כשקשה.</p>
            <p className="tiny">
              היעדים: {goals.map((g) => GOAL_LABELS[g] ?? g).join(" · ")}
            </p>
          </div>
          <div className="banner info">
            התוכן הוא הדרכה כללית מבוססת חיזוקים חיוביים, לא אבחון או תחליף לווטרינר/מאלף מוסמך.
          </div>
          {err && <p className="err">{err}</p>}
          <div className="row">
            <button className="btn ghost" onClick={() => setStep(2)}>חזרה</button>
            <button className="btn primary big" disabled={busy} onClick={finish}>
              {busy ? <span className="spinner" /> : "התחלה"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
