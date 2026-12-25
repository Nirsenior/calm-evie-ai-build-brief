import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold, assertHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson } from "@/lib/json";
import { deleteMedia } from "@/lib/media";
import { summaryDraftSchema } from "@/lib/ai/schemas";

const schema = z.object({
  action: z.enum(["approve", "reject"]).default("approve"),
  approvedJson: summaryDraftSchema.optional(),
});

// Approve (or reject) a summary. Approval is the ONLY thing that promotes a
// draft into the record used for metrics (brief §4D). Default: raw audio is
// deleted after approval unless the user chose to retain it (brief §8).
export const POST = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireHousehold();
  const { id } = await ctx.params;
  const body = schema.parse(await req.json());

  const summary = await prisma.sessionSummary.findUnique({ where: { id } });
  if (!summary) return fail("סיכום לא נמצא", 404);
  assertHousehold(user, summary.householdId);

  if (body.action === "reject") {
    await prisma.sessionSummary.update({ where: { id }, data: { status: "rejected" } });
    return ok({ status: "rejected" });
  }

  if (!body.approvedJson) return fail("חסר תוכן מאושר", 422);

  await prisma.sessionSummary.update({
    where: { id },
    data: {
      approvedJson: toJson(body.approvedJson),
      approvedAt: new Date(),
      approvedBy: user.id,
      status: "approved",
    },
  });

  // Default-delete raw audio after approval unless retained.
  if (summary.audioMediaId) {
    const asset = await prisma.mediaAsset.findUnique({ where: { id: summary.audioMediaId } });
    if (asset && !asset.retain && !asset.deletedAt) {
      await deleteMedia(asset.storageKey);
      await prisma.mediaAsset.update({ where: { id: asset.id }, data: { deletedAt: new Date() } });
    }
  }

  return ok({ status: "approved" });
});
