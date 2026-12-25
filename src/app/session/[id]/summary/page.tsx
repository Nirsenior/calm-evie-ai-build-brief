"use client";

import { useEffect, useRef, useState, use } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

type Draft = {
  facts_stated: string[];
  reported_outcome: string | null;
  triggers: string[];
  what_helped: string[];
  difficulty: number | null;
  measure_if_stated: string | null;
  suggested_next: string | null;
  notes_inference: string[];
};

type Stage = "ask" | "processing" | "review" | "done";

export default function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: sessionId } = use(params);
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("ask");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  // recording
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // result
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<string>("");
  const [transcribeStatus, setTranscribeStatus] = useState<string>("");

  useEffect(() => {
    let t: ReturnType<typeof setInterval>;
    if (recording) {
      t = setInterval(() => {
        setElapsed((s) => {
          if (s + 1 >= 60) stopRecording(); // cap 60s
          return s + 1;
        });
      }, 1000);
    }
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  async function startRecording() {
    setErr("");
    setMicError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      mr.onstop = () => {
        const b = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        setBlob(b);
        setBlobUrl(URL.createObjectURL(b));
        streamRef.current?.getTracks().forEach((tr) => tr.stop());
      };
      mediaRef.current = mr;
      mr.start();
      setElapsed(0);
      setRecording(true);
    } catch {
      setMicError(true); // no mic / permission denied → text fallback
    }
  }

  function stopRecording() {
    if (mediaRef.current && mediaRef.current.state !== "inactive") mediaRef.current.stop();
    setRecording(false);
  }

  function resetRecording() {
    setBlob(null);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl(null);
    setElapsed(0);
  }

  async function submit(opts: { withAudio: boolean; withText: boolean }) {
    setStage("processing");
    setErr("");
    try {
      let audioMediaId: string | null = null;
      if (opts.withAudio && blob) {
        const form = new FormData();
        const ext = (blob.type.includes("mp4") ? "mp4" : "webm");
        form.append("file", blob, `summary.${ext}`);
        form.append("purpose", "summary_audio");
        form.append("durationSec", String(elapsed));
        const up = await api<{ mediaId: string }>("/api/media", { method: "POST", body: form });
        audioMediaId = up.mediaId;
      }
      const r = await api<{ summaryId: string; draft: Draft; transcript: string | null; aiStatus: string; transcribeStatus: string }>(
        `/api/sessions/${sessionId}/summary`,
        { method: "POST", json: { audioMediaId, text: opts.withText ? note : null } }
      );
      setSummaryId(r.summaryId);
      setDraft(r.draft);
      setTranscript(r.transcript);
      setAiStatus(r.aiStatus);
      setTranscribeStatus(r.transcribeStatus);
      setStage("review");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
      setStage("ask");
    }
  }

  async function approve() {
    if (!summaryId || !draft) return;
    try {
      await api(`/api/summary/${summaryId}/approve`, { method: "POST", json: { action: "approve", approvedJson: draft } });
      setStage("done");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    }
  }

  function toTodayLater() {
    router.push("/today");
    router.refresh();
  }

  // ---------- render ----------
  if (stage === "processing") {
    return <div className="screen center stack"><span className="spinner" /><p className="muted">מעבד את הסיכום…</p></div>;
  }

  if (stage === "done") {
    return (
      <div className="screen stack">
        <div className="card sage center stack">
          <div style={{ fontSize: "2.4rem" }}>✓</div>
          <h2 style={{ margin: 0 }}>הסיכום נשמר</h2>
          <p className="muted">התוכנית תתעדכן בהתאם למה שדווח ואושר.</p>
        </div>
        <button className="btn primary big" onClick={toTodayLater}>חזרה למסך היום</button>
      </div>
    );
  }

  if (stage === "review" && draft) {
    return (
      <div className="screen stack">
        <h1>אישור הסיכום</h1>
        <div className="row wrap" style={{ gap: 6 }}>
          {aiStatus === "unavailable" && <span className="badge info">טיוטה מהתוצאות (ללא AI)</span>}
          {aiStatus === "ready" && <span className="badge ok">נוסח בעזרת AI — הערכה בלבד</span>}
          {aiStatus === "error" && <span className="badge caution">AI לא זמין כעת — טיוטה מהתוצאות</span>}
          {transcribeStatus === "unavailable" && <span className="badge info">ללא תמלול</span>}
        </div>

        {transcript && (
          <div className="card flat">
            <strong className="tiny">מה שנאמר (תמלול)</strong>
            <p className="tiny" style={{ margin: "4px 0 0" }}>{transcript}</p>
          </div>
        )}

        <div className="card stack">
          <div className="field">
            <label>תוצאה שדווחה</label>
            <input type="text" value={draft.reported_outcome ?? ""} onChange={(e) => setDraft({ ...draft, reported_outcome: e.target.value || null })} />
          </div>
          <div className="field">
            <label>טריגרים (מופרדים בפסיק)</label>
            <input type="text" value={draft.triggers.join(", ")} onChange={(e) => setDraft({ ...draft, triggers: splitList(e.target.value) })} />
          </div>
          <div className="field">
            <label>מה עזר (מופרד בפסיק)</label>
            <input type="text" value={draft.what_helped.join(", ")} onChange={(e) => setDraft({ ...draft, what_helped: splitList(e.target.value) })} />
          </div>
          <div className="field">
            <label>רמת קושי כללית (1-5, אופציונלי)</label>
            <input type="number" min={1} max={5} value={draft.difficulty ?? ""} onChange={(e) => setDraft({ ...draft, difficulty: e.target.value ? Number(e.target.value) : null })} />
          </div>
          <div className="field">
            <label>הצעה לפעם הבאה</label>
            <input type="text" value={draft.suggested_next ?? ""} onChange={(e) => setDraft({ ...draft, suggested_next: e.target.value || null })} />
          </div>

          {draft.facts_stated.length > 0 && (
            <div className="card flat">
              <strong className="tiny">עובדות מהתרגול (מהתוצאות שסומנו)</strong>
              <ul className="tiny" style={{ margin: "4px 0 0", paddingInlineStart: 18 }}>
                {draft.facts_stated.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}
          {draft.notes_inference.length > 0 && (
            <p className="tiny muted">הסקה: {draft.notes_inference.join(" ")}</p>
          )}
        </div>

        <div className="banner info tiny">מדדים מתעדכנים רק לאחר אישור. אפשר לתקן כל שדה לפני השמירה.</div>
        {err && <p className="err">{err}</p>}
        <button className="btn primary big" onClick={approve}>שמירה ואישור</button>
        <button className="btn ghost" onClick={async () => { if (summaryId) await api(`/api/summary/${summaryId}/approve`, { method: "POST", json: { action: "reject" } }); toTodayLater(); }}>
          דחייה (לא לשמור מדדים)
        </button>
      </div>
    );
  }

  // stage === "ask"
  return (
    <div className="screen stack">
      <div className="row spread">
        <button className="icon-btn" onClick={toTodayLater} aria-label="דילוג">✕</button>
        <span className="muted tiny">אפשר לדלג — הסשן נשמר גם בלי סיכום</span>
      </div>
      <h1 className="center">איך הלך?</h1>
      <p className="muted center">ספרו במילים שלכם 10–60 שניות, או כתבו — כרצונכם.</p>

      {!micError && (
        <div className="center stack" style={{ alignItems: "center" }}>
          {!blob ? (
            <>
              <button className={`mic-btn ${recording ? "rec" : ""}`} onClick={recording ? stopRecording : startRecording} aria-label={recording ? "עצירת הקלטה" : "הקלטה"}>
                {recording ? "⏹" : "🎙"}
              </button>
              <p className="muted">{recording ? `מקליט… ${elapsed}s (עד 60)` : "לחצו כדי להקליט"}</p>
            </>
          ) : (
            <div className="card stack" style={{ width: "100%" }}>
              {blobUrl && <audio controls src={blobUrl} style={{ width: "100%" }} />}
              <div className="row">
                <button className="btn ghost" onClick={resetRecording}>הקלטה מחדש</button>
                <button className="btn primary" onClick={() => submit({ withAudio: true, withText: false })}>שליחה</button>
              </div>
            </div>
          )}
        </div>
      )}

      {micError && <div className="banner warn">אין גישה למיקרופון במכשיר זה. אפשר לכתוב במקום.</div>}

      <div className="divider" />
      <div className="field">
        <label>או כתבו קצר (אופציונלי)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="למשל: נרגעה אחרי כמה דקות ליד המיטה." />
      </div>
      <button className="btn primary" disabled={!note.trim()} onClick={() => submit({ withAudio: false, withText: true })}>שליחת טקסט</button>
      <button className="btn ghost" onClick={() => submit({ withAudio: false, withText: false })}>דילוג — צרו טיוטה מהתוצאות בלבד</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function splitList(v: string): string[] {
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}
