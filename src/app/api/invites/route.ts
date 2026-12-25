import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { newToken } from "@/lib/crypto";

const schema = z.object({ invitedName: z.string().max(60).optional() });
const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// Create a private, one-time, expiring invite link (brief §4A). No public sharing.
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  if (user.role !== "owner") return fail("רק בעל/ת החשבון יכול/ה להזמין", 403);
  const body = schema.parse(await req.json().catch(() => ({})));

  // Revoke previous pending invites for this household (keep one active link).
  await prisma.invite.updateMany({
    where: { householdId: user.householdId, status: "pending" },
    data: { status: "revoked" },
  });

  const token = newToken();
  await prisma.invite.create({
    data: {
      householdId: user.householdId,
      token,
      invitedName: body.invitedName?.trim() || null,
      status: "pending",
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      createdById: user.id,
    },
  });

  const base = process.env.APP_BASE_URL || "";
  return ok({ token, link: `${base}/join/${token}`, expiresInDays: 7 });
});
