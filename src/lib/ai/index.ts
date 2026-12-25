import { z } from "zod";
import {
  summaryDraftSchema,
  incidentAnalysisSchema,
  recommendationSchema,
  SummaryDraft,
  IncidentAnalysis,
  Recommendation,
} from "./schemas";
import { summarizeInstruction, analyzeInstruction, recommendInstruction } from "./prompt";

export type AiStatus = "ready" | "unavailable" | "error" | "pending";
export type AiResult<T> = {
  status: AiStatus;
  data: T | null;
  modelMeta: { provider: string; model?: string; version?: string } | null;
  message?: string;
};

function cfg() {
  return {
    provider: (process.env.AI_PROVIDER || "none").trim(),
    baseUrl: (process.env.AI_BASE_URL || "").trim().replace(/\/$/, ""),
    apiKey: (process.env.AI_API_KEY || "").trim(),
    textModel: (process.env.AI_TEXT_MODEL || "").trim(),
    transcribeModel: (process.env.AI_TRANSCRIBE_MODEL || "").trim(),
    dailyBudget: parseInt(process.env.AI_DAILY_BUDGET || "200", 10) || 0,
  };
}

export function aiEnabled(): boolean {
  const c = cfg();
  return c.provider !== "none" && !!c.baseUrl && !!c.apiKey;
}

// --- Simple per-household daily budget guard (in-memory; resets on restart) ---
const budgetCounters = new Map<string, { date: string; count: number }>();
function withinBudget(householdId: string): boolean {
  const c = cfg();
  if (!c.dailyBudget) return true;
  const today = new Date().toISOString().slice(0, 10);
  const cur = budgetCounters.get(householdId);
  if (!cur || cur.date !== today) {
    budgetCounters.set(householdId, { date: today, count: 1 });
    return true;
  }
  if (cur.count >= c.dailyBudget) return false;
  cur.count += 1;
  return true;
}

async function chatJson<S extends z.ZodTypeAny>(
  system: string,
  user: string,
  schema: S
): Promise<AiResult<z.infer<S>>> {
  const c = cfg();
  const modelMeta = { provider: c.provider, model: c.textModel };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    let lastErr = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${c.baseUrl}/chat/completions`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${c.apiKey}`,
          },
          body: JSON.stringify({
            model: c.textModel,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            response_format: { type: "json_object" },
            temperature: 0.2,
          }),
        });
        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          if (res.status >= 500) continue; // retry server errors once
          break;
        }
        const body = await res.json();
        const content = body?.choices?.[0]?.message?.content;
        const parsed = schema.safeParse(JSON.parse(content));
        if (!parsed.success) {
          lastErr = "schema validation failed";
          continue;
        }
        return { status: "ready", data: parsed.data, modelMeta };
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e);
      }
    }
    return { status: "error", data: null, modelMeta, message: lastErr };
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------------
// Public adapter surface. Each entry point degrades safely when AI is off.
// ---------------------------------------------------------------------------

export async function summarizeSession(input: {
  householdId: string;
  transcript: string | null;
  outcomes: { title: string; completed: boolean; outcome: string; difficulty: number | null }[];
  context: string;
}): Promise<AiResult<SummaryDraft>> {
  if (!aiEnabled()) return { status: "unavailable", data: null, modelMeta: { provider: "none" } };
  if (!withinBudget(input.householdId))
    return { status: "error", data: null, modelMeta: { provider: cfg().provider }, message: "חריגה מתקציב AI יומי" };
  const user = JSON.stringify({ transcript: input.transcript, outcomes: input.outcomes, context: input.context });
  return chatJson(summarizeInstruction(), user, summaryDraftSchema);
}

export async function analyzeIncident(input: {
  householdId: string;
  context: string;
  availableModalities: string[]; // only modalities actually passed to the model
  transcriptOrDescription: string;
  recentApproved: string[];
}): Promise<AiResult<IncidentAnalysis>> {
  if (!aiEnabled()) return { status: "unavailable", data: null, modelMeta: { provider: "none" } };
  if (!withinBudget(input.householdId))
    return { status: "error", data: null, modelMeta: { provider: cfg().provider }, message: "חריגה מתקציב AI יומי" };
  const user = JSON.stringify({
    context: input.context,
    description: input.transcriptOrDescription,
    recent_approved: input.recentApproved,
    available_modalities: input.availableModalities,
  });
  return chatJson(analyzeInstruction(input.availableModalities), user, incidentAnalysisSchema);
}

