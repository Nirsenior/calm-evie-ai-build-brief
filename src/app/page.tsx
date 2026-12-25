import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.householdId) redirect("/onboarding");
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog || !dog.onboardingDone) redirect("/onboarding");
  redirect("/today");
}
