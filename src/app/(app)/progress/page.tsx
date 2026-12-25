"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/client";
import { TRIGGER_OPTIONS, INCIDENT_OUTCOME_LABELS } from "@/lib/ui-constants";

type Progress = {
  range: string;
  persistence: { completedSessions: number; totalSessions: number };
  calm: { count: number; median: number | null; min: number | null; max: number | null };
  recovery: { count: number; median: number | null };
  difficultyByExercise: { slug: string; title: string; median: number | null; samples: number }[];
  incidents: { documentedCount: number; triggerCounts: Record<string, number>; items: any[] };
  insights: { notEnough: boolean; items: { text: string; observations: number }[] };
  timeline: { kind: string; localDate: string; title: string; by: string | null; detail?: string; refId: string; atLabel: string }[];
};

const RANGES = [
  { key: "today", label: "היום" },
  { key: "week", label: "7 ימים" },
  { key: "30", label: "30 יום" },
];
const FILTERS = [
  { key: "all", label: "הכל" },
  { key: "training", label: "אימונים" },
  { key: "sos", label: "SOS" },
  { key: "summary", label: "סיכומים" },
];

export default function ProgressPage() {
  const [range, setRange] = useState("week");
  const [filter, setFilter] = useState("all");
  const [data, setData] = useState<Progress | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Progress>(`/api/progress?range=${range}`));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "שגיאה");
    }
  }, [range]);

  useEffect(() => { load(); }, [load]);

  async function del(kind: string, id: string) {
    if (!confirm("למחוק את הרשומה?")) return;
    await api("/api/records", { method: "DELETE", json: { kind, id } });
    load();
  }

  if (err) return <div className="banner danger">{err}</div>;
  if (!data) return <div className="center" style={{ padding: 40 }}><span className="spinner" /></div>;

  const tl = data.timeline.filter((t) => filter === "all" || t.kind === filter);
  const triggerLabel = (k: string) => TRIGGER_OPTIONS.find((t) => t.key === k)?.label ?? k;

  return (
    <div className="stack">
      <div className="btn-grid cols-3">
        {RANGES.map((r) => (
          <button key={r.key} className={`btn ${range === r.key ? "primary" : "ghost"}`} onClick={() => setRange(r.key)}>{r.label}</button>
        ))}
      </div>

      <div className="card stack">
        <strong>התמדה</strong>
        <div className="row spread">
          <span className="muted">סשנים שהושלמו</span>
          <strong style={{ fontSize: "1.3rem" }}>{data.persistence.completedSessions}</strong>
        </div>
        <p className="tiny muted" style={{ margin: 0 }}>מדד התמדה, לא מדד אפקטיביות.</p>
      </div>

      <div className="row" style={{ gap: 12 }}>
        <div className="card grow center">
          <div className="muted tiny">רגיעה מרצון (חציון)</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 700 }}>
            {data.calm.median != null ? `${data.calm.median} שנ'` : "לא נמדד"}
          </div>
          {data.calm.count > 0 && <div className="tiny muted">מתוך {data.calm.count} מדידות</div>}
        </div>
        <div className="card grow center">
          <div className="muted tiny">התאוששות מטריגר</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 700 }}>
            {data.recovery.median != null ? `${data.recovery.median} שנ'` : "לא נמדד"}
          </div>
          {data.recovery.count > 0 && <div className="tiny muted">מתוך {data.recovery.count} מדידות</div>}
        </div>
      </div>

      {data.difficultyByExercise.length > 0 && (
        <div className="card stack">
          <strong>רמת קושי לפי תרגיל</strong>
          {data.difficultyByExercise.map((d) => (
            <div key={d.slug} className="row spread">
              <span className="tiny">{d.title}</span>
              <span className="tiny muted">חציון {d.median}/5 · {d.samples} דיווחים</span>
            </div>
          ))}
        </div>
      )}

      <div className="card stack">
        <div className="row spread">
          <strong>אירועים מתועדים</strong>
          <span className="muted">{data.incidents.documentedCount}</span>
        </div>
        {data.incidents.documentedCount === 0 ? (
          <p className="tiny muted" style={{ margin: 0 }}>לא תועדו אירועים בטווח זה. (אין משמעו שלא היו — פשוט לא נרשם מידע.)</p>
        ) : (
          <div className="chips">
            {Object.entries(data.incidents.triggerCounts).map(([k, v]) => (
              <span key={k} className="badge info">{triggerLabel(k)}: {v}</span>
            ))}
          </div>
        )}
      </div>

      <div className="card stack">
        <strong>מה למדנו</strong>
        {data.insights.notEnough ? (
          <p className="tiny muted" style={{ margin: 0 }}>עדיין אין מספיק נתונים לתובנה. זה בסדר — נמשיך לתעד.</p>
        ) : (
          data.insights.items.map((ins, i) => (
            <p key={i} className="tiny" style={{ margin: 0 }}>• {ins.text} <span className="muted">({ins.observations} תצפיות)</span></p>
          ))
        )}
        <p className="tiny muted" style={{ margin: 0 }}>תובנות מבוססות על הנתונים בלבד, בלי ייחוס סיבתיות.</p>
      </div>

      <div className="card stack">
        <div className="row spread">
          <strong>ציר זמן</strong>
          <a className="tiny" href="/api/export" target="_blank" rel="noreferrer">ייצוא</a>
        </div>
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className={`chip ${filter === f.key ? "on" : ""}`} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>
        {tl.length === 0 ? (
          <p className="tiny muted">אין רשומות בטווח/מסנן זה.</p>
        ) : (
          <div>
            {tl.map((t) => (
              <div key={`${t.kind}-${t.refId}`} className="list-row">
                <span className={`dot ${t.kind}`} />
                <div className="grow">
                  <div className="row spread">
                    <strong className="tiny">{t.title}</strong>
                    <span className="tiny muted">{t.localDate} · {t.atLabel}</span>
                  </div>
                  {t.by && <div className="tiny muted">{t.by}</div>}
                  {t.detail && <div className="tiny">{t.detail}</div>}
                </div>
                {t.kind !== "summary" && (
                  <button className="icon-btn" style={{ minWidth: 36, minHeight: 36 }} onClick={() => del(t.kind, t.refId)} aria-label="מחיקה">🗑</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
