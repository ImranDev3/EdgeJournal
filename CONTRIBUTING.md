# Contributing to EdgeJournal

Thanks for helping make the free journal better than the paid ones!

## Ground rules
- **No build step, no CDN, no frameworks.** Plain HTML/CSS/JS, classic
  scripts in `js/` sharing global scope, so it runs on GitHub Pages,
  Netlify, and even from `file://`.
- **No external calls** except: the user's own Google Sheets sync endpoint,
  the free news feed and price API in `js/news.js`. Never add trackers.
- **Never ask for broker passwords or API keys.**
- Keep the design luxury and calm: charcoal/gold/emerald, generous spacing,
  not busy. Respect `prefers-reduced-motion`.
- Sections stay separate (one view at a time); the news ticker is
  Dashboard-only.

## Workflow
1. Fork, branch, make your change in the matching `js/` module.
2. Test by opening `index.html` (or any static server): dashboard, calendar,
   gallery, analytics, reports and import should all update from one dataset.
3. `node --check js/*.js` for syntax.
4. Update `docs/FEATURES.md` + `CHANGELOG.md` if behaviour changes.
5. Open a PR describing what and why. Screenshots help a lot.

## Great first contributions
New broker importers, translations, themes, accessibility fixes,
report insights, calculator presets for more instruments.
