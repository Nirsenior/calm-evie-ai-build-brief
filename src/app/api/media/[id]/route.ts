import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, fail, ok } from "@/lib/http";
import { readMedia, deleteMedia } from "@/lib/media";

// Authenticated read. Checks household ownership — a member of another
// household cannot fetch this file even by direct URL (brief DoD §9).
export const GET = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset || asset.deletedAt) return fail("מדיה לא נמצאה", 404);
  assertHousehold(user, asset.householdId);

  const bytes = await readMedia(asset.storageKey);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": asset.mimeType,
      "content-length": String(bytes.length),
      "cache-control": "private, no-store",
    },
  });
});

export const DELETE = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) return fail("מדיה לא נמצאה", 404);
  assertHousehold(user, asset.householdId);

  await deleteMedia(asset.storageKey);
  await prisma.mediaAsset.update({ where: { id }, data: { deletedAt: new Date(), processingStatus: "stored" } });
  return ok({ deleted: true });
});
