# Import Guide — MetaTrader & Any Broker

## MetaTrader 4 / 5 (statement import)
1. Open MT4/MT5 → **Account History** tab (bottom panel).
2. Right-click → **Custom Period** → choose your date range.
3. Right-click → **Save as Report** → save the `.htm` file.
4. EdgeJournal → **Import / Connect** → drag & drop the file (or choose it).
5. Review the preview → **Add to Journal**. Duplicates are skipped.
6. Imported trades land in the selected account, tagged `MT import`, and stay
   fully editable — add emotion, notes and chart images afterwards.

MT CSV exports work too (same drop zone).

## Any broker / exchange CSV (Binance, Bybit, prop firms, spreadsheets)
1. Export trade history as CSV from the site.
2. Drag & drop it into **Import / Connect**.
3. Map columns to journal fields (only **Date** and **Pair** are required;
   mapping is auto-guessed from headers).
4. Preview → **Add to Journal**.

## Why statement import instead of live account connection?
EdgeJournal is a static browser app with no server. Logging into your live
broker account from a web page would mean handing your password/API keys to
that page — unsafe, and impossible to do honestly without a backend.
Statement/CSV import is the safe standard used by open-source journals.
EdgeJournal will **never** ask for broker passwords or API keys.
