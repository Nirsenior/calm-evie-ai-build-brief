import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson, parseJson } from "@/lib/json";
import { buildFactualDraft, summarizeSession, transcribeAudio } from "@/lib/ai";
import { readMedia } from "@/lib/media";

const schema = z.object({
  audioMediaId: z.string().nullable().optional(),
  text: z.string().max(4000).nullable().optional(),
});

// Create/refresh a reviewable summary DRAFT for a session.
// - A deterministic factual draft (from recorded outcomes) is ALWAYS produced.
// - Hebrew transcription + AI enrichment are attempted only if a provider is set.
// - Metrics are NOT updated here — only on approval (brief §4D).
export const POST = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const body = schema.parse(await req.json().catch(() => ({})));

  const session = await prisma.trainingSession.findUnique({
    where: { id },
    include: { attempts: { include: { planItem: { include: { exercise: true } } } } },
  });
  if (!session) return fail("סשן לא נמצא", 404);
  assertHousehold(user, session.householdId);

  const outcomes = session.attempts.map((a) => ({
    title: a.planItem?.exercise.title ?? "תרגיל",
    completed: a.completed,
    outcome: a.outcome,
    difficulty: a.difficulty,
  }));

  // Transcript: explicit text wins; else transcribe audio if possible.
  let transcript: string | null = body.text?.trim() || null;
  let transcribeStatus = "none";
  let audioMediaId = body.audioMediaId ?? null;

  if (!transcript && audioMediaId) {
    const asset = await prisma.mediaAsset.findUnique({ where: { id: audioMediaId } });
    if (asset && asset.householdId === user.householdId) {
      const bytes = await readMedia(asset.storageKey);
      const res = await transcribeAudio(user.householdId, bytes, asset.mimeType);
      transcribeStatus = res.status;
      if (res.status === "ready" && res.data) transcript = res.data.text;
      await prisma.mediaAsset.update({
        where: { id: audioMediaId },
        data: { processingStatus: res.status === "ready" ? "processed" : "stored" },
      });
    }
  }

  // Factual draft is always available. AI enriches when configured.
  let draft = buildFactualDraft(outcomes);
  let status = "draft";
  let modelMeta: unknown = { provider: "none" };

  const ai = await summarizeSession({
    householdId: user.householdId,
    transcript,
    outcomes,
    context: `יעד היום, סשן ${session.localDate}`,
  });
  if (ai.status === "ready" && ai.data) {
    draft = ai.data;
    modelMeta = ai.modelMeta;
  } else if (ai.status === "error") {
    status = "draft"; // keep the factual draft; mark that AI errored
    modelMeta = { provider: ai.modelMeta?.provider, error: ai.message };
  }

  const summary = await prisma.sessionSummary.upsert({
    where: { sessionId: id },
    update: {
      transcript,
      audioMediaId,
      draftJson: toJson(draft),
      modelMeta: toJson(modelMeta),
      status,
    },
    create: {
      sessionId: id,
      householdId: user.householdId,
      transcript,
      audioMediaId,
      draftJson: toJson(draft),
      modelMeta: toJson(modelMeta),
      status,
    },
  });

  return ok({
    summaryId: summary.id,
    draft,
    transcript,
    transcribeStatus,
    aiStatus: ai.status,
    hasTranscript: !!transcript,
  });
});

// Fetch current summary for a session.
export const GET = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const session = await prisma.trainingSession.findUnique({ where: { id } });
  if (!session) return fail("סשן לא נמצא", 404);
  assertHousehold(user, session.householdId);

  const summary = await prisma.sessionSummary.findUnique({ where: { sessionId: id } });
  if (!summary) return ok({ summary: null });
  return ok({
    summary: {
      id: summary.id,
      status: summary.status,
      transcript: summary.transcript,
      draft: parseJson(summary.draftJson, null),
      approved: parseJson(summary.approvedJson, null),
    },
  });
});
