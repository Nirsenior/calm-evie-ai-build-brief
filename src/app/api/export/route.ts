import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler } from "@/lib/http";

// Export all household records as JSON (brief §4F, §8 — user can export).
export const GET = handler(async () => {
  const user = await requireHousehold();
  const hid = user.householdId;

  const [household, dogs, sessions, incidents, summaries, plans, recs] = await Promise.all([
    prisma.household.findUnique({ where: { id: hid } }),
    prisma.dog.findMany({ where: { householdId: hid } }),
    prisma.trainingSession.findMany({ where: { householdId: hid }, include: { attempts: true } }),
    prisma.incident.findMany({ where: { householdId: hid } }),
    prisma.sessionSummary.findMany({ where: { householdId: hid } }),
    prisma.dailyPlan.findMany({ where: { dog: { householdId: hid } }, include: { planItems: true } }),
    prisma.planRecommendation.findMany({ where: { householdId: hid } }),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    household: { id: household?.id, name: household?.name, timezone: household?.timezone, isDemo: household?.isDemo },
    dogs,
    plans,
    sessions,
    summaries: summaries.map((s) => ({ ...s, modelMeta: s.modelMeta })),
    incidents,
    recommendations: recs,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="calm-evie-export.json"`,
    },
  });
});
