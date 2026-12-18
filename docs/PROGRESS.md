# Progress

Run: `npm start` (or `python3 -m http.server 8000`). Test: `npm test`.

- [x] M1 Checklist, pure grouping/sorting in `logic.js`, node test for section counts
- [x] M2 Sectioned list replaces the table
- [x] M3 Summary tiles and chase strip
- [x] M4 Filters and search
- [x] M5 Empty, no-match and overloaded states
- [x] M6 Themes and phone layout
- [x] M7 Accessibility and polish (checked 320, 360, 700, 768, 1024, 1440 px in both themes; no console errors)
- [x] M8 README: questions, what changed and why, how AI was used, how to run
- [x] M9 Deployed to Vercel: https://all-work-redesign.vercel.app (checked normal, empty, overload and no-match at 360 and 1440 px in both themes)
- [x] Post-review hardening: brief validation, accessibility audit, code review, production audit, design review, code-standards review and hiring-panel review findings fixed and redeployed

## Notes
- "today" is read from `data/work-items.json` (2026-11-20), never the device clock.
- Section rule, first match: Done, Late (due < today), Blocked, Due today, Next 7 days (1-7), Later.
- Expected counts: Late 10, Blocked 3, Today 5, Next 7 days 12, Later 11, Done 9. Needs action = 13.

## Design iterations

What changed in the design after it was first built, and why. Each line names the commit that holds the result.

| Commit | Before | After | Why |
| --- | --- | --- | --- |
| During M3, before `c488700` | Tiles and the chase panel side by side | Tiles in a row, chase strip full width below | Side by side, the tiles stretched to the panel's height and the numbers lost weight |
| `df5334d` (M7) | Six fixed columns from 700 px up | Status and owners stacked in one column from 700 to 1023 px | At 700 to 860 px titles wrapped one word per line. The brief fixes cards below 700 px, so the middle layout changed instead of the breakpoint |
| `532b38f` | Rows in client review listed only the owners | They say “Chase <client>” above the owners | Question 3: the producer would have chased the wrong person |
| `532b38f` | Phone chase chips wrapped onto several lines | One sideways-scrolling row per group | The first Late job started about 300 px lower, below the first screen |
| `532b38f` | Bright cream fill on a pressed tile in dark theme | Raised surface with an outline | The fill was the brightest thing on the page and read as an alert |
| `6417085` | Filter bar above the tiles | Tiles and chase strip first, filters above the list | The three answers should come before the controls that change them |
| `6417085` | Overload copies identical | Copies titled “(copy n)” | Identical rows looked like a duplication bug |
| `cb36fe4` | Who to chase was two lists ranked by count | A “Start with” line names one person or client and the job, most late first, then priority; it opens that row | In a first-use test the reader could not name one person to chase first |
| `cb36fe4` | Client chip said “2 in client review” | “2 late, waiting on client”, and the strip says it covers late or blocked jobs only | Readers took it as every job waiting on that client, which undercounted |
| `cb36fe4` | Tile said “10 late · 3 blocked” | “10 late · 3 blocked, not yet late” | The Status = Blocked filter returns 4 (one blocked job is late), so the tile looked wrong |
| `cb36fe4` | Filter changes replaced the URL | Tiles, chips, selects and Clear add history entries; typing does not | Back left the app instead of undoing the last filter |
| `cb36fe4` | Due tomorrow read “in 1 day” | “Tomorrow” | Plainer |

## Final check

Run on 18 Dec 2026 against commit `b5af990`, locally and on the live site in fresh (private) browser contexts with Playwright. "Fix" names the commit that fixed a failure found during this check.

