import { prisma } from "./db";
import { localDate, daysAgo } from "./time";
import { parseJson } from "./json";
import { TrackKey } from "./catalog";
import {
  buildDailyPlan,
  decideLevelForGoal,
  AttemptSignal,
  DistressSignal,
  PlanProposal,
  RULE_VERSION,
} from "./plan-engine";

// Gather evidence (recorded outcomes + distress) for the engine. Uses the
// user-tapped exercise outcomes and documented incidents, last 14 days.
export async function gatherSignals(dogId: string, timezone: string) {
  const since = daysAgo(14, timezone);

  const attempts = await prisma.exerciseAttempt.findMany({
    where: {
      planItem: { isNot: null },
      session: { dogId, localDate: { gte: since } },
    },
    include: { planItem: { include: { exercise: true } }, session: true },
    orderBy: { createdAt: "asc" },
  });

  const signals: AttemptSignal[] = attempts
    .filter((a) => a.planItem?.exercise)
    .map((a) => ({
      category: a.planItem!.exercise.category as TrackKey,
      slug: a.planItem!.exercise.slug,
      level: a.planItem!.level,
      outcome: a.outcome as AttemptSignal["outcome"],
      difficulty: a.difficulty,
      localDate: a.session.localDate,
    }));

  const recentIncidents = await prisma.incident.findMany({
    where: { dogId, localDate: { gte: daysAgo(2, timezone) } },
    orderBy: { createdAt: "desc" },
  });
  const distress: DistressSignal[] = recentIncidents.map((i) => ({
    localDate: i.localDate,
    riskLevel: i.riskLevel as DistressSignal["riskLevel"],
    outcome: (i.userOutcome as DistressSignal["outcome"]) ?? null,
  }));

  return { signals, distress, hasHistory: attempts.length > 0 };
}

// Get or create today's plan for a dog. Idempotent per (dogId, date).
export async function ensureDailyPlan(dogId: string, timezone: string, forDate?: string) {
  const date = forDate ?? localDate(timezone);

  const existing = await prisma.dailyPlan.findUnique({
    where: { dogId_localDate: { dogId, localDate: date } },
    include: { planItems: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
  });
  if (existing) return existing;

  const dog = await prisma.dog.findUnique({ where: { id: dogId } });
  if (!dog) throw new Error("dog not found");

  const activeGoals = parseJson<TrackKey[]>(dog.goals, ["settle", "arousal"]);
  const { signals, distress, hasHistory } = await gatherSignals(dogId, timezone);

  const proposal: PlanProposal = buildDailyPlan({ activeGoals, signals, distress, hasHistory });

  // Persist the plan + items, and record the recommendation (source + rationale).
  const created = await prisma.dailyPlan.create({
    data: {
      dogId,
      localDate: date,
      goal: proposal.goal,
      rationale: proposal.rationale,
      ruleVersion: RULE_VERSION,
      planItems: {
        create: proposal.items.map((it, idx) => ({
          orderIndex: idx,
          level: it.level,
          suggestedMinutes: it.suggestedMinutes,
          exercise: { connect: { slug: it.slug } },
        })),
      },
    },
    include: { planItems: { include: { exercise: true }, orderBy: { orderIndex: "asc" } } },
  });

  await prisma.planRecommendation.create({
    data: {
      dogId,
      householdId: dog.householdId,
      forLocalDate: date,
      proposalJson: JSON.stringify(proposal),
      rationale: proposal.rationale,
      sourceEventIds: JSON.stringify(signals.map((s) => `${s.slug}@${s.localDate}`)),
      ruleVersion: RULE_VERSION,
      accepted: true, // auto-generated default plan is accepted; user may change goal/level
      decidedAt: new Date(),
    },
  });

  return created;
}

// Safe-level cap per category (for validating AI recommendations server-side).
export function safeLevelsFromSignals(signals: AttemptSignal[], distress: DistressSignal[]) {
  const caps: Partial<Record<TrackKey, number>> = {};
  const cats = new Set(signals.map((s) => s.category));
  for (const cat of cats) {
    const { level } = decideLevelForGoal(cat, signals, distress);
    caps[cat] = level;
  }
  return caps;
}
