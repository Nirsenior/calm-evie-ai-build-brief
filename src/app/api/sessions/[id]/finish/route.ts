import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

export const POST = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const session = await prisma.trainingSession.findUnique({ where: { id } });
  if (!session) return fail("סשן לא נמצא", 404);
  assertHousehold(user, session.householdId);

  if (!session.endedAt) {
    await prisma.trainingSession.update({ where: { id }, data: { endedAt: new Date() } });
  }
  return ok({ sessionId: id });
});
