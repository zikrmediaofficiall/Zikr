import Link from "next/link";
import { requireAdminPermission } from "@/features/admin/services/admin";
import { readAdminRows } from "@/features/admin/services/safe-read";
import { createOccasionAction, toggleOccasionPublishedAction } from "./actions";

export const dynamic = "force-dynamic";

type OccasionRow = {
  id: string;
  slug: string;
  title_ar: string;
  hijri_month: number | null;
  hijri_day: number | null;
  gregorian_date: string | null;
  is_published: boolean;
  sort_order: number;
};

function dateLabel(row: OccasionRow): string {
  if (row.hijri_month && row.hijri_day) return `${row.hijri_day}/${row.hijri_month} هجري`;
  if (row.hijri_month) return `شهر ${row.hijri_month} هجري`;
  return row.gregorian_date ?? "—";
}

export default async function AdminOccasionsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdminPermission("content.manage");
  const { error } = await searchParams;

  const read = await readAdminRows<OccasionRow>(
    "/rest/v1/occasions?select=id,slug,title_ar,hijri_month,hijri_day,gregorian_date,is_published,sort_order&order=sort_order.asc,title_ar.asc&limit=200",
  );
  const rows = read.rows;
  const published = rows.filter((row) => row.is_published).length;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-brand-gold">المناسبات</h1>
        <p className="mt-2 text-sm text-brand-cream/60">
          المناسبات التي تُربط بها الأذكار والأدعية والمقالات. المناسبة تُنشأ غير منشورة، ولا تظهر للزوّار قبل النشر.
        </p>
      </header>

      {error ? (
        <p role="alert" className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      <section className="mb-6 rounded-3xl border border-brand-gold/10 bg-black/15 p-5">
        <h2 className="text-lg font-bold text-brand-gold">إضافة مناسبة</h2>
        <form action={createOccasionAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-brand-cream/60">
            المعرّف (إنجليزي)
            <input name="slug" required placeholder="ramadan" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            الاسم بالعربية
            <input name="title_ar" required placeholder="رمضان" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            الاسم بالإنجليزية (اختياري)
            <input name="title_en" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            الترتيب
            <input name="sort_order" inputMode="numeric" defaultValue="0" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            الشهر الهجري (1–12)
            <input name="hijri_month" inputMode="numeric" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            اليوم الهجري (1–30)
            <input name="hijri_day" inputMode="numeric" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60">
            تاريخ ميلادي لمرة واحدة (YYYY-MM-DD)
            <input name="gregorian_date" placeholder="2027-03-20" className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <label className="text-xs text-brand-cream/60 sm:col-span-2">
            وصف مختصر
            <textarea name="description_ar" rows={2} className="mt-1 w-full rounded-xl border border-brand-gold/20 bg-black/30 px-3 py-2 text-sm text-brand-cream" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-4 py-2 text-sm text-brand-gold">
              إنشاء
            </button>
          </div>
        </form>
        <p className="mt-3 text-[11px] text-brand-cream/40">
          حدد تاريخًا هجريًا متكررًا أو تاريخًا ميلاديًا لمرة واحدة؛ أحدهما مطلوب.
        </p>
      </section>

      <section className="rounded-3xl border border-brand-gold/10 bg-black/15 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-brand-gold">القائمة</h2>
          <p className="text-xs text-brand-cream/50">
            {rows.length} مناسبة · منشورة {published}
          </p>
        </div>
        {!read.ok ? (
          <p className="mt-3 text-sm text-red-200">تعذر قراءة المناسبات الآن.</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-sm text-brand-cream/50">لا توجد مناسبات بعد.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="text-xs text-brand-cream/50">
                <tr>
                  <th className="px-3 py-2">المناسبة</th>
                  <th className="px-3 py-2">التاريخ</th>
                  <th className="px-3 py-2">الحالة</th>
                  <th className="px-3 py-2">إجراء</th>
                </tr>
              </thead>
              <tbody className="text-brand-cream/80">
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-brand-gold/10">
                    <td className="px-3 py-2">
                      <span className="font-bold">{row.title_ar}</span>
                      <span className="ms-2 text-[11px] text-brand-cream/40">{row.slug}</span>
                    </td>
                    <td className="px-3 py-2 text-xs text-brand-cream/60">{dateLabel(row)}</td>
                    <td className="px-3 py-2">{row.is_published ? "منشورة" : "مسودة"}</td>
                    <td className="px-3 py-2">
                      <form action={toggleOccasionPublishedAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="is_published" value={row.is_published ? "false" : "true"} />
                        <button type="submit" className="rounded-full border border-brand-gold/30 px-3 py-1 text-xs text-brand-gold hover:bg-brand-gold/10">
                          {row.is_published ? "إلغاء النشر" : "نشر"}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-6 text-xs text-brand-cream/40">
        العودة إلى <Link className="text-brand-gold" href="/admin">لوحة التحكم</Link>
      </p>
    </main>
  );
}
