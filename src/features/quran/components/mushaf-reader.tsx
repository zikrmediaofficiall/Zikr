"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { MushafPage } from "@/lib/content/mushaf";

type Reciter = { code: string; name: string; template: string };
type TafsirRow = { s: number; a: number; t: string };

type ReaderProps = {
  initialPage: MushafPage;
  prevPage: MushafPage | null;
  nextPage: MushafPage | null;
  totalPages: number;
  reciters: Reciter[];
};

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
const toArabicNumber = (value: number) =>
  String(value)
    .split("")
    .map((digit) => ARABIC_DIGITS[Number(digit)] ?? digit)
    .join("");

type Pending = { page: MushafPage; direction: "next" | "prev" };

export function MushafReader({ initialPage, prevPage, nextPage, totalPages, reciters }: ReaderProps) {
  const [page, setPage] = useState<MushafPage>(initialPage);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [tafsir, setTafsir] = useState<Record<string, string> | null>(null);
  const [selected, setSelected] = useState<{ s: number; a: number; text: string } | null>(null);
  const [reciter, setReciter] = useState(reciters[0]?.code ?? "");
  const [playing, setPlaying] = useState(false);
  const cache = useRef(new Map<number, MushafPage>());
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const currentReciter = useMemo(() => reciters.find((row) => row.code === reciter) ?? reciters[0], [reciter, reciters]);

  useEffect(() => {
    cache.current.set(initialPage.page, initialPage);
    if (prevPage) cache.current.set(prevPage.page, prevPage);
    if (nextPage) cache.current.set(nextPage.page, nextPage);
  }, [initialPage, prevPage, nextPage]);

  const fetchPage = useCallback(async (number: number): Promise<MushafPage | null> => {
    if (number < 1 || number > totalPages) return null;
    const cached = cache.current.get(number);
    if (cached) return cached;
    try {
      const response = await fetch(`/mushaf/pages/${String(number).padStart(3, "0")}.json`, { cache: "force-cache" });
      if (!response.ok) return null;
      const data = (await response.json()) as MushafPage;
      cache.current.set(number, data);
      return data;
    } catch {
      return null;
    }
  }, [totalPages]);

  const loadTafsir = useCallback(async (number: number) => {
    try {
      const response = await fetch(`/mushaf/tafsir/${String(number).padStart(3, "0")}.json`, { cache: "force-cache" });
      if (!response.ok) return;
      const rows = (await response.json()) as TafsirRow[];
      setTafsir(Object.fromEntries(rows.map((row) => [`${row.s}:${row.a}`, row.t])));
    } catch {
      setTafsir({});
    }
  }, []);

  useEffect(() => {
    setTafsir(null);
    setSelected(null);
  }, [page.page]);

  const goTo = useCallback(
    async (target: number, direction: "next" | "prev") => {
      if (busy || target < 1 || target > totalPages) return;
      const data = await fetchPage(target);
      if (!data) return;
      setBusy(true);
      setPending({ page: data, direction });
      window.setTimeout(() => {
        setPage(data);
        setPending(null);
        setBusy(false);
        window.history.replaceState(null, "", `/mushaf/${data.page}`);
        void fetchPage(data.page + 1);
        void fetchPage(data.page - 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }, 460);
    },
    [busy, fetchPage, totalPages],
  );

  useEffect(() => {
    void fetchPage(page.page + 1);
    void fetchPage(page.page - 1);
  }, [page.page, fetchPage]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") void goTo(page.page + 1, "next");
      if (event.key === "ArrowRight") void goTo(page.page - 1, "prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page.page]);

  useEffect(() => {
    // Deep link: /mushaf/2?ayah=2:255 opens that ayah's tafsir.
    const param = new URLSearchParams(window.location.search).get("ayah");
    if (!param) return;
    const [surah, ayah] = param.split(":").map(Number);
    const row = initialPage.ayahs.find((item) => item.s === surah && item.a === ayah);
    if (row) void openAyah(row.s, row.a, row.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAyah = async (surah: number, ayah: number, text: string) => {
    setSelected({ s: surah, a: ayah, text });
    if (!tafsir) await loadTafsir(page.page);
  };

  const toggleAudio = () => {
    const element = audio.current;
    if (!element) return;
    if (element.paused) {
      void element.play();
      setPlaying(true);
    } else {
      element.pause();
      setPlaying(false);
    }
  };

  const surahForAudio = selected?.s ?? page.ayahs[0]?.s ?? 1;
  const audioUrl = currentReciter
    ? `${currentReciter.template}/${String(surahForAudio).padStart(3, "0")}.mp3`
    : null;

  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0) void goTo(page.page + 1, "next");
    else void goTo(page.page - 1, "prev");
  };

  return (
    <div className="mx-auto max-w-3xl px-3 pt-4">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-brand-cream/60">
        <Link href="/mushaf" className="rounded-full border border-brand-gold/25 px-3 py-1.5 text-brand-gold transition-colors hover:border-brand-gold/60">
          فهرس المصحف
        </Link>
        <span>
          جزء {toArabicNumber(page.juz ?? 0)} · صفحة {toArabicNumber(page.page)} من {toArabicNumber(totalPages)}
        </span>
        <Link href={`/quran/${page.surahs[0]?.id ?? 1}`} className="rounded-full border border-brand-cream/15 px-3 py-1.5 transition-colors hover:border-brand-gold/40 hover:text-brand-gold">
          السورة كاملة
        </Link>
      </div>

      <div className="mushaf-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <article key={page.page} className={`mushaf-leaf ${pending ? `mushaf-leaf-${pending.direction === "next" ? "out-next" : "out-prev"}` : ""}`}>
          <MushafLeaf page={page} totalPages={totalPages} onAyah={openAyah} />
        </article>
        {pending ? (
          <article className={`mushaf-leaf mushaf-leaf-overlay mushaf-leaf-${pending.direction === "next" ? "in-next" : "in-prev"}`}>
            <MushafLeaf page={pending.page} totalPages={totalPages} onAyah={() => {}} />
          </article>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void goTo(page.page - 1, "prev")}
          disabled={page.page <= 1 || busy}
          className="rounded-full border border-brand-gold/25 px-4 py-2 text-sm text-brand-gold transition-colors hover:border-brand-gold/60 disabled:opacity-30"
        >
          الصفحة السابقة
        </button>
        <span className="text-xs text-brand-cream/40">اضغط على آية لتفسيرها</span>
        <button
          type="button"
          onClick={() => void goTo(page.page + 1, "next")}
          disabled={page.page >= totalPages || busy}
          className="rounded-full border border-brand-gold/25 px-4 py-2 text-sm text-brand-gold transition-colors hover:border-brand-gold/60 disabled:opacity-30"
        >
          الصفحة التالية
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-brand-gold/20 bg-[#0a1512] p-3 text-sm">
        <button
          type="button"
          onClick={toggleAudio}
          className="rounded-full bg-brand-gold/15 px-4 py-2 text-brand-gold transition-colors hover:bg-brand-gold/25"
        >
          {playing ? "إيقاف التلاوة" : `تلاوة سورة ${page.surahs.find((row) => row.id === surahForAudio)?.name ?? ""}`}
        </button>
        <select
          value={reciter}
          onChange={(event) => {
            setReciter(event.target.value);
            setPlaying(false);
            audio.current?.pause();
          }}
          className="min-w-0 flex-1 rounded-full border border-brand-cream/15 bg-transparent px-3 py-2 text-brand-cream/80"
        >
          {reciters.map((row) => (
            <option key={row.code} value={row.code} className="bg-[#0a1512]">
              {row.name}
            </option>
          ))}
        </select>
        {audioUrl ? (
          <audio
            ref={audio}
            src={audioUrl}
            preload="none"
            onEnded={() => setPlaying(false)}
            onPause={() => setPlaying(false)}
            className="hidden"
          />
        ) : null}
      </div>

      {selected ? (
        <div className="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto rounded-t-3xl border-t border-brand-gold/30 bg-[#08120f] p-5 shadow-[0_-20px_60px_rgba(0,0,0,0.6)]">
          <div className="mx-auto max-w-2xl space-y-3">
            <div className="flex items-center justify-between text-xs text-brand-cream/50">
              <span>
                سورة {page.surahs.find((row) => row.id === selected.s)?.name ?? ""} · آية {toArabicNumber(selected.a)}
              </span>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full border border-brand-cream/20 px-3 py-1 text-brand-cream/70">
                إغلاق
              </button>
            </div>
            <p className="font-arabic text-lg leading-9 text-brand-gold">{selected.text}</p>
            <p className="text-sm leading-8 text-brand-cream/75">
              {tafsir ? tafsir[`${selected.s}:${selected.a}`] ?? "التفسير غير متاح لهذه الآية." : "بنحمّل التفسير…"}
            </p>
            <p className="text-[11px] text-brand-cream/40">التفسير: التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MushafLeaf({
  page,
  totalPages,
  onAyah,
}: {
  page: MushafPage;
  totalPages: number;
  onAyah: (surah: number, ayah: number, text: string) => void;
}) {
  let previousSurah = 0;
  return (
    <div className="mushaf-paper">
      <div className="mushaf-frame">
        <div className="mushaf-text">
          {page.ayahs.map((ayah) => {
            const startsSurah = ayah.s !== previousSurah;
            const surah = page.surahs.find((row) => row.id === ayah.s);
            previousSurah = ayah.s;
            return (
              <span key={`${ayah.s}-${ayah.a}`}>
                {startsSurah ? (
                  <>
                    <span className="mushaf-surah-band">
                      <span className="mushaf-surah-name">سورة {surah?.name ?? ""}</span>
                    </span>
                    {ayah.b === 1 ? <span className="mushaf-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span> : null}
                  </>
                ) : null}
                <span
                  className="mushaf-ayah"
                  role="button"
                  tabIndex={0}
                  onClick={() => onAyah(ayah.s, ayah.a, ayah.t)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") onAyah(ayah.s, ayah.a, ayah.t);
                  }}
                >
                  {ayah.t}
                  <span className="mushaf-ayah-number">{toArabicNumber(ayah.a)}</span>
                  {ayah.sajda === 1 ? (
                    <span className="mushaf-sajda" title="موضع سجدة">
                      ۩
                    </span>
                  ) : null}
                </span>{" "}
              </span>
            );
          })}
        </div>
        <div className="mushaf-footer">
          <span>{toArabicNumber(page.page)}</span>
          <span className="text-[10px] tracking-[0.3em] text-[#8a7443]">ذِكرٌ</span>
          <span>{toArabicNumber(totalPages)}</span>
        </div>
      </div>
    </div>
  );
}
