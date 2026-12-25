import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { greeting } from "@/lib/time";
import { aiEnabled } from "@/lib/ai";
import AppShell from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.householdId) redirect("/onboarding");
  const dog = await prisma.dog.findFirst({ where: { householdId: user.householdId } });
  if (!dog || !dog.onboardingDone) redirect("/onboarding");

  const members = await prisma.membership.findMany({
    where: { householdId: user.householdId },
    include: { user: { select: { displayName: true } } },
  });

  return (
    <AppShell
      greeting={greeting(user.displayName, user.timezone)}
      dogName={dog.name}
      householdName={user.householdName}
      members={members.map((m) => ({ name: m.user.displayName, role: m.role }))}
      role={user.role}
      isDemo={user.isDemo}
      aiEnabled={aiEnabled()}
    >
      {children}
    </AppShell>
  );
}
