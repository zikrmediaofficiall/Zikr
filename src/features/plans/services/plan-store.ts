import "server-only";

import { createClient } from "@/lib/supabase/server";
import { generatePlan, nextDay, pageFor, type PlanDay, type PlanPace, type PlanTarget } from "@/lib/plans/generate";

export type StoredPlan = {
  id: string;
  kind: string;
  title: string;
  status: string;
  start_date: string;
  target: PlanTarget;
  pace: PlanPace;
  days: { day_index: number; due_date: string; amount: number; unit: string; label: string; status: string; page?: number }[];
};

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

export function planTitle(target: PlanTarget, pace: PlanPace): string {
  const base =
    target.kind === "juz"
      ? `حفظ الجزء ${target.juz}`
      : target.kind === "surah"
        ? `خطة سورة رقم ${target.surah}`
        : target.kind === "range"
          ? `خطة الآيات ${target.from}–${target.to}`
          : "ختمة المصحف";
  const speed =
    pace.kind === "days"
      ? `في ${pace.days} يوم`
      : pace.kind === "pages_per_day"
        ? `${pace.pages} صفحة يوميًا`
        : `${pace.ayahs} آية يوميًا`;
  return `${base} · ${speed}`;
}

export async function createPlan(input: {
  kind: "hifz" | "wird" | "khatm" | "surah" | "range" | "kids";
  target: PlanTarget;
  pace: PlanPace;
  startDate: string;
  audience?: "adult" | "kids";
}): Promise<{ planId?: string; error?: string }> {
  const session = await currentUser();
  if (!session) return { error: "لازم تسجل الدخول الأول." };
  const { supabase, user } = session;

  let days: PlanDay[];
  try {
    days = generatePlan(input.target, input.pace, input.startDate);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "خطة غير صالحة." };
  }

  const { data: plan, error: planError } = await supabase
    .from("user_plans")
    .insert({
      user_id: user.id,
      kind: input.kind,
      target: input.target,
      pace: input.pace,
      start_date: input.startDate,
      audience: input.audience ?? "adult",
      title: planTitle(input.target, input.pace),
    })
    .select("id")
    .single();

  if (planError || !plan) return { error: planError?.message ?? "مقدرناش نحفظ الخطة." };

  const rows = days.map((day) => ({
    plan_id: plan.id,
    user_id: user.id,
    day_index: day.index,
    due_date: day.date,
    amount: day.amount,
    unit: day.unit,
    label: day.label,
  }));
  const { error: daysError } = await supabase.from("plan_days").insert(rows);
  if (daysError) return { error: daysError.message };
  return { planId: plan.id };
}

export async function getActivePlan(): Promise<{ plan: StoredPlan | null; today: PlanDay | null; loggedIn: boolean }> {
  const session = await currentUser();
  if (!session) return { plan: null, today: null, loggedIn: false };
  const { supabase } = session;

  const { data: plan } = await supabase
    .from("user_plans")
    .select("id, kind, title, status, start_date, target, pace")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!plan) return { plan: null, today: null, loggedIn: true };

  const { data: days } = await supabase
    .from("plan_days")
    .select("day_index, due_date, amount, unit, label, status")
    .eq("plan_id", plan.id)
    .order("day_index", { ascending: true });
  if (!days?.length) return { plan: null, today: null, loggedIn: true };

  const today = new Date().toISOString().slice(0, 10);
  const completed = days.filter((day) => day.status === "done").map((day) => day.day_index);
  // The day's first page is derived from the days before it, so plans stored
  // before the page link existed still get one.
  let offset = 0;
  const schedule = days.map((day) => {
    const unit = day.unit as "page" | "ayah";
    const row = {
      index: day.day_index,
      date: day.due_date,
      amount: day.amount,
      unit,
      label: day.label,
      ...(unit === "page" ? { page: pageFor(plan.target as PlanTarget, offset) } : {}),
    };
    offset += day.amount;
    return row;
  });
  return {
    plan: { ...plan, target: plan.target as PlanTarget, pace: plan.pace as PlanPace, days } as StoredPlan,
    today: nextDay(schedule, completed, today),
    loggedIn: true,
  };
}

export async function markDayDone(planId: string, dayIndex: number): Promise<{ ok: boolean; error?: string }> {
  const session = await currentUser();
  if (!session) return { ok: false, error: "لازم تسجل الدخول." };
  const { supabase } = session;
  const { error } = await supabase
    .from("plan_days")
    .update({ status: "done", completed_at: new Date().toISOString() })
    .eq("plan_id", planId)
    .eq("day_index", dayIndex);
  return error ? { ok: false, error: error.message } : { ok: true };
}
