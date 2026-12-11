/**
 * EdgeJournal — Google Sheets database (Apps Script web app)
 * ============================================================
 * Deploy this in YOUR OWN Google account (see README.md in this
 * folder). On first run it auto-creates a spreadsheet called
 * "EdgeJournal Database" in your Drive with sheets:
 *   Trades | DailyNotes | Settings | Accounts
 * Your journal then auto-syncs to that sheet. Nobody else can
 * see it — the data lives in your Google account, not on any
 * EdgeJournal server (there is no EdgeJournal server).
 *
 * 1. Change SYNC_TOKEN below to your own secret word.
 * 2. Deploy > New deployment > Web app
 *    Execute as: Me · Who has access: Anyone with the link
 * 3. Copy the Web App URL into EdgeJournal
 *    Settings > Google Sheets Sync, with the same token.
 */

var SYNC_TOKEN = 'change-me-to-your-own-secret';
var DB_NAME = 'EdgeJournal Database';

var TRADE_COLUMNS = ['id','date','pair','direction','session','timeframe',
  'entry','exit','sl','tp','rr','pips','result','emotion','setup','notes',
  'account','strategy','profit','fees','planFollowed','mistakes','tags',
  'source','updatedAt','json'];

/* ---------- entry points ---------- */

function doGet(e) {
  return handle_(e, null);
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) {}
  return handle_(e, body);
}

function handle_(e, body) {
  try {
    var params = (e && e.parameter) || {};
    var token = (body && body.token) || params.token || '';
    if (SYNC_TOKEN && token !== SYNC_TOKEN) {
      return json_({ ok: false, error: 'Invalid token. Check the token in Code.gs and in EdgeJournal Settings.' });
    }
    var action = (body && body.action) || params.action || 'load';
    var ss = getOrCreateDb_();

    if (action === 'setup' || action === 'load') {
      return json_(loadAll_(ss));
    }
    if (action === 'sync') {
      syncTrades_(ss, body.trades || [], body.deleted || []);
      syncDailyNotes_(ss, body.dailyNotes || {});
      syncSettings_(ss, body.settings || {}, body.accounts || []);
      return json_(loadAll_(ss));
    }
    return json_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

/* ---------- database setup (auto-create) ---------- */

function getOrCreateDb_() {
  var props = PropertiesService.getUserProperties();
  var id = props.getProperty('EDGEJOURNAL_DB_ID');
  var ss = null;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    var files = DriveApp.getFilesByName(DB_NAME);
    ss = files.hasNext() ? SpreadsheetApp.open(files.next())
                         : SpreadsheetApp.create(DB_NAME);
    props.setProperty('EDGEJOURNAL_DB_ID', ss.getId());
  }
  ensureSheet_(ss, 'Trades', TRADE_COLUMNS);
  ensureSheet_(ss, 'DailyNotes', ['date','plan','review','mood','updatedAt','json']);
  ensureSheet_(ss, 'Settings', ['key','value']);
  ensureSheet_(ss, 'Accounts', ['name']);
  var first = ss.getSheets()[0];
  if (first.getName() === 'Sheet1' && ss.getSheets().length > 1) ss.deleteSheet(first);
  return ss;
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold').setBackground('#1849cc').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/* ---------- load ---------- */

function loadAll_(ss) {
  var trades = readJsonColumn_(ss.getSheetByName('Trades'), TRADE_COLUMNS.length);
  var notesRows = readJsonColumn_(ss.getSheetByName('DailyNotes'), 6);
  var dailyNotes = {};
  notesRows.forEach(function (n) { if (n && n.date) dailyNotes[n.date] = n; });

  var settings = {};
  var settingsSheet = ss.getSheetByName('Settings');
  if (settingsSheet.getLastRow() > 1) {
    settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 2)
      .getValues().forEach(function (row) {
        if (row[0] === 'settings' && row[1]) {
          try { settings = JSON.parse(row[1]); } catch (err) {}
        }
      });
  }
  var accounts = [];
  var accountsSheet = ss.getSheetByName('Accounts');
  if (accountsSheet.getLastRow() > 1) {
    accounts = accountsSheet.getRange(2, 1, accountsSheet.getLastRow() - 1, 1)
      .getValues().map(function (r) { return r[0]; }).filter(String);
  }
  return {
    ok: true,
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    spreadsheetId: ss.getId(),
    trades: trades,
    dailyNotes: dailyNotes,
    settings: settings,
    accounts: accounts,
    deleted: readDeleted_(ss)
  };
}

function readJsonColumn_(sheet, jsonCol) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, jsonCol, sheet.getLastRow() - 1, 1).getValues()
    .map(function (r) { try { return JSON.parse(r[0]); } catch (err) { return null; } })
    .filter(function (x) { return x; });
}

