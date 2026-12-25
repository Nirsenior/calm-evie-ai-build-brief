import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { localDate } from "@/lib/time";

const schema = z.object({ continueSessionId: z.string().optional() });

// Start (or continue) a training session for today. Each user keeps their own
// session so parallel reports never overwrite each other (brief §4B).
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("אין פרופיל כלבה", 404);

  const body = schema.parse(await req.json().catch(() => ({})));
  const date = localDate(user.timezone);

  if (body.continueSessionId) {
    const existing = await prisma.trainingSession.findUnique({ where: { id: body.continueSessionId } });
    if (existing && existing.householdId === user.householdId && !existing.endedAt) {
      return ok({ sessionId: existing.id, continued: true });
    }
  }

  // Reuse this user's own open session today, if any.
  const own = await prisma.trainingSession.findFirst({
    where: { householdId: user.householdId, dogId: dog.id, userId: user.id, localDate: date, endedAt: null },
  });
  if (own) return ok({ sessionId: own.id, continued: true });

  const session = await prisma.trainingSession.create({
    data: { householdId: user.householdId, dogId: dog.id, userId: user.id, localDate: date },
  });
  return ok({ sessionId: session.id, continued: false });
});
