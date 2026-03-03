"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { AuthUser, getStoredAuth } from "@/lib/auth";

type AuthState = {
  token: string;
  user: AuthUser;
};

export function useAuth(requiredRoles?: string[]) {
  const router = useRouter();
  const pathname = usePathname();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [loading, setLoading] = useState(true);
  const rolesKey = requiredRoles?.join(",") || "";

  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored) {
      if (pathname !== "/login") {
        router.replace("/login");
      }
      setLoading(false);
      return;
    }
    if (requiredRoles && !requiredRoles.includes(stored.user.role)) {
      router.replace("/alerts");
      setLoading(false);
      return;
    }
    setAuth(stored);
    setLoading(false);
  }, [pathname, rolesKey, router]);

  return { auth, loading };
}
