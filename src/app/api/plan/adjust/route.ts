import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson, parseJson } from "@/lib/json";
import { localDate } from "@/lib/time";
import { CATALOG, TrackKey } from "@/lib/catalog";

const schema = z.object({
  mode: z.enum(["easier", "rest", "goals"]),
  goals: z.array(z.string()).min(1).max(2).optional(),
});

// Adjust today's plan without losing recorded work. Only "todo" items (no
// attempts) are replaced; done/skipped items and their attempts stay.
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("אין פרופיל כלבה", 404);
  const body = schema.parse(await req.json());
  const date = localDate(user.timezone);

  if (body.mode === "goals" && body.goals) {
    await prisma.dog.update({ where: { id: dog.id }, data: { goals: toJson(body.goals) } });
  }

  const plan = await prisma.dailyPlan.findUnique({
    where: { dogId_localDate: { dogId: dog.id, localDate: date } },
    include: { planItems: true },
  });
  if (!plan) return fail("אין תוכנית להיום עדיין", 404);

  // Remove only not-started items.
  const todo = plan.planItems.filter((i) => i.status === "todo");
  await prisma.planItem.deleteMany({ where: { id: { in: todo.map((i) => i.id) } } });

  const kept = plan.planItems.filter((i) => i.status !== "todo");
  const activeGoals = (body.goals as TrackKey[]) ?? parseJson<TrackKey[]>(dog.goals, ["settle", "arousal"]);

  // Build replacement items.
  let newItems: { slug: string; level: number; minutes: number }[] = [];
  let rationale = plan.rationale ?? "";

  if (body.mode === "rest") {
    const calm = CATALOG.find((e) => e.category === "calm_activity" && e.level === 1);
    if (calm) newItems = [{ slug: calm.slug, level: 1, minutes: calm.estMinutes }];
    rationale = "יום מנוחה — פעילות רגועה אחת בלבד, בלי דרישות.";
  } else {
    // easier (or goals change): level-1 of each active goal, short.
    for (const g of activeGoals.slice(0, 2)) {
      const easy = CATALOG.filter((e) => e.category === g).sort((a, b) => a.level - b.level)[0];
      if (easy) newItems.push({ slug: easy.slug, level: 1, minutes: Math.min(5, easy.estMinutes) });
    }
    if (!newItems.length) {
      const calm = CATALOG.find((e) => e.category === "calm_activity" && e.level === 1);
      if (calm) newItems.push({ slug: calm.slug, level: 1, minutes: calm.estMinutes });
    }
    rationale = body.mode === "easier" ? "בחרתם יום קל יותר — ירדנו ברמה והקצרנו." : "עודכנו היעדים — נבנתה תוכנית מתאימה.";
  }

  const startIndex = kept.length;
  await prisma.dailyPlan.update({
    where: { id: plan.id },
    data: {
      revision: plan.revision + 1,
      rationale,
      goal: activeGoals[0] ?? plan.goal,
      planItems: {
        create: newItems.map((it, idx) => ({
          exercise: { connect: { slug: it.slug } },
          orderIndex: startIndex + idx,
          level: it.level,
          suggestedMinutes: it.minutes,
        })),
      },
    },
  });

  return ok({ revision: plan.revision + 1, mode: body.mode });
});
