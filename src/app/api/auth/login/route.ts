import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const POST = handler(async (req) => {
  const body = schema.parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase().trim() } });
  if (!user || !verifyPassword(body.password, user.passwordHash)) {
    return fail("אימייל או סיסמה שגויים", 401);
  }
  await createSession(user.id);
  return ok({ userId: user.id });
});
