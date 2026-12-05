'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Reciter } from '@/features/quran/types/quran';

function normalize(value: string): string {
  return value
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

export function ReciterSearch({ reciters }: { reciters: Reciter[] }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return reciters;
    return reciters.filter(
      (r) => normalize(r.nameAr).includes(q) || normalize(r.nameEn).includes(q),
    );
  }, [query, reciters]);

  return (
    <>
      <section className="flex gap-2">
        <Input
          type="search"
          placeholder="ابحث عن قارئ..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1"
          dir="rtl"
          aria-label="ابحث عن قارئ"
        />
      </section>

      <p className="text-sm arabic-muted" role="status">
        {query
          ? `${filtered.length} قارئ من ${reciters.length}`
          : `${reciters.length} قارئ متاح`}
      </p>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((reciter) => (
          <Card
            key={reciter.id}
            className="p-6 space-y-4 text-center hover:border-brand-gold/50 transition-all"
          >
            <div
              className="w-14 h-14 rounded-full bg-brand-gold/10 border border-brand-gold/20 mx-auto flex items-center justify-center"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="w-7 h-7 text-brand-gold/60"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-brand-gold">{reciter.nameAr}</h2>
              <p className="text-sm text-brand-cream/60" dir="ltr">
                {reciter.nameEn}
              </p>
            </div>
            <Link href={`/reciters/${reciter.id}`}>
              <Button variant="secondary" className="w-full">
                استمع للتلاوات
              </Button>
            </Link>
          </Card>
        ))}
        {filtered.length === 0 ? (
          <div className="col-span-full text-center py-8 arabic-muted">
            لم يتم العثور على قارئ بهذا الاسم.
          </div>
        ) : null}
      </section>
    </>
  );
}
