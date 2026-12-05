"use server";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";

import { createPlan, markDayDone } from "@/features/plans/services/plan-store";

export async function createPlanAction(formData: FormData) {
  const kind = String(formData.get("kind") ?? "khatm");
  const paceKind = String(formData.get("pace") ?? "days");
  const value = Number(formData.get("value") ?? 30);
  const number = Number(formData.get("number") ?? 1);
  const startDate = String(formData.get("startDate") ?? new Date().toISOString().slice(0, 10));

  let surahAyahs = 0;
  if (kind === "surah") {
    const index = JSON.parse(
      await readFile(path.join(process.cwd(), "public", "mushaf", "index.json"), "utf8"),
    ) as { surahs: { id: number; ayahs: number }[] };
    surahAyahs = index.surahs.find((row) => row.id === number)?.ayahs ?? 0;
  }

  const target =
    kind === "juz"
      ? ({ kind: "juz", juz: number } as const)
      : kind === "surah"
        ? ({ kind: "surah", surah: number, ayahs: surahAyahs } as const)
        : ({ kind: "khatm" } as const);

  const pace =
    paceKind === "pages"
      ? ({ kind: "pages_per_day", pages: value } as const)
      : ({ kind: "days", days: value } as const);

  await createPlan({ kind: kind === "juz" ? "hifz" : kind === "surah" ? "surah" : "khatm", target, pace, startDate });
  revalidatePath("/plans");
}

export async function completeDayAction(formData: FormData) {
  const planId = String(formData.get("planId") ?? "");
  const dayIndex = Number(formData.get("dayIndex") ?? 0);
  if (planId && dayIndex) await markDayDone(planId, dayIndex);
  revalidatePath("/plans");
}
