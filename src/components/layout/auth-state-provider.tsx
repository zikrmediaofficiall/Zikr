"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type NavUser = { id: string; email: string | null };

type AuthState = {
  /** undefined = not resolved yet (the shell is static and does not read cookies). */
  user: NavUser | null | undefined;
  isAdmin: boolean;
};

const AuthStateContext = createContext<AuthState>({ user: undefined, isAdmin: false });

/**
 * One session read for the whole header and drawer.
 *
 * The shell is prerendered, so nothing about the visitor's account is known on
 * the server. Before this provider the drawer kept whatever prop the static
 * shell passed (undefined) and never learned about the session, so a signed-in
 * visitor saw the sign-in row while the header showed the account. Both now read
 * the same resolved state.
 */
export function AuthStateProvider({
  initialUser,
  initialIsAdmin = false,
  children,
}: {
  initialUser?: NavUser | null;
  initialIsAdmin?: boolean;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<NavUser | null | undefined>(initialUser);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);

  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      setUser(null);
      return;
    }

    const supabase = createClient();
    let disposed = false;

    async function syncUser() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          console.warn("[auth/nav] getSession failed; preserving current auth state");
          return;
        }

        const sessionUser = session?.user ?? null;
        if (sessionUser) {
          if (!disposed) setUser({ id: sessionUser.id, email: sessionUser.email ?? null });
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", sessionUser.id)
            .maybeSingle();
          if (!disposed) setIsAdmin(profile?.role === "admin");
          return;
        }

        if (!disposed) {
          setUser(null);
          setIsAdmin(false);
        }
      } catch (error) {
        console.warn("[auth/nav] auth sync failed; preserving current auth state", error);
      }
    }

    void syncUser();

    const handleResume = () => {
      void syncUser();
    };

    window.addEventListener("pageshow", handleResume);
    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
        setIsAdmin(false);
        return;
      }

      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email ?? null });
        void syncUser();
      }
    });

    return () => {
      disposed = true;
      subscription.unsubscribe();
      window.removeEventListener("pageshow", handleResume);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, []);

  const value = useMemo(() => ({ user, isAdmin }), [user, isAdmin]);

  return <AuthStateContext.Provider value={value}>{children}</AuthStateContext.Provider>;
}

export function useAuthState(): AuthState {
  return useContext(AuthStateContext);
}
