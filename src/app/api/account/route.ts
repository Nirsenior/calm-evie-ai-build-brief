import { prisma } from "@/lib/db";
import { requireUser, destroySession } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { deleteMedia } from "@/lib/media";

// Delete the signed-in user. If they are the last member of a household, the
// whole household and its private media are removed (brief §8 — delete account).
export const DELETE = handler(async () => {
  const user = await requireUser();

  const memberships = await prisma.membership.findMany({ where: { userId: user.id } });

  for (const m of memberships) {
    const others = await prisma.membership.count({
      where: { householdId: m.householdId, userId: { not: user.id } },
    });
    if (others === 0) {
      // Last member: purge media files then cascade-delete the household.
      const assets = await prisma.mediaAsset.findMany({ where: { householdId: m.householdId } });
      for (const a of assets) await deleteMedia(a.storageKey);
      await prisma.household.delete({ where: { id: m.householdId } });
    }
  }

  await destroySession();
  await prisma.user.delete({ where: { id: user.id } });
  return ok({ deleted: true });
});
