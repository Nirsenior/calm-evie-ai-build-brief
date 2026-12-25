import { describe, it, expect } from "vitest";
import {
  decideLevelForGoal,
  buildDailyPlan,
  validateRecommendation,
  DAILY_MINUTE_BUDGET,
  AttemptSignal,
} from "@/lib/plan-engine";

function sig(partial: Partial<AttemptSignal>): AttemptSignal {
  return {
    category: "settle",
    slug: "settle-near-mat-l1",
    level: 1,
    outcome: "success",
    difficulty: 2,
    localDate: "2026-01-01",
    ...partial,
  };
}

describe("decideLevelForGoal — safety rules enforced in code", () => {
  it("starts at level 1 as a baseline when there is no history", () => {
    const d = decideLevelForGoal("settle", []);
    expect(d.level).toBe(1);
    expect(d.changed).toBe("baseline");
  });

  it("raises ONE small step after two consecutive low-difficulty successes", () => {
    const signals = [
      sig({ level: 1, outcome: "success", difficulty: 2, localDate: "2026-01-01" }),
      sig({ level: 1, outcome: "success", difficulty: 1, localDate: "2026-01-02" }),
    ];
    const d = decideLevelForGoal("settle", signals);
    expect(d.changed).toBe("up");
    expect(d.level).toBe(2); // exactly one step
  });

  it("does NOT auto-raise after a hard session — it reduces demand", () => {
    const signals = [
      sig({ level: 2, outcome: "success", difficulty: 2, localDate: "2026-01-01" }),
      sig({ level: 2, outcome: "hard", difficulty: 4, localDate: "2026-01-02" }),
    ];
    const d = decideLevelForGoal("settle", signals);
    expect(d.changed).toBe("down");
    expect(d.level).toBeLessThanOrEqual(2);
  });

  it("holds the current level when the last outcome is not measured", () => {
    const signals = [
      sig({ level: 2, outcome: "success", difficulty: 2, localDate: "2026-01-01" }),
      sig({ level: 2, outcome: "not_measured", difficulty: null, localDate: "2026-01-02" }),
    ];
    const d = decideLevelForGoal("settle", signals);
    expect(d.changed).toBe("hold");
    expect(d.level).toBe(2);
  });

  it("prioritizes safety after recent distress — never raises", () => {
    const signals = [
      sig({ level: 2, outcome: "success", difficulty: 1, localDate: "2026-01-01" }),
      sig({ level: 2, outcome: "success", difficulty: 1, localDate: "2026-01-02" }),
    ];
    const d = decideLevelForGoal("settle", signals, [
      { localDate: "2026-01-02", riskLevel: "caution", outcome: "worsened" },
    ]);
    expect(d.changed).toBe("down");
    expect(d.level).toBeLessThan(2);
  });

  it("does not raise above the catalog max for a category", () => {
    // two successes at the max settle level should not exceed it
    const signals = [
      sig({ level: 3, outcome: "success", difficulty: 1, localDate: "2026-01-01" }),
      sig({ level: 3, outcome: "success", difficulty: 1, localDate: "2026-01-02" }),
    ];
    const d = decideLevelForGoal("settle", signals);
    expect(d.level).toBeLessThanOrEqual(3);
  });
});

describe("buildDailyPlan", () => {
  it("produces 2–3 items within the minute budget", () => {
    const plan = buildDailyPlan({ activeGoals: ["settle", "arousal"], signals: [], hasHistory: false });
    expect(plan.items.length).toBeGreaterThanOrEqual(2);
    expect(plan.items.length).toBeLessThanOrEqual(3);
    const total = plan.items.reduce((s, i) => s + i.suggestedMinutes, 0);
    expect(total).toBeLessThanOrEqual(DAILY_MINUTE_BUDGET + 2);
  });

  it("starts easy (level 1) with no history", () => {
    const plan = buildDailyPlan({ activeGoals: ["settle"], signals: [], hasHistory: false });
    expect(plan.items.every((i) => i.level === 1)).toBe(true);
  });
});

describe("validateRecommendation — rejects unsafe / out-of-catalog AI output", () => {
  it("rejects an unknown slug", () => {
    const r = validateRecommendation(["not-a-real-slug"], {});
    expect(r.ok).toBe(false);
    expect(r.rejected).toContain("not-a-real-slug");
  });

  it("rejects a level above the safe cap", () => {
    // settle-with-mild-distraction-l3 is level 3; cap at 1
    const r = validateRecommendation(["settle-with-mild-distraction-l3"], { settle: 1 });
    expect(r.ok).toBe(false);
  });

  it("accepts valid slugs within the cap", () => {
    const r = validateRecommendation(["settle-near-mat-l1"], { settle: 2 });
    expect(r.ok).toBe(true);
  });
});
