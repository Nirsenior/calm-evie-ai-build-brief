"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { RISK_SIGNS } from "@/lib/safety";
import { TRIGGER_OPTIONS, INCIDENT_OUTCOME_LABELS } from "@/lib/ui-constants";

type Stage = "intro" | "form" | "vet" | "analysis" | "done";
type Analysis = {
  observations: string[];
  hypotheses: { text: string; certainty: string }[];
  do_now: string[];
  do_not: string[];
  when_to_escalate: string;
  risk_level: string;
  limitations: string[];
};
type Guide = { title: string; body: string[] };

const MAX_BYTES = 50 * 1024 * 1024;

export default function SosPage() {
  const [stage, setStage] = useState<Stage>("intro");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const captureRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  // form fields
  const [trigger, setTrigger] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [isNew, setIsNew] = useState<boolean | null>(null);
  const [signs, setSigns] = useState<string[]>([]);

  // result
  const [incidentId, setIncidentId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [analysisState, setAnalysisState] = useState<string>("");
  const [riskLevel, setRiskLevel] = useState<string>("unknown");

  // outcome
  const [recovery, setRecovery] = useState<number | null>(null);

  function pickFile(f: File | null) {
    setErr("");
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setErr("הקובץ גדול מדי (עד 50MB).");
      return;
    }
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
  }
  function clearFile() {
    setFile(null);
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFileUrl(null);
  }

  function toggleSign(k: string) {
    setSigns((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  }

  async function submit() {
    setBusy(true);
    setErr("");
    try {
      let mediaId: string | null = null;
      if (file) {
        const form = new FormData();
        form.append("file", file, file.name || "incident.mp4");
        form.append("purpose", "incident_video");
        const up = await api<{ mediaId: string }>("/api/media", { method: "POST", body: form });
        mediaId = up.mediaId;
      }
      const r = await api<{ incidentId: string; riskLevel: string; showVetScreen: boolean; guide: Guide | null }>(
        "/api/incidents",
        { method: "POST", json: { trigger, context: context || undefined, reportedSigns: signs, isNewBehavior: isNew, mediaId, hasAudio: false } }
      );
      setIncidentId(r.incidentId);
      setRiskLevel(r.riskLevel);
      if (r.showVetScreen) {
        setGuide(r.guide);
        setStage("vet");
        return;
      }
      // analyze (non-urgent)
      const a = await api<{ status: string; analysis: Analysis | null; guide: Guide | null; riskLevel: string }>(
        `/api/incidents/${r.incidentId}/analyze`,
        { method: "POST" }
      );
      setAnalysisState(a.status);
      setAnalysis(a.analysis);
      setGuide(a.guide);
      setRiskLevel(a.riskLevel);
      setStage("analysis");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  async function saveOutcome(outcome: "calmed" | "still_hard" | "worsened" | "not_measured") {
    if (!incidentId) return;
    setBusy(true);
    try {
      await api(`/api/incidents/${incidentId}/outcome`, { method: "POST", json: { userOutcome: outcome, recoverySeconds: recovery } });
      setStage("done");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    clearFile();
    setTrigger(null); setContext(""); setIsNew(null); setSigns([]);
    setIncidentId(null); setAnalysis(null); setGuide(null); setAnalysisState(""); setRiskLevel("unknown"); setRecovery(null);
    setStage("intro");
  }

  // ---------- render ----------
  return (
    <div className="stack">
      <input ref={captureRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0] ?? null); setStage("form"); }} />
      <input ref={galleryRef} type="file" accept="video/*" className="hidden" onChange={(e) => { pickFile(e.target.files?.[0] ?? null); setStage("form"); }} />

      {stage === "intro" && (
        <>
          <div className="card stack">
            <h1 style={{ margin: 0 }}>מה קורה לאיבי?</h1>
            <p className="muted">נעזור להעריך את המצב ולהנחות בבטחה. אם יש סכנה — בטיחות קודם.</p>
          </div>
          <div className="banner warn tiny">
            צלמו רק אם בטוח. אל תתקרבו ואל תגרמו לאיבי לחזור על התנהגות מטרידה. אפשר לעצור ולספק מרחק. אין לעכב טיפול כדי לצלם.
          </div>
          <button className="btn primary big" onClick={() => captureRef.current?.click()}>🎥 צילום וידאו</button>
          <button className="btn" onClick={() => galleryRef.current?.click()}>🖼 בחירה מהגלריה</button>
          <button className="btn ghost" onClick={() => setStage("form")}>בלי סרטון — רק תיאור</button>
        </>
      )}

      {stage === "form" && (
        <>
          <div className="row spread">
            <button className="icon-btn" onClick={reset} aria-label="חזרה">✕</button>
            <span className="muted tiny">מילוי מהיר — הכל אופציונלי חוץ מסימני סיכון</span>
          </div>

          {file && (
            <div className="card stack">
              {fileUrl && <video controls src={fileUrl} style={{ width: "100%", borderRadius: 10, maxHeight: 260 }} />}
              <div className="row">
                <button className="btn ghost" onClick={clearFile}>הסרת הסרטון</button>
                <span className="tiny muted grow">הסרטון נשמר אצלכם בלבד, באחסון פרטי.</span>
              </div>
            </div>
          )}

          <div className="card stack">
            <label>מה קרה מיד לפני?</label>
            <div className="chips">
              {TRIGGER_OPTIONS.map((t) => (
                <button key={t.key} type="button" className={`chip ${trigger === t.key ? "on" : ""}`} onClick={() => setTrigger(t.key)}>{t.label}</button>
              ))}
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <label>תיאור קצר</label>
              <textarea value={context} onChange={(e) => setContext(e.target.value)} placeholder="מה בדיוק קורה?" />
            </div>
            <label>האם זו התנהגות חדשה?</label>
            <div className="row">
              <button type="button" className={`btn ${isNew === true ? "primary" : "ghost"}`} onClick={() => setIsNew(true)}>כן</button>
              <button type="button" className={`btn ${isNew === false ? "primary" : "ghost"}`} onClick={() => setIsNew(false)}>לא</button>
            </div>
          </div>

          <div className="card stack">
            <strong>סימני סיכון שאתם רואים</strong>
            <p className="tiny muted" style={{ margin: 0 }}>סמנו כל מה שרלוונטי — זה קובע אם להפנות לעזרה דחופה.</p>
            <div className="chips">
              {RISK_SIGNS.map((s) => (
                <button key={s.key} type="button" className={`chip ${signs.includes(s.key) ? "on" : ""}`} onClick={() => toggleSign(s.key)}>{s.label}</button>
              ))}
            </div>
          </div>

          {err && <p className="err">{err}</p>}
          <button className="btn primary big" disabled={busy} onClick={submit}>
            {busy ? <span className="spinner" /> : "המשך"}
          </button>
        </>
      )}

      {stage === "vet" && guide && (
        <>
          <div className="banner danger stack">
            <h2 style={{ margin: 0 }}>🚨 {guide.title}</h2>
            {guide.body.map((b, i) => <p key={i} style={{ margin: 0 }}>{b}</p>)}
          </div>
          <div className="card stack">
            <p className="muted tiny">אירוע זה סומן כחירום אפשרי ולכן לא הועבר לניתוח אימון. אפשר לשמור את התיעוד להמשך.</p>
            <OutcomeButtons busy={busy} recovery={recovery} setRecovery={setRecovery} onSave={saveOutcome} />
          </div>
        </>
      )}

      {stage === "analysis" && (
        <>
          <div className="row wrap" style={{ gap: 6 }}>
            <RiskBadge level={riskLevel} />
            {analysisState === "ready" && <span className="badge info">הערכה בלבד</span>}
            {analysisState === "unavailable" && <span className="badge info">AI לא מוגדר — מדריך בטיחות</span>}
            {analysisState === "error" && <span className="badge caution">AI לא זמין כעת — מדריך בטיחות</span>}
          </div>

          {analysis ? (
            <>
              <Section title="מה רואים/שומעים בפועל" items={analysis.observations} />
              {analysis.hypotheses.length > 0 && (
                <div className="card stack">
                  <strong>מה זה עשוי להיות</strong>
                  {analysis.hypotheses.map((h, i) => (
                    <p key={i} className="tiny" style={{ margin: 0 }}>• {h.text} <span className="muted">(ודאות: {certaintyHe(h.certainty)})</span></p>
                  ))}
                </div>
              )}
              <Section title="מה לעשות עכשיו" items={analysis.do_now} tone="sage" />
              <Section title="מה לא לעשות" items={analysis.do_not} tone="warn" />
              {analysis.when_to_escalate && (
                <div className="banner warn"><strong>מתי לפנות לעזרה:</strong> {analysis.when_to_escalate}</div>
              )}
              {analysis.limitations.length > 0 && (
                <p className="tiny muted">מגבלות: {analysis.limitations.join(" ")}</p>
              )}
            </>
          ) : guide ? (
            <div className="card stack">
              <strong>{guide.title}</strong>
              {guide.body.map((b, i) => <p key={i} className="tiny" style={{ margin: 0 }}>• {b}</p>)}
              <p className="tiny muted">הערכה כללית, לא ניתוח של הסרטון/הקול.</p>
            </div>
          ) : null}

          <div className="card stack">
            <strong>איך זה הסתיים?</strong>
            <OutcomeButtons busy={busy} recovery={recovery} setRecovery={setRecovery} onSave={saveOutcome} />
          </div>
          {err && <p className="err">{err}</p>}
        </>
      )}

      {stage === "done" && (
        <div className="stack">
          <div className="card sage center stack">
            <div style={{ fontSize: "2.2rem" }}>✓</div>
            <h2 style={{ margin: 0 }}>האירוע תועד</h2>
            <p className="muted">תוכלו לראות אותו בציר הזמן במסך ההתקדמות.</p>
          </div>
          <button className="btn primary" onClick={reset}>סיום</button>
        </div>
      )}
    </div>
  );
}

function Section({ title, items, tone }: { title: string; items: string[]; tone?: "sage" | "warn" }) {
  if (!items?.length) return null;
  return (
    <div className={`card stack ${tone === "sage" ? "sage" : ""}`}>
      <strong>{title}</strong>
      <ol className="tiny" style={{ margin: 0, paddingInlineStart: 18 }}>
        {items.map((it, i) => <li key={i}>{it}</li>)}
      </ol>
    </div>
  );
}

function OutcomeButtons({ busy, recovery, setRecovery, onSave }: { busy: boolean; recovery: number | null; setRecovery: (n: number | null) => void; onSave: (o: "calmed" | "still_hard" | "worsened" | "not_measured") => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <div className="stack">
      <div className="btn-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        {(["calmed", "still_hard", "worsened", "not_measured"] as const).map((o) => (
          <button key={o} className={`btn ${chosen === o ? "primary" : "ghost"}`} onClick={() => setChosen(o)}>{INCIDENT_OUTCOME_LABELS[o]}</button>
        ))}
      </div>
      <div className="field">
        <label>זמן התאוששות משוער בשניות (אופציונלי)</label>
        <input type="number" min={0} value={recovery ?? ""} onChange={(e) => setRecovery(e.target.value ? Number(e.target.value) : null)} />
      </div>
      <button className="btn primary big" disabled={busy || !chosen} onClick={() => chosen && onSave(chosen as any)}>
        {busy ? <span className="spinner" /> : "שמירת האירוע"}
      </button>
    </div>
  );
}

function RiskBadge({ level }: { level: string }) {
  const map: Record<string, { cls: string; label: string }> = {
    urgent: { cls: "urgent", label: "דחוף" },
    caution: { cls: "caution", label: "זהירות" },
    routine: { cls: "ok", label: "שגרתי" },
    unknown: { cls: "info", label: "לא ודאי" },
  };
  const m = map[level] ?? map.unknown;
  return <span className={`badge ${m.cls}`}>רמת סיכון: {m.label}</span>;
}

function certaintyHe(c: string): string {
  return { low: "נמוכה", medium: "בינונית", high: "גבוהה", insufficient: "לא מספיק מידע" }[c] ?? c;
}
