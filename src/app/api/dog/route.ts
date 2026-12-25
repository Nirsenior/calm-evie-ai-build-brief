import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson, parseJson } from "@/lib/json";

const schema = z.object({
  name: z.string().min(1).optional(),
  breed: z.string().nullable().optional(),
  approximateBirth: z.string().nullable().optional(),
  medicalNotes: z.string().nullable().optional(),
  photoMediaId: z.string().nullable().optional(),
  goals: z.array(z.string()).min(1).max(2).optional(),
  needs: z.array(z.string()).optional(),
});

export const PATCH = handler(async (req) => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("אין פרופיל כלבה", 404);
  const body = schema.parse(await req.json());

  const updated = await prisma.dog.update({
    where: { id: dog.id },
    data: {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.breed !== undefined ? { breed: body.breed?.trim() || null } : {}),
      ...(body.approximateBirth !== undefined ? { approximateBirth: body.approximateBirth?.trim() || null } : {}),
      ...(body.medicalNotes !== undefined ? { medicalNotes: body.medicalNotes?.trim() || null } : {}),
      ...(body.photoMediaId !== undefined ? { photoMediaId: body.photoMediaId } : {}),
      ...(body.goals ? { goals: toJson(body.goals) } : {}),
      ...(body.needs ? { needs: toJson(body.needs) } : {}),
    },
  });
  return ok({
    dog: { id: updated.id, name: updated.name, goals: parseJson<string[]>(updated.goals, []) },
  });
});
