import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson, parseJson } from "@/lib/json";
import { analyzeIncident } from "@/lib/ai";
import { STATIC_SAFETY_GUIDE } from "@/lib/safety";
import { IncidentAnalysis } from "@/lib/ai/schemas";

// Analyze an incident. Honest about modalities: the MVP chat model receives the
// user's TEXT description + context only — it does NOT watch the video or hear
// the audio. That limitation is always surfaced; we never claim to have seen or
// heard media (brief §6). When AI is off/failing we return a static safe guide.
export const POST = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;

  const incident = await prisma.incident.findUnique({ where: { id } });
  if (!incident) return fail("אירוע לא נמצא", 404);
  assertHousehold(user, incident.householdId);

  // Urgent incidents are not analyzed — they route to the vet screen.
  if (incident.riskLevel === "urgent") {
    return ok({ status: "unavailable", analysis: null, guide: STATIC_SAFETY_GUIDE.urgent, riskLevel: "urgent" });
  }

  const recent = await prisma.sessionSummary.findMany({
    where: { householdId: user.householdId, status: "approved" },
    orderBy: { approvedAt: "desc" },
    take: 3,
  });
  const recentApproved = recent
    .map((s) => parseJson<{ reported_outcome?: string }>(s.approvedJson, {}).reported_outcome)
    .filter(Boolean) as string[];

  // The model only ever gets text; video/audio are NOT passed to a chat model.
  const availableModalities = ["text"];

  const res = await analyzeIncident({
    householdId: user.householdId,
    context: `טריגר: ${incident.trigger ?? "לא ידוע"}. ${incident.context ?? ""}`,
    availableModalities,
    transcriptOrDescription: incident.context ?? "",
    recentApproved,
  });

  let analysis: IncidentAnalysis | null = res.data;
  let status = res.status;

  if (status === "ready" && analysis) {
    // Enforce in code: never report a modality we didn't send, and keep the
    // code-computed risk floor (model may not LOWER a caution).
    analysis.modalities_used = ["text"];
    const limitationNote =
      incident.mediaId != null
        ? "הסרטון/הקול לא נותחו על ידי המודל. הניתוח מבוסס על התיאור בכתב בלבד."
        : "אין מדיה. הניתוח מבוסס על התיאור בכתב בלבד.";
    if (!analysis.limitations.includes(limitationNote)) analysis.limitations.unshift(limitationNote);
    if (incident.riskLevel === "caution" && analysis.risk_level === "routine") {
      analysis.risk_level = "caution";
    }
    await prisma.incident.update({
      where: { id },
      data: {
        analysisJson: toJson(analysis),
        analysisStatus: "ready",
        riskLevel: analysis.risk_level,
        modelMeta: toJson(res.modelMeta),
      },
    });
    return ok({ status: "ready", analysis, riskLevel: analysis.risk_level });
  }

  // Unavailable or error → static safe guide, clearly marked, nothing fabricated.
  const guide = incident.riskLevel === "caution" ? STATIC_SAFETY_GUIDE.caution : STATIC_SAFETY_GUIDE.general;
  await prisma.incident.update({
    where: { id },
    data: { analysisStatus: status === "error" ? "error" : "unavailable", modelMeta: toJson(res.modelMeta) },
  });
  return ok({
    status: status === "error" ? "error" : "unavailable",
    analysis: null,
    guide,
    riskLevel: incident.riskLevel,
    message: res.message,
  });
});
