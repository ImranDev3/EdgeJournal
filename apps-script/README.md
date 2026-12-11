# EdgeJournal — Google Sheets Database Setup

This folder contains `Code.gs`, a tiny Google Apps Script that turns **your
own Google account** into your EdgeJournal database. On first run it
auto-creates a spreadsheet called **“EdgeJournal Database”** in your Drive
(sheets: `Trades`, `DailyNotes`, `Settings`, `Accounts`) and your journal
auto-syncs to it.

Every person deploys their own copy: you get your sheet, your friend gets
theirs. There is no shared EdgeJournal server and nobody can see your data.

## One-time setup (~2 minutes)

1. Go to **script.google.com** (signed in with the Google account where you
   want your journal database to live).
2. Click **New project**. Delete the sample code.
3. Open [`Code.gs`](Code.gs) from this repo, copy everything, paste it in.
4. Change the first setting to your own secret:
   `var SYNC_TOKEN = 'your-own-secret-word';`
5. Click **Deploy → New deployment**. Choose type **Web app**.
   - Description: `EdgeJournal Sync`
   - Execute as: **Me**
   - Who has access: **Anyone with the link**
6. Click **Deploy**, approve the permissions (it only touches the
   spreadsheet it creates), and copy the **Web App URL** (ends with `/exec`).
7. Open EdgeJournal → **Settings → Google Sheets Sync**:
   paste the URL, enter the same token, click **Connect Google Sheets**.
8. Done. Your database spreadsheet is auto-created, your journal syncs
   immediately, and every add / edit / delete / import auto-syncs from then on.

## Notes

- **Token:** basic protection so random people with the URL cannot write to
  your sheet. Keep the URL + token private, like a password.
- **Updating the script:** if you change `Code.gs` later, use
  **Deploy → Manage deployments → Edit → New version** so the URL stays same.
- **Conflicts:** last-write-wins per trade (by `updatedAt`). Journal on one
  device at a time for the cleanest result; pull before you start on another.
- **Offline:** EdgeJournal keeps working from local storage and syncs when
  you are back online.
- **Your data:** open the “EdgeJournal Database” spreadsheet in Drive any
  time — every trade is a readable row, plus a JSON column the app uses for
  exact restore.
