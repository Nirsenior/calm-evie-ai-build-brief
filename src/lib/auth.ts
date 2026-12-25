import { cookies } from "next/headers";
import { prisma } from "./db";
import { newToken, signValue, unsignValue } from "./crypto";

export const SESSION_COOKIE = "calm_evie_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  householdId: string;
  householdName: string;
  timezone: string;
  role: string;
  isDemo: boolean;
};

// Create a server session row + set the signed cookie.
export async function createSession(userId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.authSession.create({ data: { userId, token, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, signValue(token), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const token = unsignValue(raw);
  if (token) {
    await prisma.authSession.deleteMany({ where: { token } });
  }
  jar.delete(SESSION_COOKIE);
}

// Resolve the current user + their (single) household. Returns null if signed out.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const token = unsignValue(raw);
  if (!token) return null;

  const session = await prisma.authSession.findUnique({
    where: { token },
    include: { user: { include: { memberships: { include: { household: true } } } } },
  });
  if (!session || session.expiresAt < new Date()) return null;

  const membership = session.user.memberships[0];
  if (!membership) {
    // User with no household yet (mid-onboarding). Signal via householdId="".
    return {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      householdId: "",
      householdName: "",
      timezone: "Asia/Jerusalem",
      role: "owner",
      isDemo: false,
    };
  }

  return {
    id: session.user.id,
    email: session.user.email,
    displayName: session.user.displayName,
    householdId: membership.householdId,
    householdName: membership.household.name,
    timezone: membership.household.timezone,
    role: membership.role,
    isDemo: membership.household.isDemo,
  };
}

// For route handlers: throws a Response-shaped error if not signed in.
export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("לא מחוברים", 401);
  return user;
}

export async function requireHousehold(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.householdId) throw new AuthError("אין משק בית פעיל", 403);
  return user;
}

// Verify the signed-in user may access a given household (row-level guard).
export function assertHousehold(user: CurrentUser, householdId: string): void {
  if (user.householdId !== householdId) {
    throw new AuthError("אין הרשאה לגשת לנתונים של משק בית אחר", 403);
  }
}
