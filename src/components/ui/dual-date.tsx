'use client';

import { useEffect, useState } from 'react';

/**
 * Today, in both calendars.
 *
 * The Gregorian date and the Hijri date belong together on an Islamic site: a
 * reader checking «ما تاريخ اليوم» expects both. The public pages are
 * prerendered at build time, so the date is resolved in the browser instead of
 * being frozen into the HTML — a build-time date would be wrong the next day.
 *
 * Umm al-Qura is the calendar Saudi Arabia uses and the one Egyptian readers
 * recognise for Islamic dates; the Gregorian side follows the reader's locale.
 */
function format(locale: 'ar' | 'en', date: Date) {
  // Arabic-Indic digits are asked for explicitly: the default numbering system
  // of 'ar-EG' varies with the ICU build, and the two dates sat next to each
  // other in different digits on the live page.
  const gregorian = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(locale === 'ar' ? { numberingSystem: 'arab' } : {}),
  }).format(date);

  const hijri = new Intl.DateTimeFormat(`${locale === 'ar' ? 'ar' : 'en'}-SA-u-ca-islamic-umalqura`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(locale === 'ar' ? { numberingSystem: 'arab' } : {}),
  }).format(date);

  return { gregorian, hijri };
}

export function DualDate({
  locale = 'ar',
  className = '',
}: {
  locale?: 'ar' | 'en';
  className?: string;
}) {
  const [today, setToday] = useState<{ gregorian: string; hijri: string; iso: string } | null>(null);

  useEffect(() => {
    const now = new Date();
    const formatted = format(locale, now);
    setToday({ ...formatted, iso: now.toISOString().slice(0, 10) });
  }, [locale]);

  // The prerendered HTML carries the labels only; the numbers arrive with the
  // browser's own clock, so the markup is identical on every render.
  return (
    <p className={`dual-date ${className}`.trim()} aria-live="polite">
      <time dateTime={today?.iso}>
        <span className="dual-date-gregorian">{today?.gregorian ?? (locale === 'ar' ? 'التاريخ الميلادي' : 'Gregorian date')}</span>
        <span aria-hidden="true" className="dual-date-sep">
          ·
        </span>
        <span className="dual-date-hijri">
          <span className="dual-date-hijri-label">{locale === 'ar' ? 'هجريًا' : 'Hijri'}</span>{' '}
          {today?.hijri ?? (locale === 'ar' ? 'التاريخ الهجري' : 'Hijri date')}
        </span>
      </time>
    </p>
  );
}
