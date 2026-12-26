import { PrismaClient } from "@prisma/client";
import { scryptSync, randomBytes } from "node:crypto";
import { CATALOG } from "../src/lib/catalog";
import { buildFactualDraft } from "../src/lib/ai";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

async function seedCatalog() {
  for (const ex of CATALOG) {
    await prisma.exerciseTemplate.upsert({
      where: { slug: ex.slug },
      update: {
        category: ex.category,
        title: ex.title,
        goalOneLine: ex.goalOneLine,
        level: ex.level,
        estMinutes: ex.estMinutes,
        props: JSON.stringify(ex.props),
        steps: JSON.stringify(ex.steps),
        successCriteria: ex.successCriteria,
        stopCriteria: ex.stopCriteria,
        troubleshooting: JSON.stringify(ex.troubleshooting),
        visualKey: ex.visual,
        prerequisites: JSON.stringify(ex.prerequisites),
        source: ex.source ?? null,
        reviewStatus: "needs_review",
      },
      create: {
        slug: ex.slug,
        category: ex.category,
        title: ex.title,
        goalOneLine: ex.goalOneLine,
        level: ex.level,
        estMinutes: ex.estMinutes,
        props: JSON.stringify(ex.props),
        steps: JSON.stringify(ex.steps),
        successCriteria: ex.successCriteria,
        stopCriteria: ex.stopCriteria,
        troubleshooting: JSON.stringify(ex.troubleshooting),
        visualKey: ex.visual,
        prerequisites: JSON.stringify(ex.prerequisites),
        source: ex.source ?? null,
        reviewStatus: "needs_review",
      },
    });
  }
  console.log(`✔ catalog: ${CATALOG.length} exercises (reviewStatus=needs_review)`);
}

async function seedDemo() {
  // Isolated, clearly-marked demo household. Never attached to a real user.
  const existing = await prisma.household.findFirst({ where: { isDemo: true } });
  if (existing) {
    console.log("✔ demo household already exists — skipping");
    return;
  }

  const household = await prisma.household.create({
    data: { name: "משק בית לדוגמה (Demo)", isDemo: true, timezone: "Asia/Jerusalem" },
  });

  const nir = await prisma.user.create({
    data: { email: "demo-nir@calmevie.local", displayName: "ניר", passwordHash: hashPassword("demo1234") },
  });
  const noa = await prisma.user.create({
    data: { email: "demo-noa@calmevie.local", displayName: "נועה", passwordHash: hashPassword("demo1234") },
  });
  await prisma.membership.create({ data: { userId: nir.id, householdId: household.id, role: "owner" } });
  await prisma.membership.create({ data: { userId: noa.id, householdId: household.id, role: "member" } });

  const dog = await prisma.dog.create({
    data: {
      householdId: household.id,
      name: "איבי",
      breed: "Australian Shepherd",
      approximateBirth: "כ-11 חודשים",
      needs: JSON.stringify(["whining", "crate_unrest", "guests_jump", "reactivity_balls_bikes", "leash_bite", "toy_release"]),
      goals: JSON.stringify(["settle", "arousal"]),
      onboardingDone: true,
      intake: JSON.stringify({ freeMinutes: 10, painSuspicion: false, biteRisk: false }),
    },
  });

  const settle = CATALOG.filter((e) => e.category === "settle");
  const arousal = CATALOG.filter((e) => e.category === "arousal");

  // A few past sessions with varied outcomes + one approved summary.
  const plan: { day: number; items: { slug: string; outcome: string; diff: number | null; calm: number | null }[] }[] = [
    { day: 3, items: [{ slug: settle[0].slug, outcome: "success", diff: 2, calm: 40 }, { slug: arousal[0].slug, outcome: "hard", diff: 4, calm: null }] },
    { day: 2, items: [{ slug: settle[0].slug, outcome: "success", diff: 2, calm: 55 }, { slug: arousal[0].slug, outcome: "success", diff: 2, calm: null }] },
    { day: 1, items: [{ slug: settle[1].slug, outcome: "success", diff: 1, calm: 80 }, { slug: arousal[1].slug, outcome: "not_measured", diff: null, calm: null }] },
  ];

  for (const p of plan) {
    const date = daysAgo(p.day);
    const session = await prisma.trainingSession.create({
      data: {
        householdId: household.id,
        dogId: dog.id,
        userId: p.day % 2 === 0 ? nir.id : noa.id,
        localDate: date,
        startedAt: new Date(Date.now() - p.day * 86400000),
        endedAt: new Date(Date.now() - p.day * 86400000 + 600000),
      },
    });
    const outcomes: { title: string; completed: boolean; outcome: string; difficulty: number | null }[] = [];
    for (const it of p.items) {
      const tmpl = CATALOG.find((e) => e.slug === it.slug)!;
      await prisma.exerciseAttempt.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          completed: it.outcome !== "stopped",
          outcome: it.outcome,
          difficulty: it.diff,
          calmSeconds: it.calm,
        },
      });
      outcomes.push({ title: tmpl.title, completed: it.outcome !== "stopped", outcome: it.outcome, difficulty: it.diff });
    }
    // Approved summary for the most recent past session.
    if (p.day === 1) {
      const draft = buildFactualDraft(outcomes);
      const approved = { ...draft, what_helped: ["פיזור מזון", "סשן קצר"], triggers: ["אורחים"] };
      await prisma.sessionSummary.create({
        data: {
          sessionId: session.id,
          householdId: household.id,
          transcript: "הייתה חסרת מנוחה בהתחלה; אחרי כשלוש דקות נשכבה ליד המיטה.",
          draftJson: JSON.stringify(draft),
          approvedJson: JSON.stringify(approved),
          approvedAt: new Date(Date.now() - 86400000 + 650000),
          approvedBy: session.userId,
          status: "approved",
        },
      });
    }
  }

  // One documented incident (no media retained) with user outcome.
  await prisma.incident.create({
    data: {
      householdId: household.id,
      dogId: dog.id,
      userId: noa.id,
      localDate: daysAgo(2),
      trigger: "guests",
      context: "הגיעו אורחים וקפצה עליהם, התקשתה להירגע.",
      reportedSigns: JSON.stringify([]),
      isNewBehavior: false,
      hasAudio: false,
      riskLevel: "routine",
      analysisStatus: "unavailable",
      analysisJson: null,
      userOutcome: "still_hard",
      recoverySeconds: null,
    },
  });

  console.log("✔ demo household seeded (isDemo=true):");
  console.log("   ניר  → demo-nir@calmevie.local / demo1234");
  console.log("   נועה → demo-noa@calmevie.local / demo1234");
}

async function main() {
  await seedCatalog();
  await seedDemo();
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
