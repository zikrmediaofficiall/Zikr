export type SourceItem = {
  externalId: string;
  title: string | null;
  body: string | null;
  sourceUrl: string;
  metadata: Record<string, unknown>;
};

export type SourceParseSkipReason = "catalog_only_source" | "parser_not_implemented";

export type SourceParseOutcome =
  | { kind: "items"; items: SourceItem[] }
  | { kind: "skipped"; reason: SourceParseSkipReason };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getSourceParserSkipReason(
  source: { parser_key: string },
): SourceParseSkipReason | null {
  if (source.parser_key === "alquran_cloud") return "catalog_only_source";
  if (source.parser_key === "quran_foundation_v4") return null;
  return "parser_not_implemented";
}

function parseQuranFoundationChapters(
  payload: unknown,
  retrievedAt: string,
): SourceItem[] {
  if (!isRecord(payload) || !Array.isArray(payload.chapters)) {
    throw new Error("Quran Foundation chapters response has an unexpected shape.");
  }
  if (payload.chapters.length === 0) {
    throw new Error("Quran Foundation returned an empty chapter catalog.");
  }

  return payload.chapters.map((rawChapter, index) => {
    if (!isRecord(rawChapter)) {
      throw new Error(`Quran Foundation chapter at index ${index} is invalid.`);
    }

    const id = rawChapter.id;
    const chapterId =
      typeof id === "number" && Number.isInteger(id) && id > 0
        ? String(id)
        : typeof id === "string" && /^[1-9]\d*$/.test(id)
          ? id
          : null;
    if (!chapterId) {
      throw new Error(`Quran Foundation chapter at index ${index} has no valid id.`);
    }

    const nameArabic =
      typeof rawChapter.name_arabic === "string" ? rawChapter.name_arabic.trim() : "";
    const nameSimple =
      typeof rawChapter.name_simple === "string" ? rawChapter.name_simple.trim() : "";
    const nameComplex =
      typeof rawChapter.name_complex === "string" ? rawChapter.name_complex.trim() : "";
    const title = [nameArabic || nameComplex, nameSimple]
      .filter((part, partIndex, parts) => Boolean(part) && parts.indexOf(part) === partIndex)
      .join(" — ");

    if (!title) {
      throw new Error(`Quran Foundation chapter ${chapterId} has no usable name.`);
    }

    return {
      externalId: `chapter-${chapterId}`,
      title,
      // /chapters is a metadata endpoint; Quran text is not fabricated here.
      body: null,
      sourceUrl: `https://quran.com/${chapterId}`,
      metadata: {
        provider: "quran_foundation",
        providerChapterId: Number(chapterId),
        nameArabic: nameArabic || null,
        nameSimple: nameSimple || null,
        nameComplex: nameComplex || null,
        revelationPlace:
          typeof rawChapter.revelation_place === "string"
            ? rawChapter.revelation_place
            : null,
        revelationOrder:
          typeof rawChapter.revelation_order === "number"
            ? rawChapter.revelation_order
            : null,
        versesCount:
          typeof rawChapter.verses_count === "number"
            ? rawChapter.verses_count
            : null,
        bismillahPre:
          typeof rawChapter.bismillah_pre === "boolean"
            ? rawChapter.bismillah_pre
            : null,
        pages: Array.isArray(rawChapter.pages) ? rawChapter.pages : null,
        retrievedAt,
      },
    };
  });
}

/**
 * A successful HTTP request is not an ingestion unless a reviewed parser
 * produces records that remain pending editorial review.
 */
export function parseSourceItems(
  source: { parser_key: string },
  payload: unknown,
  retrievedAt: string,
): SourceParseOutcome {
  const skipReason = getSourceParserSkipReason(source);
  if (skipReason) return { kind: "skipped", reason: skipReason };

  if (source.parser_key === "quran_foundation_v4") {
    return {
      kind: "items",
      items: parseQuranFoundationChapters(payload, retrievedAt),
    };
  }

  return { kind: "skipped", reason: "parser_not_implemented" };
}

export type SourceAgentRunStatus = "succeeded" | "partial" | "failed";

/**
 * A run with unsupported/catalog-only sources is not a full success even when
 * no request threw. Keep the database status inside its declared CHECK set.
 */
export function getSourceAgentRunStatus(summary: {
  queued: number;
  skipped: number;
  failed: number;
}): SourceAgentRunStatus {
  if (summary.failed > 0) return summary.queued > 0 ? "partial" : "failed";
  if (summary.skipped > 0) return "partial";
  return "succeeded";
}
