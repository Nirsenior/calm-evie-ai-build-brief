"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { OUTCOME_LABELS } from "@/lib/ui-constants";
import { timeStamp } from "@/lib/time";

type Item = {
  id: string;
  title: string;
  goalOneLine: string;
  suggestedMinutes: number;
  status: string;
  lastOutcome: string | null;
  completedByName: string | null;
  completedAt: string | null;
  reviewStatus: string;
};
type Today = {
  date: string;
  goalLabel: string;
  rationale: string;
  progress: { done: number; total: number };
  activeSession: { id: string; startedByName: string | null; startedByMe: boolean } | null;
  items: Item[];
};

export default function TodayPage() {
  const router = useRouter();
  const [data, setData] = useState<Today | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<Today>("/api/today"));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function start(continueId?: string) {
    setBusy(true);
    try {
      const r = await api<{ sessionId: string }>("/api/sessions", {
        method: "POST",
        json: continueId ? { continueSessionId: continueId } : {},
      });
      router.push(`/session/${r.sessionId}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
      setBusy(false);
    }
  }

  async function adjust(mode: "easier" | "rest") {
    setBusy(true);
    try {
      await api("/api/plan/adjust", { method: "POST", json: { mode } });
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (err) return <div className="banner danger">{err}</div>;
  if (!data) return <div className="center" style={{ padding: 40 }}><span className="spinner" /></div>;

  const totalMin = data.items.reduce((s, i) => s + i.suggestedMinutes, 0);
  const allDone = data.progress.done >= data.progress.total && data.progress.total > 0;

  return (
    <div className="stack">
      <div className="banner sage">היום מתמקדים ב{data.goalLabel}</div>

      {data.activeSession && !data.activeSession.startedByMe && (
        <div className="banner info">
          הסשן של היום התחיל אצל {data.activeSession.startedByName ?? "בן/בת הבית"}.{" "}
          <a onClick={() => start(data.activeSession!.id)} style={{ cursor: "pointer", fontWeight: 700 }}>המשך בלחיצה</a>
        </div>
      )}

      <div className="card primary stack">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>הסשן של היום</h2>
          <span className="muted">כ-{totalMin} דקות</span>
        </div>
        <ul style={{ margin: "4px 0 8px", paddingInlineStart: 20 }}>
          {data.items.map((i) => (
            <li key={i.id} style={{ marginBottom: 4, opacity: i.status !== "todo" ? 0.7 : 1 }}>
              {i.status !== "todo" ? "✓ " : ""}{i.title}
            </li>
          ))}
        </ul>
        <button className="btn primary big" style={{ background: "#fff", color: "var(--sage-dark)" }} disabled={busy} onClick={() => start(data.activeSession?.id)}>
          {busy ? <span className="spinner" /> : allDone ? "תרגול חוזר" : "התחילו את הסשן"}
        </button>
      </div>

      <div className="card stack">
        <div className="row spread">
          <strong>התקדמות היום</strong>
          <span className="muted">{data.progress.done}/{data.progress.total}</span>
        </div>
        <div className="bar"><span style={{ width: `${data.progress.total ? (data.progress.done / data.progress.total) * 100 : 0}%` }} /></div>

        <div className="stack" style={{ marginTop: 6 }}>
          {data.items.map((i) => (
            <div key={i.id} className="list-row" style={{ alignItems: "flex-start" }}>
              <div className="grow">
                <div className="row spread">
                  <strong>{i.title}</strong>
                  {i.status === "done" && <span className="badge ok">בוצע</span>}
                  {i.status === "skipped" && <span className="badge info">דילגנו</span>}
                </div>
                <div className="tiny muted">{i.goalOneLine}</div>
                {i.completedByName && (
                  <div className="tiny" style={{ color: "var(--sage-dark)", marginTop: 4 }}>
                    {i.completedByName} {i.lastOutcome ? `· ${OUTCOME_LABELS[i.lastOutcome] ?? ""}` : ""}
                    {i.completedAt ? ` · ${timeStamp(new Date(i.completedAt))}` : ""}
                  </div>
                )}
                {i.reviewStatus !== "reviewed" && <span className="badge review" style={{ marginTop: 6 }}>ממתין לביקורת מקצועית</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card flat stack">
        <p className="muted tiny" style={{ margin: 0 }}>{data.rationale}</p>
        <div className="row">
          <button className="btn ghost" disabled={busy} onClick={() => adjust("easier")}>יום קשה? משהו קל יותר</button>
          <button className="btn ghost" disabled={busy} onClick={() => adjust("rest")}>יום מנוחה</button>
        </div>
      </div>
    </div>
  );
}
