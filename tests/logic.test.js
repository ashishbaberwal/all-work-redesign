import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupItems, needsAction, relativeDue, daysUntil, sectionOf } from "../logic.js";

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

// One blocked job is also late: it sits in late and keeps its blocked status.
const lateBlocked = g.late.filter((i) => i.status === "blocked");
assert.equal(lateBlocked.length, 1);

// Sorting: due ascending, then priority (urgent first) on the same day.
const RANK = { urgent: 0, high: 1, normal: 2, low: 3 };
for (const list of Object.values(g)) {
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]];
    assert.ok(a.due < b.due || (a.due === b.due && RANK[a.priority] <= RANK[b.priority]), `${a.id} before ${b.id}`);
  }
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

// ---- Edge cases ----
import { compareItems, normalizeItems, isIsoDate, labelFor, activeFilterCount, datasetName, STATUS_LABELS } from "../logic.js";
import { esc, idPart } from "../dom.js";

// Date maths across month and year boundaries.
assert.equal(daysUntil("2026-12-01", "2026-11-30"), 1);
assert.equal(daysUntil("2027-01-02", "2026-12-31"), 2);
assert.equal(daysUntil("2024-03-01", "2024-02-28"), 2, "leap year");
assert.equal(relativeDue("2026-11-27", today), "in 7 days");

// Same due date: priority, then id. Unknown priority sorts after low, deterministically.
const same = [
  { id: "C", due: "2026-11-21", priority: "critical" },
  { id: "B", due: "2026-11-21", priority: "low" },
  { id: "A", due: "2026-11-21", priority: "urgent" },
  { id: "D", due: "2026-11-21", priority: "critical" },
];
assert.deepEqual([...same].sort(compareItems).map((i) => i.id), ["A", "B", "C", "D"]);
assert.deepEqual([...same].reverse().sort(compareItems).map((i) => i.id), ["A", "B", "C", "D"]);

// Malformed data is made safe instead of crashing the page.
const messy = normalizeItems([
  { id: "X1", title: "No owners or date", status: "todo", priority: "normal", client: "C" },
  { id: "X1", title: "Duplicate id", due: "2026-02-30", owners: ["RM"], status: "blocked" },
  null,
  { title: 42, due: "2026-11-19", owners: "RM", status: "on_hold" },
]);
assert.equal(messy.length, 3);
assert.deepEqual(messy.map((i) => i.id), ["X1", "X1 (2)", "item-4"]);
assert.deepEqual(messy[0].owners, []);
assert.equal(messy[0].due, "");
assert.equal(messy[1].due, "", "impossible date 30 Feb is treated as missing");
assert.equal(messy[2].title, "42");
assert.equal(sectionOf(messy[0], today), "later", "no due date goes to Later");
assert.equal(sectionOf(messy[1], today), "blocked", "blocked with no due date stays Blocked");
assert.equal(sectionOf(messy[2], today), "late");
assert.equal(relativeDue("", today), "No due date");
assert.deepEqual(chaseCounts([messy[0]], people).byOwner, [], "no owners, no owner chips");
assert.ok(isIsoDate("2026-11-20") && !isIsoDate("20-11-2026") && !isIsoDate(undefined));
assert.equal(labelFor(STATUS_LABELS, "on_hold"), "On hold");
assert.equal(labelFor(STATUS_LABELS, "client_review"), "Client review");

// The real data passes through normalisation unchanged.
assert.deepEqual(normalizeItems(items), items);

// Search: every word must match, in any field, any order.
assert.ok(filterItems(items, { ...EMPTY_FILTERS, q: "halo thumbnails" }, people).every((i) => i.title.includes("Halo")));
assert.equal(filterItems(items, { ...EMPTY_FILTERS, q: "WRD-128" }, people).length, 1);
assert.equal(activeFilterCount({ ...EMPTY_FILTERS, q: "x", owner: "PS" }), 2);

// Demo state names.
assert.equal(datasetName("overload"), "overload");
assert.equal(datasetName("bogus"), "normal");
assert.equal(datasetName(null), "normal");

// Escaping and ids.
assert.equal(esc(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
assert.equal(esc(null), "");
assert.notEqual(idPart("A.1"), idPart("A_1"));
assert.match(idPart("WRD 1 (2)"), /^[A-Za-z0-9_-]+$/);
assert.equal(idPart("WRD-101"), "WRD-101");

console.log("edge case tests passed");
