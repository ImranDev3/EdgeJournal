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

## Setup (one-time, ~2 minutes)

1. Open **script.google.com** signed in to your Google account.
2. **New project** → delete the sample code.
3. Paste all of [`apps-script/Code.gs`](../apps-script/Code.gs).
4. Set `SYNC_TOKEN` to your own secret word.
5. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone with the link**
6. Approve permissions, copy the **Web App URL** (ends in `/exec`).
7. EdgeJournal → **Settings → Google Sheets Sync** → paste URL + token →
   **Connect Google Sheets**.
8. Your database is auto-created and your journal syncs. The header pill
   shows `● Sheets connected` / `✓ Saved to Sheets` from then on.

## How sync behaves

- **Auto-sync:** after every add / edit / delete / import (debounced ~1s),
  plus a pull when the app opens and when you come back online.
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
