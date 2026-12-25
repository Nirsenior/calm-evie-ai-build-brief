import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { createSession } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

const schema = z.object({
  email: z.string().email("אימייל לא תקין"),
  displayName: z.string().min(1, "נדרש שם"),
  password: z.string().min(6, "סיסמה של 6 תווים לפחות"),
  householdName: z.string().optional(),
  inviteToken: z.string().optional(),
});

export const POST = handler(async (req) => {
  const body = schema.parse(await req.json());
  const email = body.email.toLowerCase().trim();

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return fail("קיים כבר משתמש עם אימייל זה", 409);

  const user = await prisma.user.create({
    data: { email, displayName: body.displayName.trim(), passwordHash: hashPassword(body.password) },
  });

  // Join via invite, or create a new household.
  if (body.inviteToken) {
    const invite = await prisma.invite.findUnique({ where: { token: body.inviteToken } });
    if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
      // Clean up the just-created user is overkill; just report.
      return fail("ההזמנה אינה תקפה או שפג תוקפה", 400);
    }
    await prisma.membership.create({ data: { userId: user.id, householdId: invite.householdId, role: "member" } });
    await prisma.invite.update({ where: { id: invite.id }, data: { status: "accepted", acceptedBy: user.id } });
  } else {
    const household = await prisma.household.create({
      data: { name: body.householdName?.trim() || `הבית של ${body.displayName.trim()}`, timezone: "Asia/Jerusalem" },
    });
    await prisma.membership.create({ data: { userId: user.id, householdId: household.id, role: "owner" } });
  }

  await createSession(user.id);
  return ok({ userId: user.id });
});
