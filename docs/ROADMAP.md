# Roadmap

## Shipped
- Full journal: dashboard, calendar, gallery, trades, analytics, reports,
  tools/simulators, playbook, import, settings (see FEATURES.md)
- Google Sheets auto-database sync via Apps Script (per-user, free)
- Live forex news ticker + economic calendar + market prices (free feeds)
- Multi-account, prop firm rule tracker, auto-tagging, tilt meter

## Planned / wanted (PRs welcome!)
- **Sign in with Google (OAuth + Sheets API)** as an alternative sync
  provider. Needs a Google Cloud OAuth client + Google verification for
  sensitive scopes; `js/sync.js` is structured so this can slot in beside
  the Apps Script provider without touching the rest of the app.
- More importers: cTrader, NinjaTrader, TradingView paper trading,
  prop-firm CSV formats (FTMO, The5ers, Funding Pips…)
- Trade replay from imported OHLC data (needs a market-data source)
- Screenshot attachments stored in the user's Google Drive via Apps Script
- Weekly email-style report export, shareable read-only report links
- Localisation (Bengali first), more themes
- PWA service worker file for full offline install on hosted copies

## Non-goals
- Holding user data on a central server, selling subscriptions,
  asking for broker passwords/API keys, financial advice or signals.
