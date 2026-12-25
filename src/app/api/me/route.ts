import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { parseJson } from "@/lib/json";
import { aiEnabled } from "@/lib/ai";

export const GET = handler(async () => {
  const user = await getCurrentUser();
  if (!user) return ok({ user: null, dog: null, aiEnabled: aiEnabled() });

  const dog = user.householdId
    ? await prisma.dog.findFirst({ where: { householdId: user.householdId } })
    : null;

  const members = user.householdId
    ? await prisma.membership.findMany({
        where: { householdId: user.householdId },
        include: { user: { select: { displayName: true, email: true } } },
      })
    : [];

  return ok({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      householdId: user.householdId,
      householdName: user.householdName,
      timezone: user.timezone,
      role: user.role,
      isDemo: user.isDemo,
    },
    members: members.map((m) => ({ displayName: m.user.displayName, role: m.role })),
    dog: dog
      ? {
          id: dog.id,
          name: dog.name,
          breed: dog.breed,
          approximateBirth: dog.approximateBirth,
          photoMediaId: dog.photoMediaId,
          goals: parseJson<string[]>(dog.goals, []),
          needs: parseJson<string[]>(dog.needs, []),
          onboardingDone: dog.onboardingDone,
        }
      : null,
    aiEnabled: aiEnabled(),
  });
});
