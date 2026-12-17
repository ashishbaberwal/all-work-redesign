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

// ---- Filters and chase counts ----
import { filterItems, chaseCounts, indexPeople, hasActiveFilters, EMPTY_FILTERS } from "../logic.js";
const people = indexPeople(JSON.parse(readFileSync(new URL("../data/people-and-clients.json", import.meta.url))).people);

assert.equal(filterItems(items, EMPTY_FILTERS, people).length, 50);
assert.equal(hasActiveFilters(EMPTY_FILTERS), false);
assert.equal(hasActiveFilters({ ...EMPTY_FILTERS, q: "  " }), false);
assert.equal(hasActiveFilters({ ...EMPTY_FILTERS, client: "Halo Jewellers" }), true);

const bloom = filterItems(items, { ...EMPTY_FILTERS, client: "Bloom Skincare" }, people);
assert.ok(bloom.length > 0 && bloom.every((i) => i.client === "Bloom Skincare"));

// Combined filters narrow together.
const combo = filterItems(items, { ...EMPTY_FILTERS, client: "Bloom Skincare", status: "client_review" }, people);
assert.ok(combo.every((i) => i.client === "Bloom Skincare" && i.status === "client_review"));
assert.ok(combo.length < bloom.length);

// Search matches owner full names and is case-insensitive.
const pranav = filterItems(items, { ...EMPTY_FILTERS, q: "pranav" }, people);
assert.deepEqual(pranav.map((i) => i.id), items.filter((i) => i.owners.includes("PS")).map((i) => i.id));
assert.equal(filterItems(items, { ...EMPTY_FILTERS, q: "zzz-no-match" }, people).length, 0);

// Chase counts: each owner's count equals the Needs action jobs filtered to that owner.
const chase = chaseCounts(na, people);
for (const o of chase.byOwner) {
  assert.equal(o.count, na.filter((i) => i.owners.includes(o.key)).length);
  assert.notEqual(o.name, o.key, "owners are shown by full name");
}
const totalByClient = chase.byClient.reduce((a, c) => a + c.count, 0);
assert.equal(totalByClient, 13);
assert.equal(chase.byClient.reduce((a, c) => a + c.inReview, 0), na.filter((i) => i.status === "client_review").length);

console.log("filter and chase tests passed");

// ---- States ----
import { makeOverload, datasetFor } from "../logic.js";
const big = makeOverload(items, 5);
assert.equal(big.length, 250);
assert.equal(new Set(big.map((i) => i.id)).size, 250, "overload ids are unique");
const bg = groupItems(big, today);
assert.deepEqual(Object.fromEntries(Object.entries(bg).map(([k, v]) => [k, v.length])),
  { late: 50, blocked: 15, today: 25, next7: 60, later: 55, done: 45 });
assert.equal(datasetFor("empty", items).length, 0);
assert.equal(datasetFor("overload", items).length, 250);
assert.equal(datasetFor("anything-else", items), items);
assert.equal(items[0].id, "WRD-101", "makeOverload does not mutate the source");
console.log("state tests passed");
