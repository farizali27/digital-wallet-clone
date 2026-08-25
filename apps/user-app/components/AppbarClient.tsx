"use client"
import { Appbar } from "@repo/ui/Appbar";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { signOutAction } from "../actions/auth";
import { authClient } from "../lib/auth-client";

type SessionUser = { name?: string | null } | null;

export function AppbarClient({ initialUser }: { initialUser: SessionUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending, refetch } = authClient.useSession();

  useEffect(() => {
    refetch();
  }, [pathname]);

  const user = isPending ? initialUser : session?.user;

  return (
    <div>
      <Appbar
        onSignoutAction={signOutAction}
        onLoginAction={() => router.push('/login')}
        user={user ?? undefined}
      />
    </div>
  );
}