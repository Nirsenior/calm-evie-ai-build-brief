import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { deleteMedia } from "@/lib/media";

const schema = z.object({ kind: z.enum(["training", "sos", "summary"]), id: z.string() });

// Delete a single timeline record (and any private media it owns).
export const DELETE = handler(async (req) => {
  const user = await requireHousehold();
  const body = schema.parse(await req.json());

  if (body.kind === "training") {
    const s = await prisma.trainingSession.findUnique({ where: { id: body.id } });
    if (!s) return fail("לא נמצא", 404);
    assertHousehold(user, s.householdId);
    await prisma.trainingSession.delete({ where: { id: body.id } });
    return ok({ deleted: true });
  }

  if (body.kind === "sos") {
    const i = await prisma.incident.findUnique({ where: { id: body.id } });
    if (!i) return fail("לא נמצא", 404);
    assertHousehold(user, i.householdId);
    if (i.mediaId) {
      const asset = await prisma.mediaAsset.findUnique({ where: { id: i.mediaId } });
      if (asset) {
        await deleteMedia(asset.storageKey);
        await prisma.mediaAsset.update({ where: { id: asset.id }, data: { deletedAt: new Date() } });
      }
    }
    await prisma.incident.delete({ where: { id: body.id } });
    return ok({ deleted: true });
  }

  // summary
  const sum = await prisma.sessionSummary.findUnique({ where: { id: body.id } });
  if (!sum) return fail("לא נמצא", 404);
  assertHousehold(user, sum.householdId);
  await prisma.sessionSummary.delete({ where: { id: body.id } });
  return ok({ deleted: true });
});
