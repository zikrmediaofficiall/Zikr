'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_STORAGE_KEY, isLocale, localeMeta, type Locale } from '@/lib/i18n';
import { getOfflinePreference, saveOfflinePreference } from '@/lib/offline-settings';
import { localizePath } from '@/lib/i18n/paths';

type LanguageContextValue = {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  isEnglish: boolean;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
};

type LanguageProviderProps = {
  children: React.ReactNode;
  initialLocale?: Locale;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function getStoredLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function persistLocale(locale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {
    // IndexedDB remains the durable fallback when Web Storage is restricted.
  }
  void saveOfflinePreference(LOCALE_STORAGE_KEY, locale);
}

export function LanguageProvider({ children, initialLocale = DEFAULT_LOCALE }: LanguageProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      const hasServerLocale = initialLocale !== DEFAULT_LOCALE;
      if (!hasServerLocale) {
        const storedLocale = getStoredLocale();
        if (storedLocale !== DEFAULT_LOCALE) {
          if (!cancelled) {
            setLocaleState(storedLocale);
            persistLocale(storedLocale);
            router.refresh();
          }
        } else {
          const durableLocale = await getOfflinePreference<Locale>(LOCALE_STORAGE_KEY);
          if (!cancelled && isLocale(durableLocale)) {
            setLocaleState(durableLocale);
            if (durableLocale !== DEFAULT_LOCALE) {
              persistLocale(durableLocale);
              router.refresh();
            }
          }
        }
      }
      if (!cancelled) setIsHydrated(true);
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, [initialLocale, router]);

  useEffect(() => {
    if (!isHydrated) return;
    const meta = localeMeta[locale];
    document.documentElement.lang = meta.lang;
    document.documentElement.dir = meta.dir;
    document.documentElement.dataset.locale = locale;
    document.body.dir = meta.dir;
    document.body.dataset.locale = locale;
    persistLocale(locale);
  }, [locale, isHydrated]);

  const value = useMemo<LanguageContextValue>(() => {
    const dir = localeMeta[locale].dir;
    const setLocale = (nextLocale: Locale) => {
      if (nextLocale === locale) return;
      setLocaleState(nextLocale);
      persistLocale(nextLocale);
      // Locale lives in the URL, so switching navigates to the same page in the
      // other tree. The cookie stays as the remembered preference.
      const search = typeof window === 'undefined' ? '' : window.location.search;
      const hash = typeof window === 'undefined' ? '' : window.location.hash;
      router.push(`${localizePath(pathname, nextLocale)}${search}${hash}`);
    };

    return {
      locale,
      dir,
      isEnglish: locale === 'en',
      setLocale,
      toggleLocale: () => setLocale(locale === 'ar' ? 'en' : 'ar'),
    };
  }, [locale, pathname, router]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
