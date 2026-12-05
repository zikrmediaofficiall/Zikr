'use client';

import { useEffect, useState } from 'react';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { LogOut, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { logoutAction } from '@/app/(ar)/auth/actions';
import { createClient } from '@/lib/supabase/client';
import { useLanguage } from './language-provider';

type NavUser = { id: string; email: string | null };

type AuthNavActionsProps = {
  /** undefined = the server did not read the session (the shell is static); the browser resolves it. */
  initialUser: NavUser | null | undefined;
  initialIsAdmin: boolean;
};

export function AuthNavActions({ initialUser, initialIsAdmin }: AuthNavActionsProps) {
  const { isEnglish } = useLanguage();
  const [user, setUser] = useState<NavUser | null | undefined>(initialUser);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);

  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    // Never replace a valid server-rendered session with a false logout when
    // the browser bundle temporarily cannot access its auth state.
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
          console.warn('[auth/nav] getSession failed; preserving current auth state');
          return;
        }

        const sessionUser = session?.user ?? null;
        if (sessionUser) {
          if (!disposed) setUser({ id: sessionUser.id, email: sessionUser.email ?? null });
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', sessionUser.id)
            .maybeSingle();
          if (!disposed) setIsAdmin(profile?.role === 'admin');
          return;
        }

        // No local session: the visitor is signed out. Calling getUser() here
        // only fails with "Auth session missing" and spams the console.
        if (!disposed) {
          setUser(null);
          setIsAdmin(false);
        }
      } catch (error) {
        console.warn('[auth/nav] auth sync failed; preserving current auth state', error);
      }
    }

    void syncUser();

    const handleResume = () => {
      void syncUser();
    };

    window.addEventListener('pageshow', handleResume);
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      // Only an explicit SIGNED_OUT event may clear the navigation state.
      // Refresh/recovery events without a session are not treated as logout.
      if (event === 'SIGNED_OUT') {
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
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, []);

  if (user === undefined) {
    // Unknown state: hold the slot instead of showing a "sign in" label that
    // would be wrong for a signed-in visitor.
    return (
      <span
        aria-hidden="true"
        className="inline-block h-9 w-20 animate-pulse rounded-md bg-brand-gold/10"
      />
    );
  }

  if (!user) {
    return (
      <Button href="/auth/login" className="text-sm">
        {isEnglish ? 'Sign in' : 'تسجيل الدخول'}
      </Button>
    );
  }

  // Signed-in actions must stay inside a 390px header. Below sm the account
  // links collapse to icon-only buttons (labels return from sm up) and the
  // admin link moves into the mobile drawer's reach by hiding on phones.
  return (
    <>
      <Button
        variant="ghost"
        href="/profile"
        aria-label={isEnglish ? 'My profile' : 'الملف الشخصي'}
        className="h-9 gap-1 px-2 text-sm sm:h-auto sm:px-3 sm:py-1.5"
      >
        <UserIcon className="h-5 w-5 sm:hidden" aria-hidden="true" />
        <span className="hidden sm:inline">{isEnglish ? 'My profile' : 'الملف الشخصي'}</span>
      </Button>
      {isAdmin && (
        <Button variant="ghost" href="/admin" className="hidden text-sm md:inline-flex">
          {isEnglish ? 'Admin' : 'الأدمن'}
        </Button>
      )}
      <form action={logoutAction} className="flex">
        <Button
          variant="secondary"
          type="submit"
          aria-label={isEnglish ? 'Sign out' : 'تسجيل الخروج'}
          className="h-9 gap-1 px-2 text-sm sm:h-auto sm:px-3 sm:py-1.5"
        >
          <LogOut className="h-5 w-5 sm:hidden" aria-hidden="true" />
          <span className="hidden sm:inline">{isEnglish ? 'Sign out' : 'تسجيل الخروج'}</span>
        </Button>
      </form>
    </>
  );
}
