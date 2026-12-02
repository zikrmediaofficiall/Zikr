import assert from "node:assert/strict";
import { resolveOccasionDate } from "../../src/lib/occasions/dates";

// A one-off Gregorian date resolves exactly and reports whole days away.
const from = new Date("2026-12-02T09:00:00Z");
const oneOff = resolveOccasionDate({ kind: "gregorian", date: "2026-12-20" }, from);
assert.equal(oneOff.date, "2026-12-20");
assert.equal(oneOff.daysAway, 18);

// Today is zero days away, not one.
assert.equal(resolveOccasionDate({ kind: "gregorian", date: "2026-12-02" }, from).daysAway, 0);

// A past one-off keeps a negative distance so the caller can filter it out.
assert.ok((resolveOccasionDate({ kind: "gregorian", date: "2026-11-01" }, from).daysAway ?? 0) < 0);

// A recurring Hijri date resolves forward to a real Gregorian date within one Hijri year.
const ramadan = resolveOccasionDate({ kind: "hijri", hijriMonth: 9, hijriDay: 1 }, from);
assert.match(ramadan.date ?? "", /^\d{4}-\d{2}-\d{2}$/);
assert.ok((ramadan.daysAway ?? 999) >= 0 && (ramadan.daysAway ?? 999) <= 400);
assert.ok(new Date(`${ramadan.date}T00:00:00Z`).getTime() >= from.getTime());

// A month without a day resolves to the first day of that month.
const monthOnly = resolveOccasionDate({ kind: "hijri", hijriMonth: 9, hijriDay: null }, from);
assert.equal(monthOnly.date, ramadan.date);

// Malformed input never throws; it reports "unresolved".
assert.deepEqual(resolveOccasionDate({ kind: "gregorian", date: "20-12-2026" }, from), { date: null, daysAway: null });

console.log("occasion date tests passed");
