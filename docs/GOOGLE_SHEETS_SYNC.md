# Google Sheets Sync — Your Own Auto-Database

## The idea

EdgeJournal is a static, open-source site. There is **no EdgeJournal server
and no shared account system** — that is exactly why it can be free forever.

Instead, your journal database lives in **your own Google account**:

- You deploy a tiny script (`apps-script/Code.gs`) in your Google account.
- It auto-creates a spreadsheet **“EdgeJournal Database”** in your Drive.
- EdgeJournal connects to your personal script URL and auto-syncs every
  add, edit, delete and import to that sheet.
- Your friend does the same with their Google account and gets **their own**
  spreadsheet. Completely separate data — automatic after connecting, no
  manual work, no one sees anyone else's journal.

```
You ──► EdgeJournal (browser) ──► your Apps Script ──► your Google Sheet
Friend ─► EdgeJournal (browser) ──► their Apps Script ─► their Google Sheet
```

## Setup (one-time, ~2 minutes — then fully automatic)

The easy way is the built-in **setup wizard**: on the Dashboard click
**Connect Google** on the blue banner (or **Settings → Open Setup Wizard**).

1. **Step 1 — Copy code:** click **Copy Connector Code** (your private sync
   token is generated for you and already inside the code), then
   **Open Google Apps Script**, sign in, **New project**, delete the sample
   code and paste.
2. **Step 2 — Deploy:** **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone with the link**
   - **Deploy → Authorize access**, then copy the **Web App URL**
     (ends in `/exec`).
3. **Step 3 — Connect:** paste the URL in the wizard and click
   **Connect & Create My Database**. Your **“EdgeJournal Database”** Sheet
   auto-creates in your Drive, your current trades save into it, and the
   wizard gives you a direct **Open My Google Sheet** link.

From then on there is nothing to do: the header pill shows
`Google Drive ✓ Synced`, and every add / edit / delete and every
MetaTrader or CSV import auto-saves to your Sheet (you will see
“Imported N trades → saving to your Google Sheet…”). Dashboard, calendar,
gallery, analytics and reports all read the same synced data, and the app
pulls the latest copy from your Sheet each time it opens.

Manual alternative: paste [`apps-script/Code.gs`](../apps-script/Code.gs)
yourself, set `SYNC_TOKEN`, deploy as above, then enter URL + token in
**Settings → Google Sheets Sync**. Settings also shows your connected
Sheet link and last-synced time, with Sync Now / Pull / Disconnect.

## How sync behaves

- **Auto-sync:** after every add / edit / delete / MetaTrader or CSV
  import (debounced ~1s), plus a pull when the app opens and a push when
  you come back online. If you are offline, changes queue in the browser
  and sync automatically on reconnect.
- **Manual controls:** Sync Now (push), Pull from Sheet, Disconnect.
- **Offline:** localStorage is the cache — everything works offline and
  syncs when reconnected.
- **Conflicts:** last-write-wins per trade by `updatedAt`. Deletes propagate
  via tombstones, so a deleted trade does not resurrect from another device.
- **What syncs:** trades, daily notes, settings (accounts, strategies,
  tag rules, prop rules, goals, checklist). Chart images stored as data URLs
  sync inside the trade JSON — very large images can hit Apps Script size
  limits, so image URLs are preferred for heavy screenshots.
- **Security:** the token is basic protection; treat URL + token like a
  password. The script only ever touches the one spreadsheet it created.

## Why not a "Sign in with Google" button?

A true one-click Google login (OAuth + Sheets API) requires the project
owner to register a Google Cloud OAuth client, configure consent screens,
and pass Google's verification review for sensitive scopes — and every fork
would need its own client ID. The Apps Script approach needs none of that,
works for every visitor with their own account, and keeps data ownership
100% with the user. `js/sync.js` is structured so an OAuth provider can be
added later (see [ROADMAP.md](ROADMAP.md)) without touching the rest of
the app. EdgeJournal will never show a fake login button that does not work.
