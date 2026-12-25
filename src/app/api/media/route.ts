import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { saveMedia, isAllowedMime, limitFor } from "@/lib/media";

// Upload private media (multipart). Server-side validation of type + size.
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const form = await req.formData();
  const file = form.get("file");
  const purpose = String(form.get("purpose") || "");
  const durationSec = parseInt(String(form.get("durationSec") || "0"), 10) || null;
  const retain = String(form.get("retain") || "false") === "true";

  if (!(file instanceof File)) return fail("לא התקבל קובץ", 400);
  if (!["summary_audio", "incident_video", "dog_photo"].includes(purpose)) return fail("purpose לא תקין", 400);

  const mime = file.type || "application/octet-stream";
  if (!isAllowedMime(purpose, mime)) return fail(`סוג קובץ לא נתמך: ${mime}`, 415);

  const limit = limitFor(purpose);
  if (file.size > limit) return fail(`הקובץ גדול מדי (מעל ${Math.round(limit / 1024 / 1024)}MB)`, 413);
  if (file.size === 0) return fail("קובץ ריק", 400);

  const bytes = Buffer.from(await file.arrayBuffer());
  const storageKey = await saveMedia(user.householdId, bytes, mime);

  const asset = await prisma.mediaAsset.create({
    data: {
      householdId: user.householdId,
      ownerUserId: user.id,
      purpose,
      storageKey,
      mimeType: mime,
      bytes: file.size,
      durationSec,
      retain,
      processingStatus: "stored",
    },
  });

  return ok({ mediaId: asset.id, mimeType: mime, bytes: file.size });
});
