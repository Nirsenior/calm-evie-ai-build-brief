import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

const schema = z.object({
  sessionId: z.string(),
  planItemId: z.string().nullable().optional(),
  completed: z.boolean(),
  outcome: z.enum(["success", "hard", "stopped", "not_measured"]),
  difficulty: z.number().int().min(1).max(5).nullable().optional(),
  calmSeconds: z.number().int().min(0).nullable().optional(),
  contextNote: z.string().max(500).optional(),
  clientKey: z.string().min(8).max(120), // idempotency key from client
});

// Record an exercise outcome. Idempotent via clientKey. Attempts are NEVER
// overwritten (separate rows); the daily plan item's outcome is updated
// atomically to the latest report (brief §4B, §4C).
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const body = schema.parse(await req.json());

  const session = await prisma.trainingSession.findUnique({ where: { id: body.sessionId } });
  if (!session) return fail("סשן לא נמצא", 404);
  assertHousehold(user, session.householdId);

  // Idempotency: return existing attempt if this clientKey was already stored.
  const existing = await prisma.exerciseAttempt.findUnique({ where: { clientKey: body.clientKey } });
  if (existing) return ok({ attemptId: existing.id, duplicate: true });

  const result = await prisma.$transaction(async (tx) => {
    const attempt = await tx.exerciseAttempt.create({
      data: {
        sessionId: body.sessionId,
        planItemId: body.planItemId ?? null,
        userId: user.id,
        completed: body.completed,
        outcome: body.outcome,
        difficulty: body.difficulty ?? null,
        calmSeconds: body.calmSeconds ?? null,
        contextNote: body.contextNote ?? null,
        clientKey: body.clientKey,
      },
    });

    if (body.planItemId) {
      await tx.planItem.update({
        where: { id: body.planItemId },
        data: {
          status: body.outcome === "stopped" ? "skipped" : "done",
          lastOutcome: body.outcome,
          completedByUserId: user.id,
          completedAt: new Date(),
        },
      });
    }
    return attempt;
  });

  return ok({ attemptId: result.id, duplicate: false });
});
