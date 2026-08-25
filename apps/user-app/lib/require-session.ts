// lib/require-session.ts
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "./auth";

export async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  return session;
}