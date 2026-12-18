// Whole-page states: no data at all, and filters that match nothing.

import { esc } from "./dom.js";
import { STATUS_LABELS, PRIORITY_LABELS, NO_MATCH_TEXT, labelFor, ownerName } from "./logic.js";

export function renderEmpty() {
  return `
    <div class="state state--empty">
      <h2 class="state__title">No work yet</h2>
      <p class="state__text">When jobs are added they will appear here, grouped by what is late, due today and coming up.</p>
      <p class="state__text"><a class="link-button" href="./">See the sample workspace</a></p>
    </div>`;
}

/** Describe the active filters in words, so the reader sees why nothing matched. */
function describeFilters(filters, people, viewLabel) {
  const parts = [];
  if (filters.q.trim()) parts.push(`search “${esc(filters.q.trim())}”`);
  if (filters.client) parts.push(`client ${esc(filters.client)}`);
  if (filters.owner) parts.push(`owner ${esc(ownerName(filters.owner, people))}`);
  if (filters.status) parts.push(`status ${esc(labelFor(STATUS_LABELS, filters.status))}`);
  if (filters.priority) parts.push(`priority ${esc(labelFor(PRIORITY_LABELS, filters.priority))}`);
  if (viewLabel) parts.push(`only ${esc(viewLabel)}`);
  return parts;
}

export function renderNoMatch(filters, people, viewLabel) {
  const parts = describeFilters(filters, people, viewLabel);
  return `
    <div class="state state--nomatch">
      <h2 class="state__title">${esc(NO_MATCH_TEXT)}</h2>
      <p class="state__text">Nothing fits ${parts.length ? parts.join(", ") : "the current filters"}. The jobs are still here; try fewer filters.</p>
      <button type="button" class="button" data-action="clear-all">Clear filters</button>
    </div>`;
}

/** `kind` is "network" (the files could not be fetched) or "data" (they arrived but are unusable). */
export function renderLoadError(kind = "network") {
  const text = kind === "data"
    ? "The work data is missing or not in the expected format, so nothing can be shown. Nothing has been changed."
    : "Check your connection, then try again. Nothing has been changed.";
  return `
    <div class="state state--error">
      <h2 class="state__title">The work list could not be loaded</h2>
      <p class="state__text">${esc(text)}</p>
      <button type="button" class="button" data-action="reload">Try again</button>
    </div>`;
}
