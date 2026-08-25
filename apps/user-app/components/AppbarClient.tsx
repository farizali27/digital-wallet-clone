"use client"
import { Appbar } from "@repo/ui/Appbar";
import { useRouter } from "next/navigation";
import { signOutAction } from "../actions/auth";
import { authClient } from "../lib/auth-client";


type SessionUser = { name?: string | null } | null;
export function AppbarClient({ initialUser }: { initialUser: SessionUser }) {
  const router = useRouter();
  const {
    data: session,
    isPending
  } = authClient.useSession()
  const user = isPending ? initialUser : session?.user;
  return (
    <div>
      <Appbar onSignoutAction={signOutAction} onLoginAction={() => router.push('/login')} user={user ?? undefined} />
    </div>
  );
}