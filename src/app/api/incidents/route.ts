import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireHousehold } from "@/lib/auth";
import { handler, ok, fail } from "@/lib/http";
import { toJson } from "@/lib/json";
import { localDate } from "@/lib/time";
import { riskFromSigns, STATIC_SAFETY_GUIDE } from "@/lib/safety";

const schema = z.object({
  trigger: z.string().nullable().optional(),
  context: z.string().max(1000).optional(),
  reportedSigns: z.array(z.string()).default([]),
  isNewBehavior: z.boolean().nullable().optional(),
  mediaId: z.string().nullable().optional(),
  hasAudio: z.boolean().default(false),
});

// Create an SOS incident. The risk level is computed IN CODE from
// user-reported signs; an urgent sign triggers the vet screen BEFORE any AI
// call (brief §6). Emergency cases do not enter the training flow first.
export const POST = handler(async (req) => {
  const user = await requireHousehold();
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog) return fail("אין פרופיל כלבה", 404);

  const body = schema.parse(await req.json());
  const risk = riskFromSigns(body.reportedSigns);

  // Validate media ownership if provided.
  let mediaId = body.mediaId ?? null;
  let hasAudio = body.hasAudio;
  if (mediaId) {
    const asset = await prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!asset || asset.householdId !== user.householdId) {
      mediaId = null;
      hasAudio = false;
    }
  } else {
    hasAudio = false;
  }

  const incident = await prisma.incident.create({
    data: {
      householdId: user.householdId,
      dogId: dog.id,
      userId: user.id,
      localDate: localDate(user.timezone),
      trigger: body.trigger ?? null,
      context: body.context ?? null,
      reportedSigns: toJson(body.reportedSigns),
      isNewBehavior: body.isNewBehavior ?? null,
      mediaId,
      hasAudio,
      riskLevel: risk,
      analysisStatus: risk === "urgent" ? "unavailable" : "pending",
    },
  });

  // Urgent: return the vet screen immediately, do not run AI.
  if (risk === "urgent") {
    return ok({
      incidentId: incident.id,
      riskLevel: risk,
      showVetScreen: true,
      guide: STATIC_SAFETY_GUIDE.urgent,
    });
  }

  return ok({
    incidentId: incident.id,
    riskLevel: risk,
    showVetScreen: false,
    guide: risk === "caution" ? STATIC_SAFETY_GUIDE.caution : null,
  });
});
