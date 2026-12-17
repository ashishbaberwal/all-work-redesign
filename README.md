# All work: “What do I do first?”

A redesign of the **All work** screen of a studio work tracker, so a producer opening it at 10 am sees what is late, what is due, and who to chase, in seconds.

**Live:** https://all-work-redesign.vercel.app ([empty](https://all-work-redesign.vercel.app/?state=empty) · [250 jobs](https://all-work-redesign.vercel.app/?state=overload)) · **Repo:** https://github.com/ashishbaberwal/all-work-redesign

| Before | After |
| --- | --- |
| ![The starting screen: one flat table of 50 jobs](docs/starting-screen.png) | ![The redesign: summary tiles, chase strip and urgency sections](docs/screenshots/laptop-light.png) |

## The note

### The three questions

The user is a producer or account lead deciding what to do first at 10 am.

1. **What is late or blocked?** It needs action now.
2. **What is due today, and in the next 7 days?** It sets the order of the day.
3. **Who do I chase?** The owner, or the client when the job is waiting on client review.

Each has a fixed place, in this order from the top: the **Needs action** tile and the Late and Blocked sections (1), the **Due today** and **Next 7 days** tiles (2), and the **Who to chase** strip (3), which opens with one **Start with** line naming the person or client behind the most urgent job. The filters come after the answers, directly above the list they change.

**5-second check:** _not yet run with a real person._ Everything else on this page was tested in a browser; this one needs someone who has not seen the screen.

### What changed and why

**Grouped.** The flat 50-row table became sections in order of urgency: Late 10, Blocked 3, Due today 5, Next 7 days 12, Later 11, Done 9. Each job sits in one section (first match: Done, Late, Blocked, Due today, Next 7 days, Later), so position tells you urgency before you read anything. The one job that is both late and blocked sits in Late and keeps its Blocked label. Within a section, jobs sort by due date (most days late first), then priority.

**Added.** Three tiles, *Needs action 13*, *Due today 5* and *Next 7 days 12*, answer questions 1 and 2 at a glance, and pressing one filters the list. The **Who to chase** strip counts Needs action jobs by owner (full name) and by client, and each chip filters the list. A job in client review is chased with the client, not the owner, so client chips say “2 in client review” and those rows say **Chase Sunrise Foods** above the owners.

**Moved.** The due date moved to the left and became words: “3 days late”, “Today”, “in 4 days”, so the reader does no date arithmetic. Client and brand merged onto one line under the title.

**Hidden behind a click.** ID, type, full due date and owner roles moved into a row detail. Priority shows on the row only when it is High or Urgent, so it stands out because it is rare; Normal and Low are in the detail. Nothing was dropped.

**Collapsed.** Later and Done, with their counts. They are not today's work. While filtering they open, so matches are never hidden.

**Removed.** The placeholder sidebar links (Shoots, Post, Deliveries, Admin, Hiring) went nowhere. The client links became the Client filter.

**Not invented.** The data has no reason for a block, so the screen shows none.

### How AI was used

I used an AI coding agent (Kiro) as a pair programmer. I set the three questions, the section rules and what to cut, group and hide; the agent wrote the code against those decisions, one milestone and commit at a time, and I reviewed each milestone in the browser. The grouping and sorting rules were written as pure functions with a test asserting the brief's counts before any UI existed. Separate agent sessions then reviewed the work in a clean context (accessibility, code, production readiness, design, and a first-use test); their findings led to changes such as a clipped focus ring, search text lost on a fast click, and client-review rows that did not say who to chase. Design changes that came out of review are listed in [docs/PROGRESS.md](docs/PROGRESS.md#design-iterations).

---

## Details (not part of the note)

### Behaviour

- **Today is 20 Nov 2026**, read from `data/work-items.json`, never the device clock.
- **Filters:** client, owner (full name), status, priority and search (title, ID, client, brand, type, owner name) combine and update every count, the tiles and chase strip included. *Clear filters (n)* resets them in one click. Filters live in the URL, so a view can be shared, and Back undoes the last filter change. `/` focuses search; `Escape` clears search, closes an open row or closes the phone Filters panel.
- **States:** a *Preview data* switcher in the top bar, or `?state=empty` (“No work yet”) and `?state=overload` (the 50 jobs repeated to 250, copies labelled “(copy 2)” and so on). Each section shows 15 rows, then *Show all*. A filter with no matches gets its own message naming the filters. A failed load shows an error with *Try again*.
- **Themes:** light and dark from one set of colour tokens; follows the device until you pick one, then remembers it.
- **Phone:** below 700 px rows become cards, filters fold behind a *Filters* button, chase chips scroll sideways in one row, and pressing a tile or chip scrolls to the results. No sideways page scroll at 320 or 360 px.
- **Accessibility:** lateness, blocked, client review and priority are always words; shape and colour only reinforce them. Everything works by keyboard with visible focus, and filter results are announced to screen readers.
- **Consistency:** one 4 px spacing scale (plus a 2 px hairline step), five type sizes, semantic colour tokens, all at the top of `styles.css`.
- **Measured** on production, 250 jobs, 17 Dec 2026, Lighthouse: mobile Performance 98, Accessibility 100, Best Practices 100, SEO 100 (LCP 1.8 s, CLS 0); desktop 100 / 100 / 100 / 100.

### Run it

No install and no build step.

```bash
python3 -m http.server 8000     # or: npm start, then open http://localhost:8000
npm test                        # node --test, 45 tests
```

`index.html` must be served, because browsers block `fetch` from `file://`.

### Files

| File | Role |
| --- | --- |
| `index.html`, `styles.css` | Page structure; tokens and all styles |
| `logic.js` | Pure functions: sections, sorting, dates, filters, chase counts, data clean-up, demo states, URL query |
| `app.js` | State, rendering and events |
| `view-list.js`, `view-summary.js`, `view-states.js` | HTML for sections and rows; tiles, chase strip and result bar; empty, no-match and error states |
| `filters.js` | Filter controls and URL sync |
| `dom.js` | Escaping, safe ids, plurals, the phone breakpoint |
| `theme-init.js`, `theme.js` | Theme applied before first paint; the toggle |
| `data/` | The supplied jobs, people and clients (unchanged; no fields added) |
| `tests/logic.test.js` | Counts, rules, tiebreaks, dates, filters, chase counts, bad data, demo states, URL, escaping |
| `vercel.json`, `.vercelignore` | Security headers (CSP, nosniff, referrer and permissions policy); tests and docs kept off the live site |
| `favicon.svg`, `og.png`, `robots.txt` | Icon, social preview, crawler rules |
| `docs/` | Milestone checklist, design iterations, screenshots |

### Screenshots

| Laptop, dark | Phone, light | Phone, dark |
| --- | --- | --- |
| ![Laptop in dark theme](docs/screenshots/laptop-dark.png) | ![Phone in light theme](docs/screenshots/phone-light.png) | ![Phone in dark theme](docs/screenshots/phone-dark.png) |

| Overloaded (250 jobs) | Empty | No match |
| --- | --- | --- |
| ![250 jobs, 15 rows per section and Show all](docs/screenshots/overload.png) | ![Empty state: No work yet](docs/screenshots/empty-dark.png) | ![No jobs match these filters](docs/screenshots/no-match-phone.png) |

All names, clients and brands are made up.
