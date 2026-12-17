// Whole-page states: no data at all, and filters that match nothing.

import { esc } from "./dom.js";
import { STATUS_LABELS, PRIORITY_LABELS } from "./logic.js";

export function renderEmpty() {
  return `
    <div class="state state--empty" role="status">
      <h2 class="state__title">No work yet</h2>
      <p class="state__text">When jobs are added they will appear here, grouped by what is late, due today and coming up.</p>
    </div>`;
}

/** Describe the active filters in words, so the reader sees why nothing matched. */
function describeFilters(filters, people, viewLabel) {
  const parts = [];
  if (filters.q.trim()) parts.push(`search “${esc(filters.q.trim())}”`);
  if (filters.client) parts.push(`client ${esc(filters.client)}`);
  if (filters.owner) parts.push(`owner ${esc(people[filters.owner]?.name ?? filters.owner)}`);
  if (filters.status) parts.push(`status ${esc(STATUS_LABELS[filters.status] ?? filters.status)}`);
  if (filters.priority) parts.push(`priority ${esc(PRIORITY_LABELS[filters.priority] ?? filters.priority)}`);
  if (viewLabel) parts.push(`only ${esc(viewLabel)}`);
  return parts;
}

export function renderNoMatch(filters, people, viewLabel) {
  const parts = describeFilters(filters, people, viewLabel);
  return `
    <div class="state state--nomatch" role="status">
      <h2 class="state__title">No jobs match these filters</h2>
      <p class="state__text">Nothing fits ${parts.length ? parts.join(", ") : "the current filters"}. The jobs are still here; try fewer filters.</p>
      <button type="button" class="button" data-action="clear-all">Clear filters</button>
    </div>`;
}
