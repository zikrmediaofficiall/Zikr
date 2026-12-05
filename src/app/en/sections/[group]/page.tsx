import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_CATALOG } from "@/lib/navigation/catalog";
import { SectionLanding } from "@/features/sections/components/section-landing";

export const dynamic = "force-static";
export const revalidate = false;

export function generateStaticParams() {
  return SITE_CATALOG.map((group) => ({ group: group.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ group: string }> }): Promise<Metadata> {
  const { group } = await params;
  const found = SITE_CATALOG.find((candidate) => candidate.id === group);
  if (!found) return {};
  return {
    title: `${found.en} | ZIKR sections`,
    description: found.descriptionEn,
    alternates: { canonical: `/en/sections/${found.id}` },
  };
}

export default async function SectionPage({ params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  if (!SITE_CATALOG.some((candidate) => candidate.id === group)) notFound();
  return <SectionLanding groupId={group} isEnglish />;
}
