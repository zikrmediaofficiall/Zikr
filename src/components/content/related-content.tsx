import { Container } from '@/components/ui/container';
import { groupRelated, typeLabel } from '@/features/relations/services/relations';
import type { RelatedItem } from '@/features/relations/types';
import type { Locale } from '@/lib/i18n';
import Link from "next/link";
import {
  getRelatedContent,
  relatedContentHref,
  type RelatedContentType,
} from "@/features/relations/services/related-content";

const TYPE_LABELS: Record<RelatedContentType, { ar: string; en: string }> = {
  article: { ar: "مقال", en: "Article" },
  dua: { ar: "دعاء", en: "Supplication" },
  video: { ar: "فيديو", en: "Video" },
  occasion: { ar: "مناسبة", en: "Occasion" },
};

type RelatedContentProps = {
  type: RelatedContentType;
  slug: string;
  isEnglish: boolean;
};

/**
 * The "related" block for a detail page. Links come from the topic pass, so the block stays
 * empty until content actually shares a subject with something else.
 */
export async function RelatedContent({ type, slug, isEnglish }: RelatedContentProps) {
  const links = await getRelatedContent(type, slug, { limit: 10 });
  if (links.length === 0) return null;

  const material = links.filter(link => link.type !== "occasion").slice(0, 6);
  const occasions = links.filter(link => link.type === "occasion").slice(0, 4);
  if (material.length === 0 && occasions.length === 0) return null;

  return (
    <section className="space-y-4" aria-label={isEnglish ? "Related content" : "محتوى ذو صلة"}>
      {material.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-brand-gold">
            {isEnglish ? "Related content" : "محتوى ذو صلة"}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {material.map(link => (
              <li key={`${link.type}-${link.slug}`}>
                <Link
                  href={relatedContentHref(link)}
                  className="block rounded-2xl border border-brand-gold/15 bg-black/20 p-4 transition hover:border-brand-gold/40 hover:bg-brand-gold/5"
                >
                  <span className="text-[11px] text-brand-cream/50">
                    {TYPE_LABELS[link.type][isEnglish ? "en" : "ar"]}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-brand-cream/90">{link.titleAr}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {occasions.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-brand-cream/60">
            {isEnglish ? "Related occasions" : "مناسبات مرتبطة"}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {occasions.map(link => (
              <li key={`occasion-${link.slug}`}>
                <Link
                  href={relatedContentHref(link)}
                  className="rounded-full border border-brand-gold/25 px-3 py-1 text-xs text-brand-gold hover:bg-brand-gold/10"
                >
                  {link.titleAr}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** Relation-layer list used by the ayah and hadith pages. */
type RelationListProps = {
  items: readonly RelatedItem[];
  locale?: Locale;
  title?: string;
  className?: string;
};

function RelationList({ items, locale = 'ar', title, className }: RelationListProps) {
  const groups = groupRelated(items);
  if (groups.length === 0) return null;
  const isEnglish = locale === 'en';
  const heading = title ?? (isEnglish ? 'Related content' : 'محتوى ذو صلة');

  return (
    <section className={className ?? 'space-y-6'} aria-labelledby='related-content-heading'>
      <h2 id='related-content-heading' className='text-2xl font-bold text-brand-gold'>
        {heading}
      </h2>
      {groups.map((group) => (
        <div key={group.type} className='space-y-3'>
          <h3 className='text-sm font-semibold uppercase tracking-wide text-muted-foreground'>
            {typeLabel(group.type, locale)}
          </h3>
          <ul className='grid gap-3 sm:grid-cols-2'>
            {group.items.map((item) => (
              <li key={`${item.type}:${item.id}`}>
                <Link
                  href={item.href}
                  className='block rounded-xl border border-border/60 bg-card/60 p-4 transition-colors hover:border-brand-gold/60'
                >
                  <span className='block font-semibold text-foreground'>{item.title}</span>
                  {item.subtitle ? (
                    <span className='mt-1 block text-sm text-muted-foreground'>{item.subtitle}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Wraps the relation list so pages keep a consistent container and spacing. */
export function RelatedContentSection(props: RelationListProps) {
  if (props.items.length === 0) return null;
  return (
    <Container className='pb-16'>
      <RelationList {...props} />
    </Container>
  );
}