| Check | Result | Evidence | Fix |
| --- | --- | --- | --- |
| Section counts vs an independent count from the JSON | PASS | 10 / 3 / 5 / 12 / 11 / 9, Needs action 13, live and local | |
| Every filter alone (5 clients, 7 owners, 5 statuses, 4 priorities, 6 searches) | PASS | Sections, tiles, result bar and chips match the independent count | |
| 10 filter combinations, 7 with no matches | PASS | No-match message shown, never "No work yet" | |
| Clear filters | PASS | One click resets 4 filters and the URL | |
| Tiles, chase chips, Start with | PASS | Chip numbers equal rows shown; Start with opens and focuses WRD-128 | |
| Rows, Later/Done, Show all | PASS | All 50 details show ID, type, full date, priority, owner roles; 15 rows then 50 | |
| State switcher, theme, reload | PASS | Normal 50, Empty, 250; theme survives reload; URL filters restored | |
| Back and Forward | FAIL, then PASS | Back after typing a search also undid the filter before it | `f78d822` |
| 5 timezones, device clock faked to 2030 and 2026-11-25 | PASS | Identical counts and due text in every run | |
| Day 0, 1, 7, 8 and -1 | PASS | Today, Tomorrow, in 7 days (Next 7 days), in 8 days (Later), 1 day late | |
| Empty, missing and wrong-typed fields, unknown status/owner/client, duplicate ids | PASS | Readable fallbacks, never "undefined", "NaN" or "[object Object]" | |
| Objects in text fields, keys like `constructor` | FAIL, then PASS | Showed "[object Object]" and native code; one value crashed the page | `540bc5a` |
| Damaged people file | FAIL, then PASS | One bad entry crashed the page | `540bc5a` |
| Long unbroken client, brand and owner names | FAIL, then PASS | Page scrolled sideways (1083 px at 360) | `3feb775` |
| Broken JSON, 404, 500, aborted request | PASS | Error with a working Try again | |
| Bad data blamed on the connection | FAIL, then PASS | Broken JSON said "check your connection" | `8781c99` |
| 1,000 jobs | PASS | Renders in 587 ms, 15 rows per section, 29-72 ms per search render | |
| XSS in data, search and every URL parameter | PASS | 6 payloads, nothing ran, all shown as text | |
| Every innerHTML value escaped | PASS | All 7 assignments checked | |
| Secrets in the repo and its history | PASS | Only `.env.local` holds a token; it is ignored and was never committed | |
| localStorage blocked | PASS | All 3 uses in try/catch; the page and toggle still work | |
| npm audit | PASS | 0 vulnerabilities (no dependencies) | |
| Security headers on the live site | PASS | CSP, nosniff, Referrer-Policy, Permissions-Policy; fonts load, 0 CSP violations | |
| Internal files hidden on the live site | PASS | /tests/, /docs/, README, NOTE, package.json, .env.local, .vercel, .git all 404 | |
| Layout at 360, 390, 768, 1024, 1440, 1920, both themes, 7 states | PASS | 76 combinations: no sideways scroll, overlap or clipped text, live and local | |
| Subtitle wrap, filter row edge, duplicate Clear control | FAIL, then PASS | Minor visual issues | `672f086`, `b971748`, `310a8bd` |
| axe (WCAG 2.1 AA and best practice) | PASS | 0 violations: 26 local runs, 16 live | |
| Text contrast | PASS | 0 below 4.5:1 in 26 runs, both themes | |
| Keyboard and visible focus | PASS | Every stop has a 2 px outline; Escape closes rows and the Filters panel | |
| Labels on every control | PASS | No unnamed control | |
| 200% zoom (640x400, 720x450) | PASS | No sideways scroll, nothing cut off | |
| Search typing with 250 jobs | PASS | Under 9 ms per keystroke, under 16 ms at 4x CPU slowdown, no long tasks | |
| Console errors and warnings | PASS | None in any run | |
| Fresh clone, following the README | PASS | 51 tests pass; port 8000 shows 13 / 5 / 12 with no console messages | |
| Lighthouse, live, 250 jobs, mobile | Measured | Performance 92, Accessibility 100, Best Practices 100, SEO 100 (LCP 3.2 s, CLS 0) | |
| Lighthouse, live, 250 jobs, desktop | Measured | Performance 97, Accessibility 100, Best Practices 100, SEO 100 (LCP 1.2 s, CLS 0.002) | |
| 5-second test with a real person | NOT TESTED | Needs someone who has not seen the screen | |
| Real screen reader (VoiceOver, NVDA) | NOT TESTED | Only the accessibility tree and axe were checked | |
| Real Safari, Firefox and phones | NOT TESTED | Chromium only | |
