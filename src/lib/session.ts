import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "lp_session";
const secret = () =>
  new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-secret");

export type Session = { userId: string; businessId: string | null };

export async function createSession(userId: string, businessId: string | null) {
  const token = await new SignJWT({ userId, businessId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      userId: payload.userId as string,
      businessId: (payload.businessId as string | null) ?? null,
    };
  } catch {
    return null;
  }
}

/** Page helper: redirect to /login when signed out, /onboarding when no business. */
export async function requireBusiness() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.businessId) redirect("/onboarding");
  const business = await db.business.findFirst({
    where: {
      id: session.businessId,
      members: { some: { userId: session.userId } }, // workspace isolation
    },
  });
  if (!business) redirect("/onboarding");
  return { session, business };
}

/** API helper: returns null instead of redirecting. */
export async function apiAuth() {
  const session = await getSession();
  if (!session?.businessId) return null;
  const member = await db.businessMember.findFirst({
    where: { userId: session.userId, businessId: session.businessId },
  });
  if (!member) return null;
  return { userId: session.userId, businessId: session.businessId };
}
