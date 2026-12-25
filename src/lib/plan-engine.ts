// Training-plan engine (brief §5). Pure, testable decision logic.
// Safety decisions and difficulty caps are enforced HERE, in code, regardless
// of any AI suggestion. AI may only propose ordering/selection from the catalog.

import { CATALOG, CatalogExercise, TrackKey, GOAL_LABELS } from "./catalog";

export const RULE_VERSION = "v1";
export const DAILY_MINUTE_BUDGET = 10;

export type Outcome = "success" | "hard" | "stopped" | "not_measured";

// A single piece of evidence from an approved outcome.
export type AttemptSignal = {
  category: TrackKey;
  slug: string;
  level: number;
  outcome: Outcome;
  difficulty: number | null; // 1 (easy) .. 5 (hard)
  localDate: string; // YYYY-MM-DD
};

export type DistressSignal = {
  localDate: string;
  riskLevel: "unknown" | "routine" | "caution" | "urgent";
  outcome?: "calmed" | "still_hard" | "worsened" | "not_measured" | null;
};

export type LevelDecision = {
  level: number;
  reason: string;
  changed: "up" | "down" | "hold" | "baseline";
};

function catalogForCategory(cat: TrackKey): CatalogExercise[] {
  return CATALOG.filter((e) => e.category === cat).sort((a, b) => a.level - b.level);
}

function maxLevelForCategory(cat: TrackKey): number {
  return catalogForCategory(cat).reduce((m, e) => Math.max(m, e.level), 1);
}

// Decide the working level for one goal from recent approved signals.
// Core defaults (brief §5): establish a baseline early; only raise after >=2
// consecutive low-difficulty successes; never auto-raise after "hard"; hold
// when info is missing; prioritize safety (no raise) if recent distress.
export function decideLevelForGoal(
  category: TrackKey,
  signals: AttemptSignal[],
  distress: DistressSignal[] = []
): LevelDecision {
  const maxLevel = maxLevelForCategory(category);
  const relevant = signals
    .filter((s) => s.category === category)
    .sort((a, b) => (a.localDate < b.localDate ? -1 : 1));

  // Baseline: no history yet → start easy.
  if (relevant.length === 0) {
    return { level: 1, reason: "יום ראשון במסלול — מתחילים ברמה קלה לקביעת בסיס.", changed: "baseline" };
  }

  const currentLevel = Math.max(
    1,
    ...relevant.filter((s) => s.outcome === "success").map((s) => s.level),
    relevant[relevant.length - 1].level
  );

  // Recent distress (last 2 days) → keep safety, do not raise.
  const recentDistress = distress.some(
    (d) => (d.riskLevel === "urgent" || d.riskLevel === "caution" || d.outcome === "worsened")
  );
  if (recentDistress) {
    return {
      level: Math.max(1, currentLevel - 1),
      reason: "היה אירוע מאתגר לאחרונה — ממקדים בבטיחות ומרחק, בלי להעלות דרישה.",
      changed: "down",
    };
  }

  const last = relevant[relevant.length - 1];

  // Hard/stopped most recently → reduce demand, don't raise.
  if (last.outcome === "hard" || last.outcome === "stopped") {
    return {
      level: Math.max(1, currentLevel - 1),
      reason: "הפעם האחרונה הייתה קשה — מפחיתים דרישה/גירוי ומציעים גרסה קלה יותר.",
      changed: "down",
    };
  }

  // Not measured / unknown → hold.
  if (last.outcome === "not_measured") {
    return { level: currentLevel, reason: "חסר מידע מהפעם האחרונה — נשארים באותה רמה.", changed: "hold" };
  }

  // Two consecutive low-difficulty successes → one small step up.
  const lastTwo = relevant.slice(-2);
  const twoGoodInARow =
    lastTwo.length === 2 &&
    lastTwo.every((s) => s.outcome === "success" && (s.difficulty == null || s.difficulty <= 2));
  if (twoGoodInARow && currentLevel < maxLevel) {
    return {
      level: currentLevel + 1,
      reason: "שני סשנים רצופים קלים ומוצלחים — מעלים צעד קטן אחד בלבד.",
      changed: "up",
    };
  }

  return { level: currentLevel, reason: "ממשיכים באותה רמה ומבססים הצלחה.", changed: "hold" };
}

export type PlanProposalItem = {
  slug: string;
  category: TrackKey;
  level: number;
  suggestedMinutes: number;
  levelDecision: LevelDecision;
};

