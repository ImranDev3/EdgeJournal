# 📓 EdgeJournal

### Your trades. Your edge. Beautifully journalled.

**EdgeJournal** is a free, open-source trading journal that runs entirely in your
browser. Track every trade, review your month on a visual calendar, browse your
setups in a gallery, and analyse where your edge really comes from — pair,
session, emotion, timeframe. Generate history-based reports, track prop-firm
rules, auto-tag your trades, and simulate what-if scenarios — features paid
journals charge $20–$59/month for, here free and open source.

No account. No server. No subscription. **Your data lives in your browser —
and, if you connect it, in your own Google Sheet.**

⭐ **If EdgeJournal helps your trading, star the repo** — it helps other
traders find a free journal instead of a $59/month subscription.

![License: MIT](https://img.shields.io/badge/License-MIT-1849cc.svg)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-2563eb.svg)
![Made with HTML CSS JS](https://img.shields.io/badge/Made%20with-HTML%20%C2%B7%20CSS%20%C2%B7%20JS-1849cc.svg)
![No build step](https://img.shields.io/badge/Build-none%20required-1849cc.svg)

---

## 📸 Screenshots

<!-- Add screenshots here: docs/screenshots/dashboard.png, calendar.png, reports.png -->
_Dashboard with live news ticker and animated equity curve · Trading calendar ·
History report with Edge Finder — screenshots coming with the next release.
PRs with screenshots welcome!_

---

## ✨ Features

EdgeJournal is organised into clean, separate sections — one at a time, no
endless scrolling:

### 📊 Dashboard (home)
- **Live forex news ticker** (Dashboard only): economic calendar events +
  BTC / Gold / ETH prices sliding right-to-left, impact dots, countdowns,
  click for the full calendar; high-impact warning banner
- Net R hero, win rate, profit factor, total pips, current streak
- Stat cards: total trades, expectancy, average RR, best/worst trade
- Equity curve, win/loss donut, monthly performance chart (Canvas, no libraries)

### 🗓️ Calendar
- Month grid with every trade on its day — **pair and RR highlighted, pips visible**
- Monthly totals in summary boxes at the top
- Click any trade for full details

### 🖼️ Gallery
- Large trade cards with your chart image, direction, RR, pips and result
- Filter and search by pair, result, direction, session, emotion and date range

### 📋 Trades
- Full sortable table (newest, oldest, best/worst RR)
- Add, edit and delete trades with a complete form: pair, direction, date,
  session, timeframe, entry, exit, stop loss, take profit, RR (auto-calculated
  from prices if left blank), pips, result (auto from pips), emotion,
  setup/tags, notes, and chart image (URL or upload)

### 🔍 Analytics
- Performance breakdowns by **pair, session, emotion and timeframe**
- Win rate bars with net R and pips for every group
- **Activity heatmap** (daily net R, last year), **drawdown curve**,
  **R-multiple distribution**, **cumulative pips curve**
- Sharpe ratio, Sortino ratio, max drawdown, recovery factor, review score

### 🔌 Import / Connect
Bring your existing history in — imported trades appear in the Calendar,
Gallery and Analytics exactly like manual ones, tagged with their source:

- **MetaTrader 4 / MetaTrader 5** — import the HTML statement MT exports
  (*Account History → right-click → Save as Report*), or an MT CSV export.
  Closed trades are converted automatically.
- **Any broker or exchange CSV** — Binance, Bybit, prop-firm dashboards,
  spreadsheets: load the file and map its columns to journal fields.
- Every import shows a **preview first**, and duplicates
  (same date + pair + entry) are skipped automatically.
- Imported trades stay fully editable — add your notes, emotion and chart
  image afterwards.

> **A note on "connecting" MetaTrader:** EdgeJournal is a browser-only app
> with no server, so it cannot (and should not) log into your live MT account —
> that would mean handing your broker password to a web page. Statement/CSV
> import is the safe, standard approach used by open-source journals.
> EdgeJournal will **never** ask for or store broker passwords or API keys.

### 📄 Reports + Edge Finder
- One-click **history report** for this week / month / last 30 days / all time /
  custom range: win rate, profit factor, expectancy, best/worst day, max
  drawdown, consistency score, Sharpe/Sortino, recovery factor
- **Edge Finder scan** automatically surfaces your top 3 leaks and top 3
  strengths (session, emotion, setup, pair, mistakes)
- Plain-English **insights** generated from your data, average **trade review
  score (0–100)**, print-to-PDF and downloadable standalone HTML report

### 🛠️ Tools + Simulators
- **Live session clock** (Asia / London / New York, open-closed + countdown,
  overlap indicator), **position size calculator**, **RR + pip value calculator**
  with presets for XAUUSD, EURUSD, GBPUSD, BTCUSD, USDJPY
- **What-if simulator**: exclude a pair/session/emotion/mistake/setup and see
  the hypothetical equity curve and stats
- **Risk scaling simulator** (0.5% / 1% / 2% per trade) and **Monte Carlo**
  (500 shuffles of your R sequence: final-R and drawdown distribution)

### 📖 Playbook
- **Strategies**: define rules + entry criteria, link trades, per-strategy
  win rate / net R / profit factor / plan adherence %
- **Auto-tagging rules engine**: your rules (pair + session + result + min RR)
  applied on add/import, plus built-in smart tags — **A+ setup**,
  **Overtrading day**, **Revenge risk**, **High RR**
- **Prop firm rule tracker** per account: profit target, max daily loss,
  max drawdown (static/trailing), consistency rule, min trading days —
  live progress bars and breach warnings from your journal

### 🧠 Discipline
- **Tilt meter** on the dashboard (recent losses, revenge trades, overtrading,
  emotion tags), **mistake tags library** with **mistake cost analysis**,
  pre-trade **checklist**, monthly **R goal ring**, **daily loss guard** banner,
  **achievements**, daily journal notes (plan / review / mood) in the Calendar

### 👥 Multi-Account + UX
- **Account profiles** (Personal, Prop Firm…) with a switcher that filters
  every section; imports land in the selected account
- Extra trade fields: fees/commission, profit $, MAE/MFE, partial exits,
  plan-followed, mistake tags, strategy link
- **Blue & white theme** (white background, blue accents; white/light-blue toggle), keyboard shortcuts (`N` new trade, `1`–`9`/`0`
  sections, `/` search), drag-and-drop import, paste chart screenshots from
  clipboard, undo delete, backup reminders, PWA-ready meta/manifest
  (a service worker needs a separate file, so full offline install depends on
  your host — the app itself already works offline as one file)

### ☁️ Google Drive Database — your own auto-database
- **⚡ One click:** click **Sign in with Google** on the Dashboard, pick your
  account — done. Your **“EdgeJournal Database”** Google Sheet auto-creates
  in **your Drive** and every change auto-saves. Nothing to copy or paste.
  (Site owner does a one-time Google Cloud setup first:
  [docs/GOOGLE_ONE_CLICK_SETUP.md](docs/GOOGLE_ONE_CLICK_SETUP.md). Until
  then the button shows a setup-needed message — never a fake login.)
- **Manual setup (fallback):** the 3-step wizard — copy the connector code
  with one click, deploy it in your Google account, paste the URL. Works
  everywhere, including `file://`.
- Then it is **fully automatic**: every trade you add/edit/delete and every
  MetaTrader or CSV import auto-saves to your Sheet; dashboard, calendar
  and reports always use the same data. Header shows `Google ✓ <your name>`
- Every person gets **their own** sheet in **their own** account — separate
  data for you, your friend, anyone. Offline queue + last-write-wins
- Guides: [docs/GOOGLE_ONE_CLICK_SETUP.md](docs/GOOGLE_ONE_CLICK_SETUP.md) ·
  [docs/GOOGLE_SHEETS_SYNC.md](docs/GOOGLE_SHEETS_SYNC.md)

### ⚙️ Settings
- Your own **setup names** and **emotions** lists, used throughout the trade form
- Account profiles, monthly goal, daily loss limit, max trades/day, checklist
- Export **JSON** backup / **CSV**, restore from backup, load demo data, clear all

### 🎨 Design
- Professional blue & white design: always-white background, blue (#1849CC) accents, navy text, soft white cards with blue-grey borders
- Clean typography, generous spacing, subtle animations, fully responsive
- Organized multi-file repo (`css/`, `js/` modules, `apps-script/`, `docs/`) —
  no frameworks, no CDN, no build step; works on GitHub Pages, Netlify and `file://`

---

## 🆚 EdgeJournal vs Paid Journals

Paid journals are good products — but most of what traders actually use can
run free in your browser. Here is an honest, feature-by-feature comparison
(prices checked late 2026; verify current pricing with each vendor):

| Feature | EdgeJournal | TradeZella Pro | TraderSync Pro | Edgewonk |
|---|---|---|---|---|
| Price | **Free (MIT)** | $59/mo | $29.95/mo | $197/yr |
| Trade journal + calendar + gallery | ✅ | ✅ | ✅ | ✅ |
| History reports + insights | ✅ Edge Finder | ✅ | ✅ | ✅ Edge Finder |
| Auto-tagging rules | ✅ | ✅ AI tagging | ✅ | — |
| Trade review score | ✅ | ✅ AI review | ✅ | ✅ trade rating |
| Discipline / tilt meter | ✅ | — | ✅ Strategy Checker | ✅ tilt meter |
| Mistake cost analysis | ✅ | ✅ | ✅ | ✅ |
| Strategy playbook + adherence | ✅ | ✅ | ✅ | ✅ |
| Prop firm rule tracking | ✅ | ✅ | ✅ | — |
| Multi-account | ✅ | ✅ | ✅ | ✅ |
| What-if / Monte Carlo simulator | ✅ | ✅ backtesting | ✅ replay | — |
| MetaTrader / CSV import | ✅ statement + CSV | ✅ | ✅ | ✅ |
| Live news ticker + calendar | ✅ free feeds | ✅ | ✅ | — |
| Cloud database | ✅ your own Google Sheet | Their cloud | Their cloud | Their cloud |
| Broker auto-sync | ❌ statement import* | ✅ | ✅ | ❌ |
| Chart replay | ❌ | ✅ | ✅ | ❌ |
| Your data location | Your browser only | Their cloud | Their cloud | Their cloud |

\* Broker auto-sync and chart replay need servers and market-data feeds, so a
single-file browser app cannot honestly offer them. EdgeJournal uses
MetaTrader statement / CSV import instead — and never asks for your broker
password or API keys.

---

## 🚀 Quick Start

```bash
git clone https://github.com/ImranDev3/EdgeJournal.git
cd EdgeJournal
# then simply open index.html in your browser (or any static server)
```

That's it. No install, no build step. Demo trades load on first visit so you
can explore every section immediately — clear them from Settings when you're
ready to journal for real.

## 🌐 Deploy Your Own Copy

**GitHub Pages**
1. Fork this repo (or push it to your own).
2. Repo **Settings → Pages → Deploy from a branch → `main` / `(root)`**.
3. Your journal is live at `https://<your-username>.github.io/EdgeJournal/`.

**Netlify**
1. Go to [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project**.
2. Connect your GitHub and pick the EdgeJournal repo (no build command, publish directory `/`).
3. Deploy — or simply drag-and-drop the folder onto Netlify Drop.

## 📥 Importing from MetaTrader

1. In MT4/MT5, open the **Account History** tab at the bottom.
2. Right-click → **Custom Period** and choose your date range.
3. Right-click → **Save as Report** and save the `.htm` file.
4. In EdgeJournal, open **Import / Connect**, choose the file, review the
   preview, and click **Add to Journal**.

For exchanges and other brokers, export your trade history as CSV and use the
column-mapping importer in the same section.

## 🔒 Privacy

All trades, settings and images are stored in your browser's `localStorage`.
If you enable Google Sheets Sync, they also sync to **your own** spreadsheet
in **your own** Google account — never to any EdgeJournal server (there is
none). The only other network calls are the free news/price feeds for the
Dashboard ticker. Use **Export JSON** in Settings to keep a backup you control.

## 🗂️ Project Structure

```
index.html            markup + section shells
css/style.css         blue & white design system
js/state.js           storage, settings, demo data
js/utils.js           helpers, statistics
js/dashboard.js       animated equity curve, goal, tilt meter
js/calendar.js        trading calendar + daily notes
js/gallery.js         filters + gallery
js/trades.js          trades table, form, detail, export
js/analytics.js       breakdowns, heatmap, drawdown, histogram
js/reports.js         history reports + Edge Finder
js/tools.js           session clock, calculators, simulators
js/playbook.js        strategies, auto-tag rules, prop firm tracker
js/import.js          MetaTrader / CSV import
js/chart.js           Live Chart (free TradingView widget)
js/news.js            live news ticker + economic calendar
js/sync.js            Google Sheets sync client (manual Apps Script fallback)
js/google-config.js   Google Client ID for one-click sign-in (owner setup)
js/google-auth.js     one-click Sign in with Google (GIS, Drive + Sheets APIs)
js/settings.js        settings, daily notes
js/app.js             boot, navigation, theme, shortcuts
apps-script/Code.gs   your Google Sheets database backend (deploy in your account)
docs/                 FEATURES · IMPORT_GUIDE · GOOGLE_ONE_CLICK_SETUP · GOOGLE_SHEETS_SYNC · ROADMAP
```

Full feature list: [docs/FEATURES.md](docs/FEATURES.md) ·
Import guide: [docs/IMPORT_GUIDE.md](docs/IMPORT_GUIDE.md) ·
Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)

## 🤝 Contributing

Pull requests are welcome! Ideas, bug reports and new importers (more broker
formats) are especially appreciated.

1. Fork the repo and create a branch.
2. Keep it single-file and dependency-free.
3. Test by opening `index.html` — dashboard, calendar, gallery and analytics
   should all update from the same data.
4. Open a pull request describing your change.

## 📄 License

[MIT](LICENSE) — free to use, fork, modify and share.
