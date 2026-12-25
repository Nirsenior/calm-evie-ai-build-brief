import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { parseJson } from "@/lib/json";
import { localDate, daysAgo, timeStamp } from "@/lib/time";
import { catalogBySlug } from "@/lib/catalog";

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

export const GET = handler(async (req) => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("אין פרופיל כלבה", 404);

  const url = new URL(req.url);
  const range = url.searchParams.get("range") || "week";
  const days = range === "today" ? 0 : range === "30" ? 29 : 6;
  const since = daysAgo(days, user.timezone);
  const today = localDate(user.timezone);

  const sessions = await prisma.trainingSession.findMany({
    where: { dogId: dog.id, localDate: { gte: since } },
    include: { attempts: { include: { planItem: { include: { exercise: true } } } }, summary: true },
    orderBy: { startedAt: "desc" },
  });

  const incidents = await prisma.incident.findMany({
    where: { dogId: dog.id, localDate: { gte: since } },
    orderBy: { createdAt: "desc" },
  });

  const memberNames = new Map(
    (
      await prisma.membership.findMany({
        where: { householdId: user.householdId },
        include: { user: { select: { id: true, displayName: true } } },
      })
    ).map((m) => [m.user.id, m.user.displayName])
  );

  // --- Persistence: completed sessions ---
  const completedSessions = sessions.filter((s) => s.endedAt).length;

  // --- Calm duration where measured ---
  const calmValues = sessions
    .flatMap((s) => s.attempts)
    .map((a) => a.calmSeconds)
    .filter((v): v is number => v != null && v > 0);

  // --- Recovery time from incidents where measured ---
  const recoveryValues = incidents.map((i) => i.recoverySeconds).filter((v): v is number => v != null && v > 0);

  // --- Difficulty by exercise ---
  const diffByExercise = new Map<string, { title: string; values: number[] }>();
  for (const s of sessions) {
    for (const a of s.attempts) {
      if (a.difficulty == null || !a.planItem?.exercise) continue;
      const slug = a.planItem.exercise.slug;
      const entry = diffByExercise.get(slug) ?? { title: a.planItem.exercise.title, values: [] };
      entry.values.push(a.difficulty);
      diffByExercise.set(slug, entry);
    }
  }

  // --- Incident breakdown ---
  const triggerCounts: Record<string, number> = {};
  for (const i of incidents) {
    const t = i.trigger || "unknown";
    triggerCounts[t] = (triggerCounts[t] || 0) + 1;
  }

  // --- Insights (evidence-based, with observation counts; no fabricated causality) ---
  const insights: { text: string; observations: number }[] = [];
  const successAttempts = sessions.flatMap((s) => s.attempts).filter((a) => a.outcome === "success");
  const hardAttempts = sessions.flatMap((s) => s.attempts).filter((a) => a.outcome === "hard");
  if (calmValues.length >= 2) {
    insights.push({ text: `נמדדו רגעי רגיעה ב-${calmValues.length} ניסיונות (חציון ${median(calmValues)} שנ').`, observations: calmValues.length });
  }
  if (successAttempts.length) {
    insights.push({ text: `${successAttempts.length} ניסיונות סומנו כהצלחה בטווח שנבחר.`, observations: successAttempts.length });
  }
  if (hardAttempts.length) {
    insights.push({ text: `${hardAttempts.length} ניסיונות סומנו כקשים — התוכנית הפחיתה דרישה בהתאם.`, observations: hardAttempts.length });
  }
  const notEnough = insights.length === 0;

  // --- Timeline (filterable client-side) ---
  type TimelineEntry = { kind: string; at: Date; localDate: string; title: string; by: string | null; detail?: string; refId: string };
  const timeline: TimelineEntry[] = [];
  for (const s of sessions) {
    const done = s.attempts.filter((a) => a.outcome !== "stopped").length;
    timeline.push({
      kind: "training",
      at: s.startedAt,
      localDate: s.localDate,
      title: `אימון · ${done}/${s.attempts.length} תרגילים`,
      by: memberNames.get(s.userId) ?? null,
      refId: s.id,
    });
    if (s.summary?.status === "approved") {
      const appr = parseJson<{ reported_outcome?: string }>(s.summary.approvedJson, {});
      timeline.push({
        kind: "summary",
        at: s.summary.approvedAt ?? s.startedAt,
        localDate: s.localDate,
        title: `סיכום מאושר${appr.reported_outcome ? ` · ${appr.reported_outcome}` : ""}`,
        by: s.summary.approvedBy ? memberNames.get(s.summary.approvedBy) ?? null : null,
        refId: s.summary.id,
      });
    }
  }
  for (const i of incidents) {
    timeline.push({
      kind: "sos",
      at: i.createdAt,
      localDate: i.localDate,
      title: `SOS · ${i.trigger ?? "ללא טריגר ידוע"}${i.userOutcome ? ` · ${i.userOutcome}` : ""}`,
      by: memberNames.get(i.userId) ?? null,
      detail: i.context ?? undefined,
      refId: i.id,
    });
  }
  timeline.sort((a, b) => b.at.getTime() - a.at.getTime());

  return ok({
    range,
    since,
    today,
    persistence: { completedSessions, totalSessions: sessions.length },
    calm: { count: calmValues.length, median: median(calmValues), min: calmValues.length ? Math.min(...calmValues) : null, max: calmValues.length ? Math.max(...calmValues) : null },
    recovery: { count: recoveryValues.length, median: median(recoveryValues) },
    difficultyByExercise: Array.from(diffByExercise.entries()).map(([slug, e]) => ({
      slug,
      title: e.title,
      category: catalogBySlug(slug)?.category ?? null,
      median: median(e.values),
      samples: e.values.length,
    })),
    incidents: {
      documentedCount: incidents.length, // documented, not "zero events" when empty
      triggerCounts,
      items: incidents.map((i) => ({
        id: i.id,
        localDate: i.localDate,
        trigger: i.trigger,
        riskLevel: i.riskLevel,
        userOutcome: i.userOutcome,
        recoverySeconds: i.recoverySeconds,
        by: memberNames.get(i.userId) ?? null,
      })),
    },
    insights: { notEnough, items: insights.slice(0, 3) },
    timeline: timeline.map((t) => ({ ...t, atLabel: timeStamp(t.at, user.timezone) })),
  });
});
