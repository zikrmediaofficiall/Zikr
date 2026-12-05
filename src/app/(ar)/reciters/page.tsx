import { Container } from '@/components/ui/container';
import { ReciterSearch } from '@/features/quran/components/reciter-search';
import { reciters as fallbackReciters } from '@/features/quran/data/fallback';
import { getRecitersFromDb } from '@/features/quran/services/quran-server';
import type { Reciter } from '@/features/quran/types/quran';

export const revalidate = 86400;

function fallbackList(): Reciter[] {
  return fallbackReciters.map((reciter) => ({
    id: reciter.id,
    nameAr: reciter.nameAr,
    nameEn: reciter.nameEn,
    code: reciter.code,
    baseUrlTemplate: reciter.baseUrlTemplate,
    type: reciter.type,
  }));
}

export default async function RecitersPage() {
  const reciters = (await getRecitersFromDb()) ?? fallbackList();

  return (
    <Container className="py-12 space-y-10">
      <section className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-brand-gold">القراء الكرام</h1>
        <p className="max-w-2xl mx-auto text-lg leading-8 arabic-muted">
          استمع لأشهر القراء والمقرئين المعروفين بجودة قراءتهم للقرآن الكريم. هذه صفحة استماع تفاعلية وليست صفحة محتوى تحريري.
        </p>
      </section>

      <ReciterSearch reciters={reciters} />
    </Container>
  );
}
