# Progress

Run: `python3 -m http.server 8000`. Test: `npm test` (or `node tests/logic.test.js`).

- [x] M1 Checklist, pure grouping/sorting in `logic.js`, node test for section counts
- [x] M2 Sectioned list replaces the table
- [x] M3 Summary tiles and chase strip
- [x] M4 Filters and search
- [ ] M5 Empty, no-match and overloaded states
- [ ] M6 Themes and phone layout
- [ ] M7 Accessibility and polish (360px and 1440px, both themes)
- [ ] M8 README
- [ ] M9 Deploy and live link

## Notes
- "today" is read from `data/work-items.json` (2026-11-20), never the device clock.
- Section rule, first match: Done, Late (due < today), Blocked, Due today, Next 7 days (1-7), Later.
- Expected counts: Late 10, Blocked 3, Today 5, Next 7 days 12, Later 11, Done 9. Needs action = 13.
