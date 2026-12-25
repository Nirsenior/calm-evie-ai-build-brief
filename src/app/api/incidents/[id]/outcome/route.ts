import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

const schema = z.object({
  userOutcome: z.enum(["calmed", "still_hard", "worsened", "not_measured"]),
  recoverySeconds: z.number().int().min(0).nullable().optional(),
});

export const POST = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const body = schema.parse(await req.json());

  const incident = await prisma.incident.findUnique({ where: { id } });
  if (!incident) return fail("אירוע לא נמצא", 404);
  assertHousehold(user, incident.householdId);

  await prisma.incident.update({
    where: { id },
    data: { userOutcome: body.userOutcome, recoverySeconds: body.recoverySeconds ?? null },
  });
  return ok({ saved: true });
});