function readDeleted_(ss) {
  var sheet = ss.getSheetByName('Settings');
  if (sheet.getLastRow() < 2) return [];
  var out = [];
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().forEach(function (row) {
    if (row[0] === 'deleted' && row[1]) {
      try { out = JSON.parse(row[1]); } catch (err) {}
    }
  });
  return out;
}

/* ---------- sync (upsert by id, last-write-wins) ---------- */

function syncTrades_(ss, incoming, deleted) {
  var sheet = ss.getSheetByName('Trades');
  var existing = {};
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, TRADE_COLUMNS.length)
      .getValues().forEach(function (row, i) {
        existing[row[0]] = { rowIndex: i + 2, updatedAt: String(row[24] || '') };
      });
  }
  var deletedIds = {};
  (deleted || []).forEach(function (d) { deletedIds[d.id] = true; });

  // Deletes first (newest row first so indexes stay valid)
  Object.keys(existing).sort(function (a, b) {
    return existing[b].rowIndex - existing[a].rowIndex;
  }).forEach(function (id) {
    if (deletedIds[id]) sheet.deleteRow(existing[id].rowIndex);
  });

  incoming.forEach(function (t) {
    if (!t || !t.id || deletedIds[t.id]) return;
    var row = TRADE_COLUMNS.map(function (col) {
      if (col === 'json') return JSON.stringify(t);
      if (col === 'mistakes' || col === 'tags') return (t[col] || []).join(', ');
      return t[col] == null ? '' : t[col];
    });
    var found = existing[t.id];
    if (found && !deletedIds[t.id]) {
      if (String(t.updatedAt || '') >= found.updatedAt) {
        sheet.getRange(found.rowIndex, 1, 1, TRADE_COLUMNS.length).setValues([row]);
      }
    } else if (!found) {
      sheet.appendRow(row);
    }
  });
  writeSetting_(ss, 'deleted', JSON.stringify(deleted || []));
}

function syncDailyNotes_(ss, notes) {
  var sheet = ss.getSheetByName('DailyNotes');
  var existing = {};
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues()
      .forEach(function (row, i) { existing[row[0]] = i + 2; });
  }
  Object.keys(notes || {}).forEach(function (date) {
    var n = notes[date] || {};
    var record = { date: date, plan: n.plan || '', review: n.review || '',
                   mood: n.mood || '', updatedAt: n.updatedAt || '' };
    var row = [date, record.plan, record.review, record.mood,
               record.updatedAt, JSON.stringify(record)];
    if (existing[date]) sheet.getRange(existing[date], 1, 1, 6).setValues([row]);
    else sheet.appendRow(row);
  });
}

function syncSettings_(ss, settings, accounts) {
  writeSetting_(ss, 'settings', JSON.stringify(settings || {}));
  var sheet = ss.getSheetByName('Accounts');
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).clearContent();
  }
  (accounts || []).forEach(function (name, i) {
    sheet.getRange(i + 2, 1).setValue(name);
  });
}

function writeSetting_(ss, key, value) {
  var sheet = ss.getSheetByName('Settings');
  if (sheet.getLastRow() > 1) {
    var keys = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (keys[i][0] === key) { sheet.getRange(i + 2, 2).setValue(value); return; }
    }
  }
  sheet.appendRow([key, value]);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
