import { z } from "zod";

// Structured outputs. Everything separates OBSERVATION from INFERENCE and marks
// uncertainty. The app validates these server-side; invalid output → error state,
// never a fabricated answer shown as real (brief §6).

export const certaintyEnum = z.enum(["low", "medium", "high", "insufficient"]);

export const summaryDraftSchema = z.object({
  facts_stated: z.array(z.string()).default([]), // things actually said
  reported_outcome: z.string().nullable().default(null),
  triggers: z.array(z.string()).default([]),
  what_helped: z.array(z.string()).default([]),
  difficulty: z.number().int().min(1).max(5).nullable().default(null),
  measure_if_stated: z.string().nullable().default(null),
  suggested_next: z.string().nullable().default(null),
  notes_inference: z.array(z.string()).default([]), // clearly marked inferences
});
export type SummaryDraft = z.infer<typeof summaryDraftSchema>;

export const incidentAnalysisSchema = z.object({
  modalities_used: z.array(z.enum(["video", "frames", "audio", "text"])).default(["text"]),
  observations: z.array(z.string()).default([]), // what is actually seen/heard
  hypotheses: z
    .array(z.object({ text: z.string(), certainty: certaintyEnum }))
    .max(3)
    .default([]),
  do_now: z.array(z.string()).max(3).default([]), // safe actions, no punishment
  do_not: z.array(z.string()).default([]),
  when_to_escalate: z.string().default(""),
  risk_level: z.enum(["unknown", "routine", "caution", "urgent"]).default("unknown"),
  limitations: z.array(z.string()).default([]), // e.g. "no audio available"
});
export type IncidentAnalysis = z.infer<typeof incidentAnalysisSchema>;

export const recommendationSchema = z.object({
  ranked_slugs: z.array(z.string()).min(1),
  level_by_slug: z.record(z.string(), z.number().int()).default({}),
  minutes_by_slug: z.record(z.string(), z.number().int()).default({}),
  reason: z.string().default(""),
});
export type Recommendation = z.infer<typeof recommendationSchema>;
