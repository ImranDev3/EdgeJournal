# Changelog

## Unreleased — One-click Sign in with Google
- Dashboard banner + Settings: primary **Sign in with Google** button
  (Google Identity Services OAuth token client, no server) with the
  existing wizard kept as **Manual setup** fallback
- On sign-in, EdgeJournal finds or auto-creates the "EdgeJournal
  Database" spreadsheet in the user's own Drive (Drive `drive.file` +
  Sheets APIs), pulls existing data, then auto-syncs every
  add/edit/delete/import (debounced); header pill shows
  `Google ✓ <name>`; sign out revokes the token (memory/sessionStorage
  only). One-click takes precedence over Apps Script sync when signed in
- Owner one-time setup: paste a Google OAuth Web Client ID into
  `js/google-config.js` — exact clicks in
  `docs/GOOGLE_ONE_CLICK_SETUP.md`. Until then the button shows an honest
  setup-needed message, never a fake login

## Unreleased — Google Drive setup wizard
- Dashboard "Connect your Google Drive database" banner + 3-step setup
  wizard: one-click copy of the connector code (private token auto-generated
  and embedded), guided Apps Script deploy, connect-and-create-database with
  a direct link to your new Google Sheet
- Status pill now reads "Google Drive ✓ Synced"; Settings shows connected
  Sheet link + last-synced time; imports toast "Imported N trades → saving
  to your Google Sheet…"; connector returns the spreadsheet URL

## Unreleased — Blue & white redesign
- Restyled the whole app to a blue + white color combination: always-white
  background, blue (#1849CC) primary, navy text, white cards; charts,
  calendar, ticker and logo recolored blue. Features unchanged.

## v3.0.0 — Organized repo, Google Sheets database, live news
- Restructured into a professional multi-file repo (`css/`, `js/` modules,
  `apps-script/`, `docs/`), still no build step and `file://`-friendly
- **Google Sheets Sync**: per-user auto-created "EdgeJournal Database"
  spreadsheet via Apps Script, auto-sync on every change, offline cache
- **Live forex news ticker** on the Dashboard (ForexFactory feed) +
  BTC/Gold/ETH prices (Binance public API), economic calendar panel,
  high-impact warning banner
- Animated equity curve (draw animation, glow, tooltip) with R / $ modes,
  count-up headline numbers, calendar day intensity + day detail

## v2.0.0 — Advanced journal
- Reports + Edge Finder, trade review score, tilt meter, mistake cost
- Playbook: strategies, auto-tagging rules, prop firm rule tracker
- Simulators: what-if, risk scaling, Monte Carlo
- Multi-account, goals/discipline, checklist, daily notes, light theme,
  keyboard shortcuts, drag-and-drop import, paste screenshots, undo delete

## v1.0.0 — First release
- Dashboard, calendar, gallery, trades, analytics, MetaTrader/CSV import,
  settings, demo data, luxury dark design, single-file app