export type PlanProposal = {
  goal: string;
  items: PlanProposalItem[];
  rationale: string;
  ruleVersion: string;
};

function pickExerciseAtOrBelow(cat: TrackKey, level: number): CatalogExercise | undefined {
  const list = catalogForCategory(cat);
  // Prefer the exact level, else the closest at or below, else the easiest.
  return (
    list.find((e) => e.level === level) ||
    [...list].reverse().find((e) => e.level <= level) ||
    list[0]
  );
}

// Build a daily plan proposal from active goals + evidence. 2–3 items,
// ~DAILY_MINUTE_BUDGET total. Only approved signals should be passed in.
export function buildDailyPlan(args: {
  activeGoals: TrackKey[];
  signals: AttemptSignal[];
  distress?: DistressSignal[];
  hasHistory: boolean;
}): PlanProposal {
  const { signals, distress = [] } = args;
  const goals = (args.activeGoals.length ? args.activeGoals : (["settle", "arousal"] as TrackKey[])).slice(0, 2);

  const items: PlanProposalItem[] = [];
  const reasons: string[] = [];
  let budget = DAILY_MINUTE_BUDGET;

  for (const goal of goals) {
    const decision = decideLevelForGoal(goal, signals, distress);
    const ex = pickExerciseAtOrBelow(goal, decision.level);
    if (!ex) continue;
    const minutes = Math.min(ex.estMinutes, Math.max(3, budget));
    items.push({ slug: ex.slug, category: goal, level: ex.level, suggestedMinutes: minutes, levelDecision: decision });
    reasons.push(`${GOAL_LABELS[goal] ?? goal}: ${decision.reason}`);
    budget -= minutes;
  }

  // Fill to at least 2 items with a calm activity if budget remains.
  if (items.length < 2 && budget >= 3) {
    const calm = pickExerciseAtOrBelow("calm_activity", 1);
    if (calm && !items.some((i) => i.slug === calm.slug)) {
      items.push({
        slug: calm.slug,
        category: "calm_activity",
        level: calm.level,
        suggestedMinutes: Math.min(calm.estMinutes, Math.max(3, budget)),
        levelDecision: { level: 1, reason: "פעילות רגועה להשלמת היום.", changed: "baseline" },
      });
      reasons.push("הוספת פעילות רגועה קצרה.");
    }
  }

  // Optional 3rd light item if budget still allows and we have distress-free history.
  if (items.length < 3 && budget >= 3 && !distress.some((d) => d.riskLevel !== "unknown" && d.riskLevel !== "routine")) {
    const calm = pickExerciseAtOrBelow("calm_activity", 1);
    const extra = CATALOG.filter(
      (e) => e.category === "calm_activity" && !items.some((i) => i.slug === e.slug)
    )[0] || (calm && !items.some((i) => i.slug === calm.slug) ? calm : undefined);
    if (extra) {
      items.push({
        slug: extra.slug,
        category: extra.category,
        level: extra.level,
        suggestedMinutes: Math.min(extra.estMinutes, Math.max(3, budget)),
        levelDecision: { level: extra.level, reason: "אופציונלי: עוד רגע רגוע.", changed: "baseline" },
      });
    }
  }

  const primaryGoal = goals[0] ?? "settle";
  return {
    goal: primaryGoal,
    items,
    rationale: args.hasHistory ? reasons.join(" ") : "תוכנית פתיחה קלה לקביעת בסיס. נתאים אותה לפי מה שיעבוד.",
    ruleVersion: RULE_VERSION,
  };
}

// Validate an AI recommendation server-side (brief §5, §6): every id must be a
// known catalog slug, and the level must not exceed the code-decided safe level.
export function validateRecommendation(
  proposedSlugs: string[],
  safeLevelByCategory: Partial<Record<TrackKey, number>>
): { ok: boolean; rejected: string[]; reason?: string } {
  const rejected: string[] = [];
  for (const slug of proposedSlugs) {
    const ex = CATALOG.find((e) => e.slug === slug);
    if (!ex) {
      rejected.push(slug);
      continue;
    }
    const cap = safeLevelByCategory[ex.category];
    if (cap != null && ex.level > cap) {
      rejected.push(slug); // model tried to raise difficulty beyond the safe cap
    }
  }
  if (rejected.length) {
    return {
      ok: false,
      rejected,
      reason: "המלצה נדחתה: תרגיל מחוץ לקטלוג המאושר או מעל רמת הקושי הבטוחה.",
    };
  }
  return { ok: true, rejected: [] };
}
