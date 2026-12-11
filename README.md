# 📓 EdgeJournal

### Your trades. Your edge. Beautifully journalled.

**EdgeJournal** is a free, open-source trading journal that runs entirely in your
browser. Track every trade, review your month on a visual calendar, browse your
setups in a gallery, and analyse where your edge really comes from — pair,
session, emotion, timeframe.

No account. No server. No subscription. **Your data never leaves your browser.**

![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-10b981.svg)
![Made with HTML CSS JS](https://img.shields.io/badge/Made%20with-HTML%20%C2%B7%20CSS%20%C2%B7%20JS-12161f.svg)
![No build step](https://img.shields.io/badge/Build-none%20required-12161f.svg)

---

## ✨ Features

EdgeJournal is organised into clean, separate sections — one at a time, no
endless scrolling:

### 📊 Dashboard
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

### ⚙️ Settings
- Your own **setup names** and **emotions** lists, used throughout the trade form
- Export **JSON** backup / **CSV**, restore from backup, load demo data, clear all

### 🎨 Design
- Luxury dark theme: deep charcoal, gold and emerald, glassmorphism cards
- Clean typography, generous spacing, subtle animations, fully responsive
- One single HTML file — no frameworks, no CDN, works offline

---

## 🚀 Quick Start

```bash
git clone https://github.com/ImranDev3/EdgeJournal.git
cd EdgeJournal
# then simply open index.html in your browser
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
Nothing is uploaded anywhere. Use **Export JSON** in Settings to keep a backup
you control.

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
