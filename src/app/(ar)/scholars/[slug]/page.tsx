import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { DetailCard, DetailShell } from "@/features/sections/components/detail-shell";
import { notFound } from "next/navigation";
import { getAllScholars, getScholarBySlug } from "@/features/scholars/services/scholars";
import { siteConfig } from "@/lib/site";
import { ContentReferences, getContentReferences } from "@/components/content/content-references";

type ScholarPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ScholarPageProps): Promise<Metadata> {
  const { slug } = await params;
  const scholar = await getScholarBySlug(slug);

  if (!scholar) {
    return { title: "العالم غير موجود" };
  }

  const description =
    scholar.bioAr ??
    scholar.bioEn ??
    `صفحة ${scholar.nameAr} ضمن قسم العلماء في ${siteConfig.shortName}.`;

  return {
    title: scholar.nameAr,
    description,
    alternates: { canonical: `/scholars/${scholar.slug}` },
    openGraph: {
      title: scholar.nameAr,
      description,
      type: "profile",
      url: `${siteConfig.url}/scholars/${scholar.slug}`,
      images: scholar.thumbnailUrl
        ? [{ url: scholar.thumbnailUrl }]
        : undefined,
    },
  };
}

export async function generateStaticParams() {
  const scholars = await getAllScholars();
  return scholars.map(scholar => ({ slug: scholar.slug }));
}

export default async function ScholarDetailPage({ params }: ScholarPageProps) {
  const { slug } = await params;
  const scholar = await getScholarBySlug(slug);

  if (!scholar) {
    notFound();
  }

  const references = getContentReferences(scholar.metadata);

  return (
    <DetailShell
      sectionHref="/scholars"
      sectionLabel="العلماء"
      groupId="know"
      title={scholar.nameAr}
      subtitle={scholar.nameEn ?? null}
    >
      <div className="space-y-8">
        <DetailCard className="space-y-6">

        {scholar.bioAr || scholar.bioEn ? (
          <div className="space-y-4 leading-8 text-brand-emeraldDeep/85">
            {scholar.bioAr?.split(/\n{2,}/).map((paragraph, index) => (
              <p key={`${scholar.slug}-bio-${index}`}>{paragraph}</p>
            ))}
            {scholar.bioEn && (
              <p dir="ltr" className="text-left">
                {scholar.bioEn}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-center leading-8 text-brand-emeraldDeep/85">
            <p>لا تتوفر في قاعدة البيانات الحالية سيرة موثقة منشورة لهذا العالم.</p>
            <p className="text-sm text-brand-emeraldDeep/60">
              لن ننسب إليه أقوالًا أو مؤلفات غير موثقة. تُعرض هنا فقط البيانات والروابط الرسمية المتاحة.
            </p>
          </div>
        )}

        <ContentReferences references={references} />

        {(scholar.websiteUrl || scholar.youtubeUrl) && (
          <div className="flex flex-wrap justify-center gap-3 border-t border-brand-gold/20 pt-6">
            {scholar.websiteUrl && (
              <Button
                href={scholar.websiteUrl}
                variant="outline"
                target="_blank"
                rel="noreferrer"
              >
                الموقع الرسمي
              </Button>
            )}
            {scholar.youtubeUrl && (
              <Button
                href={scholar.youtubeUrl}
                variant="outline"
                target="_blank"
                rel="noreferrer"
              >
                قناة يوتيوب
              </Button>
            )}
          </div>
        )}
        </DetailCard>
      </div>
    </DetailShell>
  );
}
