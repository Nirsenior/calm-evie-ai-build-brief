import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { ensureDailyPlan } from "@/lib/plan-service";
import { parseJson } from "@/lib/json";
import { localDate } from "@/lib/time";
import { GOAL_LABELS } from "@/lib/catalog";

export const GET = handler(async () => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("עדיין לא הוגדר פרופיל כלבה", 404, { needsOnboarding: true });

  const date = localDate(user.timezone);
  const plan = await ensureDailyPlan(dog.id, user.timezone, date);

  // Resolve completer display names.
  const completerIds = plan.planItems.map((i) => i.completedByUserId).filter(Boolean) as string[];
  const completers = completerIds.length
    ? await prisma.user.findMany({ where: { id: { in: completerIds } }, select: { id: true, displayName: true } })
    : [];
  const nameById = new Map(completers.map((c) => [c.id, c.displayName]));

  // Active (unfinished) session started today by anyone in the household.
  const activeSession = await prisma.trainingSession.findFirst({
    where: { householdId: user.householdId, dogId: dog.id, localDate: date, endedAt: null },
    orderBy: { startedAt: "desc" },
  });
  const activeByName = activeSession
    ? (await prisma.user.findUnique({ where: { id: activeSession.userId }, select: { displayName: true } }))?.displayName
    : null;

  const doneCount = plan.planItems.filter((i) => i.status === "done").length;

  return ok({
    date,
    dog: { id: dog.id, name: dog.name, photoMediaId: dog.photoMediaId },
    goal: plan.goal,
    goalLabel: GOAL_LABELS[plan.goal] ?? plan.goal,
    rationale: plan.rationale,
    progress: { done: doneCount, total: plan.planItems.length },
    activeSession: activeSession
      ? { id: activeSession.id, startedByName: activeByName, startedByMe: activeSession.userId === user.id }
      : null,
    items: plan.planItems.map((it) => ({
      id: it.id,
      exerciseSlug: it.exercise.slug,
      title: it.exercise.title,
      goalOneLine: it.exercise.goalOneLine,
      category: it.exercise.category,
      level: it.level,
      suggestedMinutes: it.suggestedMinutes,
      estMinutes: it.exercise.estMinutes,
      status: it.status,
      lastOutcome: it.lastOutcome,
      completedByName: it.completedByUserId ? nameById.get(it.completedByUserId) ?? null : null,
      completedAt: it.completedAt,
      steps: parseJson<string[]>(it.exercise.steps, []),
      props: parseJson<string[]>(it.exercise.props, []),
      successCriteria: it.exercise.successCriteria,
      stopCriteria: it.exercise.stopCriteria,
      troubleshooting: parseJson<string[]>(it.exercise.troubleshooting, []),
      visualKey: it.exercise.visualKey,
      reviewStatus: it.exercise.reviewStatus,
    })),
  });
});
