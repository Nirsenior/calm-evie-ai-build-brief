import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

const schema = z.object({ token: z.string() });

// Accept an invite as an already-signed-in user. One-time: the invite is
// consumed on success.
export const POST = handler(async (req) => {
  const user = await requireUser();
  const body = schema.parse(await req.json());

  const invite = await prisma.invite.findUnique({ where: { token: body.token } });
  if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
    return fail("ההזמנה אינה תקפה או שפג תוקפה", 400);
  }

  const already = await prisma.membership.findUnique({
    where: { userId_householdId: { userId: user.id, householdId: invite.householdId } },
  });
  if (!already) {
    await prisma.membership.create({ data: { userId: user.id, householdId: invite.householdId, role: "member" } });
  }
  await prisma.invite.update({ where: { id: invite.id }, data: { status: "accepted", acceptedBy: user.id } });
  return ok({ householdId: invite.householdId });
});
