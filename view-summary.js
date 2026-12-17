// Summary tiles (questions 1 and 2) and the chase strip (question 3).

import { esc } from "./dom.js";

export const VIEWS = {
  needs: { label: "Needs action", sections: ["late", "blocked"] },
  today: { label: "Due today", sections: ["today"] },
  next7: { label: "Next 7 days", sections: ["next7"] },
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function highCount(list) {
  return list.filter((i) => i.priority === "high" || i.priority === "urgent").length;
}

function tile(key, count, detail, activeView) {
  const pressed = activeView === key;
  return `
    <button type="button" class="tile tile--${key}${count === 0 ? " is-zero" : ""}"
      data-view="${key}" aria-pressed="${pressed}">
      <span class="tile__label">${VIEWS[key].label}</span>
      <span class="tile__count">${count}</span>
      <span class="tile__detail">${esc(detail)}</span>
    </button>`;
}

export function renderTiles(groups, activeView) {
  const late = groups.late.length;
  const blocked = groups.blocked.length;
  const needs = late + blocked;

  const needsDetail = needs === 0 ? "Nothing late or blocked" : `${late} late · ${blocked} blocked`;

  const t = groups.today.length;
  const todayHigh = highCount(groups.today);
  const todayDetail = t === 0 ? "Nothing due today" : todayHigh ? `${todayHigh} high or urgent` : "None high or urgent";

  const n = groups.next7.length;
  const nextHigh = highCount(groups.next7);
  const nextDetail = n === 0 ? "Nothing due in the next 7 days" : nextHigh ? `${nextHigh} high or urgent` : "None high or urgent";

  return [
    tile("needs", needs, needsDetail, activeView),
    tile("today", t, todayDetail, activeView),
    tile("next7", n, nextDetail, activeView),
  ].join("");
}

function chip(kind, entry, active, extra = "") {
  const label = kind === "owner" ? "owner" : "client";
  return `
    <li><button type="button" class="chip${active ? " is-active" : ""}" data-chase-${kind}="${esc(entry.key)}"
      aria-pressed="${active}"
      aria-label="${esc(entry.name)}: ${plural(entry.count, "job needs", "jobs need")} action${extra ? `, ${extra}` : ""}. Filter by this ${label}.">
      <span class="chip__name">${esc(entry.name)}</span>
      <span class="chip__count">${entry.count}</span>
      ${extra ? `<span class="chip__extra">${esc(extra)}</span>` : ""}
    </button></li>`;
}

export function renderChase(chase, filters, filtered = false) {
  if (!chase.byOwner.length && !chase.byClient.length) {
    const why = filtered ? "none of the filtered jobs are late or blocked" : "nothing is late or blocked";
    return `<p class="chase__none">Nobody to chase: ${why}.</p>`;
  }
  const owners = chase.byOwner.map((o) => chip("owner", o, filters.owner === o.key)).join("");
  const clients = chase.byClient
    .map((c) => chip("client", c, filters.client === c.key, c.inReview ? `${c.inReview} in client review` : ""))
    .join("");
  return `
    <div class="chase__group">
      <h3 class="chase__label" id="chase-owners">Owners</h3>
      <ul class="chips" aria-labelledby="chase-owners">${owners}</ul>
    </div>
    <div class="chase__group">
      <h3 class="chase__label" id="chase-clients">Clients</h3>
      <ul class="chips" aria-labelledby="chase-clients">${clients}</ul>
    </div>`;
}
