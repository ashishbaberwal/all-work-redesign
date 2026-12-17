import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupItems, needsAction, summaryCounts, relativeDue, daysUntil, sectionOf } from "../logic.js";

const { today, items } = JSON.parse(readFileSync(new URL("../data/work-items.json", import.meta.url)));
assert.equal(today, "2026-11-20");

const g = groupItems(items, today);
const counts = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.length]));
assert.deepEqual(counts, { late: 10, blocked: 3, today: 5, next7: 12, later: 11, done: 9 });
assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), items.length);

// Needs action = 13, and each job appears once.
const na = needsAction(g);
assert.equal(na.length, 13);
assert.equal(new Set(na.map((i) => i.id)).size, 13);
assert.deepEqual(summaryCounts(g), { needsAction: 13, today: 5, next7: 12 });

// One blocked job is also late: it sits in late and keeps its blocked status.
const lateBlocked = g.late.filter((i) => i.status === "blocked");
assert.equal(lateBlocked.length, 1);

// Sorting: due ascending, then priority.
for (const list of Object.values(g)) {
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].due <= list[i].due);
}

// Boundaries and wording.
assert.equal(daysUntil("2026-11-27", today), 7);
assert.equal(sectionOf({ status: "todo", due: "2026-11-27" }, today), "next7");
assert.equal(sectionOf({ status: "todo", due: "2026-11-28" }, today), "later");
assert.equal(sectionOf({ status: "done", due: "2026-11-01" }, today), "done");
assert.equal(relativeDue("2026-11-17", today), "3 days late");
assert.equal(relativeDue("2026-11-19", today), "1 day late");
assert.equal(relativeDue("2026-11-20", today), "Today");
assert.equal(relativeDue("2026-11-24", today), "in 4 days");

console.log("logic tests passed", counts);
