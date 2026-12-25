import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { toJson } from "@/lib/json";

const schema = z.object({
  name: z.string().min(1, "נדרש שם לכלבה"),
  breed: z.string().optional(),
  approximateBirth: z.string().optional(),
  medicalNotes: z.string().optional(),
  needs: z.array(z.string()).default([]),
  goals: z.array(z.string()).min(1).max(2),
  intake: z.record(z.string(), z.unknown()).optional(),
});

export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const body = schema.parse(await req.json());

  const existing = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  const data = {
    householdId: user.householdId,
    name: body.name.trim(),
    breed: body.breed?.trim() || null,
    approximateBirth: body.approximateBirth?.trim() || null,
    medicalNotes: body.medicalNotes?.trim() || null,
    needs: toJson(body.needs),
    goals: toJson(body.goals),
    intake: body.intake ? toJson(body.intake) : null,
    onboardingDone: true,
  };

  const dog = existing
    ? await prisma.dog.update({ where: { id: existing.id }, data })
    : await prisma.dog.create({ data });

  return ok({ dogId: dog.id });
});
