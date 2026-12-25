import { prisma } from "@/lib/db";
import { handler, ok, fail } from "@/lib/http";

// Validate an invite token (used by the join page). Reveals only the household
// name, never member details.
export const GET = handler(async (_req, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const invite = await prisma.invite.findUnique({
    where: { token },
    include: { household: { select: { name: true } } },
  });
  if (!invite) return fail("ההזמנה לא נמצאה", 404);
  const valid = invite.status === "pending" && invite.expiresAt > new Date();
  return ok({
    valid,
    householdName: valid ? invite.household.name : null,
    invitedName: invite.invitedName,
    reason: !valid ? (invite.status !== "pending" ? "ההזמנה כבר נוצלה או בוטלה" : "פג תוקף ההזמנה") : null,
  });
});