export async function recommendNextPlan(input: {
  householdId: string;
  currentPlan: unknown;
  approvedObservations: string[];
  catalogSlugs: string[];
}): Promise<AiResult<Recommendation>> {
  if (!aiEnabled()) return { status: "unavailable", data: null, modelMeta: { provider: "none" } };
  if (!withinBudget(input.householdId))
    return { status: "error", data: null, modelMeta: { provider: cfg().provider }, message: "חריגה מתקציב AI יומי" };
  const user = JSON.stringify({
    current_plan: input.currentPlan,
    approved_observations: input.approvedObservations,
    catalog: input.catalogSlugs,
  });
  return chatJson(recommendInstruction(input.catalogSlugs), user, recommendationSchema);
}

// Transcribe Hebrew audio. Without a transcription provider this returns
// "unavailable" — we never fabricate a transcript (brief §6).
export async function transcribeAudio(
  householdId: string,
  bytes: Buffer,
  mimeType: string
): Promise<AiResult<{ text: string }>> {
  const c = cfg();
  if (!aiEnabled() || !c.transcribeModel)
    return { status: "unavailable", data: null, modelMeta: { provider: "none" } };
  if (!withinBudget(householdId))
    return { status: "error", data: null, modelMeta: { provider: c.provider }, message: "חריגה מתקציב AI יומי" };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const form = new FormData();
    const ext = mimeType.includes("wav") ? "wav" : mimeType.includes("mp4") ? "mp4" : "webm";
    form.append("file", new Blob([new Uint8Array(bytes)], { type: mimeType }), `audio.${ext}`);
    form.append("model", c.transcribeModel);
    form.append("language", "he");
    const res = await fetch(`${c.baseUrl}/audio/transcriptions`, {
      method: "POST",
      signal: controller.signal,
      headers: { authorization: `Bearer ${c.apiKey}` },
      body: form,
    });
    if (!res.ok) return { status: "error", data: null, modelMeta: { provider: c.provider }, message: `HTTP ${res.status}` };
    const body = await res.json();
    const text = typeof body?.text === "string" ? body.text : "";
    if (!text) return { status: "error", data: null, modelMeta: { provider: c.provider }, message: "תמלול ריק" };
    return { status: "ready", data: { text }, modelMeta: { provider: c.provider, model: c.transcribeModel } };
  } catch (e) {
    return {
      status: "error",
      data: null,
      modelMeta: { provider: c.provider },
      message: e instanceof Error ? e.message : String(e),
    };
  } finally {
    clearTimeout(timeout);
  }
}

// Deterministic factual draft derived ONLY from recorded outcomes. Not AI,
// not fabricated — always available so the user has something to approve.
export function buildFactualDraft(outcomes: {
  title: string;
  completed: boolean;
  outcome: string;
  difficulty: number | null;
}[]): SummaryDraft {
  const facts: string[] = [];
  const outcomeLabel: Record<string, string> = {
    success: "הצליח",
    hard: "היה קשה",
    stopped: "נעצר/דולג",
    not_measured: "לא נמדד",
  };
  for (const o of outcomes) {
    const diff = o.difficulty != null ? `, קושי ${o.difficulty}/5` : "";
    facts.push(`${o.title}: ${o.completed ? "בוצע" : "לא בוצע"} — ${outcomeLabel[o.outcome] ?? o.outcome}${diff}`);
  }
  const hard = outcomes.filter((o) => o.outcome === "hard").length;
  const diffs = outcomes.map((o) => o.difficulty).filter((d): d is number => d != null);
  const avgDiff = diffs.length ? Math.round((diffs.reduce((a, b) => a + b, 0) / diffs.length) * 10) / 10 : null;
  return {
    facts_stated: facts,
    reported_outcome: outcomes.length
      ? `${outcomes.filter((o) => o.outcome === "success").length}/${outcomes.length} תרגילים דווחו כהצלחה`
      : null,
    triggers: [],
    what_helped: [],
    difficulty: avgDiff != null ? Math.max(1, Math.min(5, Math.round(avgDiff))) : null,
    measure_if_stated: null,
    suggested_next: hard > 0 ? "שקלו גרסה קלה יותר בפעם הבאה." : null,
    notes_inference: ["טיוטה זו נגזרה מהתוצאות שסומנו בלבד, ללא ניתוח AI."],
  };
}
