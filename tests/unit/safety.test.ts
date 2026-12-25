import { describe, it, expect } from "vitest";
import { riskFromSigns } from "@/lib/safety";
import { buildFactualDraft } from "@/lib/ai";

describe("riskFromSigns — code-level triage", () => {
  it("returns urgent for a breathing-difficulty sign", () => {
    expect(riskFromSigns(["breathing"])).toBe("urgent");
  });
  it("returns urgent if ANY urgent sign is present among others", () => {
    expect(riskFromSigns(["pain", "collapse"])).toBe("urgent");
  });
  it("returns caution for pain/bite-risk without urgent signs", () => {
    expect(riskFromSigns(["pain"])).toBe("caution");
    expect(riskFromSigns(["bite_risk"])).toBe("caution");
  });
  it("returns unknown when no signs are reported", () => {
    expect(riskFromSigns([])).toBe("unknown");
  });
});

describe("buildFactualDraft — derived, never fabricated", () => {
  it("summarizes only the recorded outcomes and marks the source", () => {
    const draft = buildFactualDraft([
      { title: "רגיעה", completed: true, outcome: "success", difficulty: 2 },
      { title: "וויסות", completed: true, outcome: "hard", difficulty: 4 },
    ]);
    expect(draft.facts_stated.length).toBe(2);
    expect(draft.reported_outcome).toContain("1/2");
    expect(draft.suggested_next).toMatch(/קל/); // suggests an easier next step after a hard one
    expect(draft.notes_inference[0]).toContain("ללא ניתוח AI");
  });
});
