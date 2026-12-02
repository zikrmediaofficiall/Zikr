'use client';

import { usePathname } from 'next/navigation';
import { EditorialDepth } from './editorial-depth';
import { EditorialUtilityDepth } from './editorial-utility-depth';
import { ContentExpansion } from './content-expansion';
import { InAppHidden } from '@/components/layout/in-app-hidden';
import type { Locale } from '@/lib/i18n';

/**
 * The below-the-fold editorial guide for the current path.
 *
 * These blocks are keyed by the request path, which a static layout cannot know.
 * Rendering them on the client keeps page content, headings and metadata in the
 * server HTML while letting the shell itself render statically. They are already
 * marked content-visibility:auto, so nothing above the fold depends on them.
 */
export function EditorialBlocks({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? '';
  if (!pathname.trim()) return null;

  return (
    <InAppHidden>
      <EditorialDepth pathname={pathname} locale={locale} />
      <EditorialUtilityDepth pathname={pathname} locale={locale} />
      <ContentExpansion pathname={pathname} locale={locale} />
    </InAppHidden>
  );
}
