/* ================================================================
   EdgeJournal — Google Sheets sync
   ----------------------------------------------------------------
   How it works (and why): EdgeJournal is a static site with no
   server, so there is no central EdgeJournal database and no
   shared login. Instead, each person deploys the small Apps
   Script in apps-script/Code.gs inside THEIR OWN Google account
   (one-time, ~2 minutes). That script auto-creates a spreadsheet
   called "EdgeJournal Database" in their Drive and exposes it as
   a personal web-app URL. Paste that URL + your token here and
   your journal auto-syncs to your own Google Sheet.
   Your friend does the same with their account — completely
   separate data, nobody sees anyone else's journal.
   localStorage stays the offline cache; the app works fully
   without sync. Conflict rule: last-write-wins by updatedAt.
   ================================================================ */
'use strict';

const LS_DELETED = 'edgejournal_deleted_v1';
const LS_SYNC_BANNER = 'edgejournal_sync_banner_dismissed_v1';
/* Embedded copy of apps-script/Code.gs so the setup wizard's
   "Copy connector code" button works on any host (GitHub Pages,
   Netlify, file://) with no fetch. KEEP IN SYNC with Code.gs —
   if you edit one, paste the same change into the other. */
const CONNECTOR_CODE = "/**\n * EdgeJournal \u2014 Google Sheets database (Apps Script web app)\n * ============================================================\n * Deploy this in YOUR OWN Google account (see README.md in this\n * folder). On first run it auto-creates a spreadsheet called\n * \"EdgeJournal Database\" in your Drive with sheets:\n *   Trades | DailyNotes | Settings | Accounts\n * Your journal then auto-syncs to that sheet. Nobody else can\n * see it \u2014 the data lives in your Google account, not on any\n * EdgeJournal server (there is no EdgeJournal server).\n *\n * 1. Change SYNC_TOKEN below to your own secret word.\n * 2. Deploy > New deployment > Web app\n *    Execute as: Me \u00b7 Who has access: Anyone with the link\n * 3. Copy the Web App URL into EdgeJournal\n *    Settings > Google Sheets Sync, with the same token.\n */\n\nvar SYNC_TOKEN = 'change-me-to-your-own-secret';\nvar DB_NAME = 'EdgeJournal Database';\n\nvar TRADE_COLUMNS = ['id','date','pair','direction','session','timeframe',\n  'entry','exit','sl','tp','rr','pips','result','emotion','setup','notes',\n  'account','strategy','profit','fees','planFollowed','mistakes','tags',\n  'source','updatedAt','json'];\n\n/* ---------- entry points ---------- */\n\nfunction doGet(e) {\n  return handle_(e, null);\n}\n\nfunction doPost(e) {\n  var body = {};\n  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) {}\n  return handle_(e, body);\n}\n\nfunction handle_(e, body) {\n  try {\n    var params = (e && e.parameter) || {};\n    var token = (body && body.token) || params.token || '';\n    if (SYNC_TOKEN && token !== SYNC_TOKEN) {\n      return json_({ ok: false, error: 'Invalid token. Check the token in Code.gs and in EdgeJournal Settings.' });\n    }\n    var action = (body && body.action) || params.action || 'load';\n    var ss = getOrCreateDb_();\n\n    if (action === 'setup' || action === 'load') {\n      return json_(loadAll_(ss));\n    }\n    if (action === 'sync') {\n      syncTrades_(ss, body.trades || [], body.deleted || []);\n      syncDailyNotes_(ss, body.dailyNotes || {});\n      syncSettings_(ss, body.settings || {}, body.accounts || []);\n      return json_(loadAll_(ss));\n    }\n    return json_({ ok: false, error: 'Unknown action: ' + action });\n  } catch (err) {\n    return json_({ ok: false, error: String(err && err.message || err) });\n  }\n}\n\n/* ---------- database setup (auto-create) ---------- */\n\nfunction getOrCreateDb_() {\n  var props = PropertiesService.getUserProperties();\n  var id = props.getProperty('EDGEJOURNAL_DB_ID');\n  var ss = null;\n  if (id) {\n    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }\n  }\n  if (!ss) {\n    var files = DriveApp.getFilesByName(DB_NAME);\n    ss = files.hasNext() ? SpreadsheetApp.open(files.next())\n                         : SpreadsheetApp.create(DB_NAME);\n    props.setProperty('EDGEJOURNAL_DB_ID', ss.getId());\n  }\n  ensureSheet_(ss, 'Trades', TRADE_COLUMNS);\n  ensureSheet_(ss, 'DailyNotes', ['date','plan','review','mood','updatedAt','json']);\n  ensureSheet_(ss, 'Settings', ['key','value']);\n  ensureSheet_(ss, 'Accounts', ['name']);\n  var first = ss.getSheets()[0];\n  if (first.getName() === 'Sheet1' && ss.getSheets().length > 1) ss.deleteSheet(first);\n  return ss;\n}\n\nfunction ensureSheet_(ss, name, headers) {\n  var sheet = ss.getSheetByName(name);\n  if (!sheet) sheet = ss.insertSheet(name);\n  if (sheet.getLastRow() === 0) {\n    sheet.appendRow(headers);\n    sheet.getRange(1, 1, 1, headers.length)\n      .setFontWeight('bold').setBackground('#1849cc').setFontColor('#ffffff');\n    sheet.setFrozenRows(1);\n  }\n  return sheet;\n}\n\n/* ---------- load ---------- */\n\nfunction loadAll_(ss) {\n  var trades = readJsonColumn_(ss.getSheetByName('Trades'), TRADE_COLUMNS.length);\n  var notesRows = readJsonColumn_(ss.getSheetByName('DailyNotes'), 6);\n  var dailyNotes = {};\n  notesRows.forEach(function (n) { if (n && n.date) dailyNotes[n.date] = n; });\n\n  var settings = {};\n  var settingsSheet = ss.getSheetByName('Settings');\n  if (settingsSheet.getLastRow() > 1) {\n    settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 2)\n      .getValues().forEach(function (row) {\n        if (row[0] === 'settings' && row[1]) {\n          try { settings = JSON.parse(row[1]); } catch (err) {}\n        }\n      });\n  }\n  var accounts = [];\n  var accountsSheet = ss.getSheetByName('Accounts');\n  if (accountsSheet.getLastRow() > 1) {\n    accounts = accountsSheet.getRange(2, 1, accountsSheet.getLastRow() - 1, 1)\n      .getValues().map(function (r) { return r[0]; }).filter(String);\n  }\n  return {\n    ok: true,\n    spreadsheetName: ss.getName(),\n    spreadsheetUrl: ss.getUrl(),\n    spreadsheetId: ss.getId(),\n    trades: trades,\n    dailyNotes: dailyNotes,\n    settings: settings,\n    accounts: accounts,\n    deleted: readDeleted_(ss)\n  };\n}\n\nfunction readJsonColumn_(sheet, jsonCol) {\n  if (!sheet || sheet.getLastRow() < 2) return [];\n  return sheet.getRange(2, jsonCol, sheet.getLastRow() - 1, 1).getValues()\n    .map(function (r) { try { return JSON.parse(r[0]); } catch (err) { return null; } })\n    .filter(function (x) { return x; });\n}\n\nfunction readDeleted_(ss) {\n  var sheet = ss.getSheetByName('Settings');\n  if (sheet.getLastRow() < 2) return [];\n  var out = [];\n  sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues().forEach(function (row) {\n    if (row[0] === 'deleted' && row[1]) {\n      try { out = JSON.parse(row[1]); } catch (err) {}\n    }\n  });\n  return out;\n}\n\n/* ---------- sync (upsert by id, last-write-wins) ---------- */\n\nfunction syncTrades_(ss, incoming, deleted) {\n  var sheet = ss.getSheetByName('Trades');\n  var existing = {};\n  if (sheet.getLastRow() > 1) {\n    sheet.getRange(2, 1, sheet.getLastRow() - 1, TRADE_COLUMNS.length)\n      .getValues().forEach(function (row, i) {\n        existing[row[0]] = { rowIndex: i + 2, updatedAt: String(row[24] || '') };\n      });\n  }\n  var deletedIds = {};\n  (deleted || []).forEach(function (d) { deletedIds[d.id] = true; });\n\n  // Deletes first (newest row first so indexes stay valid)\n  Object.keys(existing).sort(function (a, b) {\n    return existing[b].rowIndex - existing[a].rowIndex;\n  }).forEach(function (id) {\n    if (deletedIds[id]) sheet.deleteRow(existing[id].rowIndex);\n  });\n\n  incoming.forEach(function (t) {\n    if (!t || !t.id || deletedIds[t.id]) return;\n    var row = TRADE_COLUMNS.map(function (col) {\n      if (col === 'json') return JSON.stringify(t);\n      if (col === 'mistakes' || col === 'tags') return (t[col] || []).join(', ');\n      return t[col] == null ? '' : t[col];\n    });\n    var found = existing[t.id];\n    if (found && !deletedIds[t.id]) {\n      if (String(t.updatedAt || '') >= found.updatedAt) {\n        sheet.getRange(found.rowIndex, 1, 1, TRADE_COLUMNS.length).setValues([row]);\n      }\n    } else if (!found) {\n      sheet.appendRow(row);\n    }\n  });\n  writeSetting_(ss, 'deleted', JSON.stringify(deleted || []));\n}\n\nfunction syncDailyNotes_(ss, notes) {\n  var sheet = ss.getSheetByName('DailyNotes');\n  var existing = {};\n  if (sheet.getLastRow() > 1) {\n    sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues()\n      .forEach(function (row, i) { existing[row[0]] = i + 2; });\n  }\n  Object.keys(notes || {}).forEach(function (date) {\n    var n = notes[date] || {};\n    var record = { date: date, plan: n.plan || '', review: n.review || '',\n                   mood: n.mood || '', updatedAt: n.updatedAt || '' };\n    var row = [date, record.plan, record.review, record.mood,\n               record.updatedAt, JSON.stringify(record)];\n    if (existing[date]) sheet.getRange(existing[date], 1, 1, 6).setValues([row]);\n    else sheet.appendRow(row);\n  });\n}\n\nfunction syncSettings_(ss, settings, accounts) {\n  writeSetting_(ss, 'settings', JSON.stringify(settings || {}));\n  var sheet = ss.getSheetByName('Accounts');\n  if (sheet.getLastRow() > 1) {\n    sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).clearContent();\n  }\n  (accounts || []).forEach(function (name, i) {\n    sheet.getRange(i + 2, 1).setValue(name);\n  });\n}\n\nfunction writeSetting_(ss, key, value) {\n  var sheet = ss.getSheetByName('Settings');\n  if (sheet.getLastRow() > 1) {\n    var keys = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();\n    for (var i = 0; i < keys.length; i++) {\n      if (keys[i][0] === key) { sheet.getRange(i + 2, 2).setValue(value); return; }\n    }\n  }\n  sheet.appendRow([key, value]);\n}\n\nfunction json_(obj) {\n  return ContentService.createTextOutput(JSON.stringify(obj))\n    .setMimeType(ContentService.MimeType.JSON);\n}\n";
let syncTimer = null;
let syncBusy = false;
let applyingRemote = false;

function syncConfig(){
  return settings.sync || { url:'', token:'', lastSynced:'' };
}
function deletedIds(){
  try{ return JSON.parse(localStorage.getItem(LS_DELETED) || '[]'); }catch(e){ return []; }
}
function setDeletedIds(list){ localStorage.setItem(LS_DELETED, JSON.stringify(list)); }
function markDeleted(id){
  const list = deletedIds().filter(d=>d.id!==id);
  list.push({ id, deletedAt:new Date().toISOString() });
  setDeletedIds(list);
}
function unmarkDeleted(id){ setDeletedIds(deletedIds().filter(d=>d.id!==id)); }

function setSyncStatus(state, extra){
  const pill = $('syncPill');
  const labels = {
    off:'○ Local only', connected:'Google Drive ✓ Synced', syncing:'◌ Syncing to Google Drive…',
    saved:'Google Drive ✓ Synced', offline:'⚠ Google Drive offline — will sync', error:'⚠ Sync error'
  };
  if(pill){
    pill.textContent = labels[state] || state;
    pill.style.color = state==='saved'||state==='connected' ? 'var(--emerald-light)'
      : state==='error'||state==='offline' ? 'var(--amber)' : 'var(--muted)';
  }
  const side = $('sidebarGoogleStatus');
  if(side && !(typeof googleSignedIn==='function' && googleSignedIn()))
    side.textContent = labels[state] || state;
  const detail = $('syncStatusText');
  if(detail){
    const last = syncConfig().lastSynced;
    detail.textContent = (labels[state] || state) +
      (last ? ` · last synced ${new Date(last).toLocaleString()}` : '') +
      (extra ? ` · ${extra}` : '');
  }
  updateSyncUI();
}

/* Dashboard banner + Settings connected panel. */
function updateSyncUI(){
  const cfg = syncConfig();
  const banner = $('syncBanner');
  if(banner)
    banner.hidden = !!cfg.url ||
      (typeof googleSignedIn === 'function' && googleSignedIn()) ||
      localStorage.getItem(LS_SYNC_BANNER) === '1';
  const panel = $('syncConnectedInfo');
  if(panel){
    if(cfg.url){
      panel.hidden = false;
      const last = cfg.lastSynced
        ? ` · last synced ${new Date(cfg.lastSynced).toLocaleString()}` : '';
      panel.innerHTML = `☁️ <b>Connected to your Google Drive</b>` +
        (cfg.sheetName ? ` — database: <b>${esc(cfg.sheetName)}</b>` : '') + esc(last) +
        `<br>Every add, edit, delete and MetaTrader/CSV import auto-saves to your Google Sheet.` +
        (cfg.sheetUrl
          ? `<br><a href="${esc(cfg.sheetUrl)}" target="_blank" rel="noopener">↗ Open my Google Sheet</a>`
          : '');
    } else panel.hidden = true;
  }
}

/* Remember the user's Sheet name/URL returned by the connector. */
function rememberSheet(data){
  if(!data || (!data.spreadsheetUrl && !data.spreadsheetName)) return;
  settings.sync = { ...syncConfig(),
    sheetName: data.spreadsheetName || syncConfig().sheetName || '',
    sheetUrl: data.spreadsheetUrl || syncConfig().sheetUrl || '' };
  localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
}

/* Called from saveTrades()/saveSettings() — debounced auto-sync. */
function scheduleSync(){
  if(applyingRemote) return;
  // One-click Google sign-in takes precedence when signed in.
  if(typeof googleSignedIn === 'function' && googleSignedIn()){
    scheduleGoogleSync(); return;
  }
  const cfg = syncConfig();
  if(!cfg.url) { setSyncStatus('off'); return; }
  setSyncStatus('syncing');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(()=>pushSync(false), 1200);
}

async function syncFetch(action, payload){
  const cfg = syncConfig();
  if(!cfg.url) throw new Error('No sync URL configured');
  if(action === 'load'){
    const sep = cfg.url.includes('?') ? '&' : '?';
    const res = await fetch(cfg.url + sep + 'action=load&token=' + encodeURIComponent(cfg.token || ''));
    if(!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }
  // text/plain avoids a CORS preflight, which Apps Script cannot answer.
  const res = await fetch(cfg.url, {
    method:'POST',
    headers:{ 'Content-Type':'text/plain;charset=utf-8' },
    body: JSON.stringify({ token: cfg.token || '', action, ...payload })
  });
  if(!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

function syncPayload(){
  const { sync, ...settingsToSync } = settings;
  return {
    trades,
    dailyNotes: settings.dailyNotes || {},
    settings: settingsToSync,
    accounts: settings.accounts,
    deleted: deletedIds()
  };
}

/* Merge remote data in: last-write-wins by updatedAt per trade. */
function mergeRemote(data){
  if(!data || data.ok === false) throw new Error(data?.error || 'Sync endpoint returned an error');
  rememberSheet(data);
  applyingRemote = true;
  try{
    const remoteTrades = Array.isArray(data.trades) ? data.trades : [];
    const byId = new Map(trades.map(t=>[t.id, t]));
    for(const rt of remoteTrades){
      const local = byId.get(rt.id);
      if(!local || String(rt.updatedAt||'') > String(local.updatedAt||''))
        byId.set(rt.id, normaliseTrade(rt));
    }
    const deleted = new Set([...deletedIds().map(d=>d.id),
                             ...((data.deleted||[]).map(d=>d.id))]);
    trades = [...byId.values()].filter(t=>!deleted.has(t.id));
    if(data.dailyNotes && typeof data.dailyNotes === 'object'){
      settings.dailyNotes = { ...data.dailyNotes, ...(settings.dailyNotes||{}) };
    }
    if(data.settings && typeof data.settings === 'object'){
      const keepSync = settings.sync;
      settings = { ...settings, ...data.settings, sync: keepSync };
    }
    localStorage.setItem(LS_TRADES, JSON.stringify(trades));
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  } finally { applyingRemote = false; }
}

async function pushSync(manual){
  const cfg = syncConfig();
  if(!cfg.url || syncBusy) return;
  syncBusy = true; setSyncStatus('syncing');
  try{
    const data = await syncFetch('sync', syncPayload());
    mergeRemote(data);
    settings.sync = { ...syncConfig(), lastSynced:new Date().toISOString() };
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    setSyncStatus('saved');
    renderAll();
    if(manual) toast('Synced with your Google Sheet.');
  }catch(err){
    setSyncStatus(navigator.onLine ? 'error' : 'offline', String(err.message||err));
    if(manual) toast('Sync failed: ' + (err.message||err) + ' — your local journal is safe.');
  } finally { syncBusy = false; }
}

async function pullSync(manual){
  const cfg = syncConfig();
  if(!cfg.url){ toast('Paste your Apps Script Web App URL first.'); return; }
  setSyncStatus('syncing');
  try{
    const data = await syncFetch('load');
    mergeRemote(data);
    settings.sync = { ...syncConfig(), lastSynced:new Date().toISOString() };
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    setSyncStatus('saved');
    calCursor = initialCalendarMonth();
    renderAll();
    if(manual) toast('Pulled latest data from your Google Sheet.');
  }catch(err){
    setSyncStatus(navigator.onLine ? 'error' : 'offline', String(err.message||err));
    if(manual) toast('Pull failed: ' + (err.message||err));
  }
}

async function connectSync(urlArg, tokenArg){
  const url = (urlArg ?? $('sync-url').value).trim();
  const token = (tokenArg ?? $('sync-token').value).trim();
  if(!url){ toast('Paste your Apps Script Web App URL first (or open the setup wizard).'); return null; }
  settings.sync = { ...syncConfig(), url, token };
  localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  setSyncStatus('syncing', 'testing connection + creating your database…');
  try{
    // First call auto-creates the "EdgeJournal Database" spreadsheet + sheets.
    const data = await syncFetch('setup', {});
    if(data && data.ok === false) throw new Error(data.error || 'Setup failed');
    mergeRemote(data);
    setSyncStatus('connected', data.spreadsheetName ? `database: ${data.spreadsheetName}` : '');
    toast('Connected! Your Google Sheet database is ready. Syncing your journal…');
    await pushSync(false);
    fillSyncForm();
    return data;
  }catch(err){
    setSyncStatus('error', String(err.message||err));
    toast('Could not connect: ' + (err.message||err) +
      ' — check the URL, token, and that the web app access is “Anyone with the link”.');
    throw err;
  }
}

/* ---------- Setup wizard (2-minute one-time connect) ---------- */
function makeSyncToken(){
  const bytes = new Uint8Array(12);
  (window.crypto || {}).getRandomValues
    ? crypto.getRandomValues(bytes)
    : bytes.forEach((_,i)=>bytes[i] = Math.floor(Math.random()*256));
  return 'ej-' + [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function showWizardStep(n){
  document.querySelectorAll('.wizard-panel').forEach(panel=>{
    panel.hidden = Number(panel.dataset.panel) !== n;
  });
  document.querySelectorAll('.wizard-dot').forEach(dot=>{
    const d = Number(dot.dataset.dot);
    dot.classList.toggle('active', d === n);
    dot.classList.toggle('done', d < n);
  });
}
function openSyncWizard(){
  const cfg = syncConfig();
  const token = cfg.token || makeSyncToken();
  if($('wizard-token')) $('wizard-token').value = token;
  if($('wizard-token2')) $('wizard-token2').value = token;
  if($('wizard-url') && cfg.url) $('wizard-url').value = cfg.url;
  if($('wizardStatus')) $('wizardStatus').textContent = '';
  if($('wizardCopyNote')) $('wizardCopyNote').textContent = '';
  showWizardStep(1);
  $('syncWizardOverlay').classList.add('open');
}
async function copyConnectorCode(){
  const token = $('wizard-token').value.trim() || makeSyncToken();
  $('wizard-token').value = token;
  if($('wizard-token2')) $('wizard-token2').value = token;
  const code = CONNECTOR_CODE.replace('change-me-to-your-own-secret', token);
  try{
    await navigator.clipboard.writeText(code);
  }catch(e){
    const ta = document.createElement('textarea');
    ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  if($('wizardCopyNote'))
    $('wizardCopyNote').textContent =
      '✓ Connector code copied (your token is already inside it). Now open Apps Script, create a New project, delete the sample code and paste.';
  toast('Connector code copied — paste it into your new Apps Script project.');
}
async function wizardConnect(){
  const url = $('wizard-url').value.trim();
  const token = $('wizard-token2').value.trim();
  const status = $('wizardStatus');
  if(!url){ status.textContent = 'Paste your Web App URL first (Step 2, it ends with /exec).'; return; }
  if(!/script\.google\.com\/macros\//.test(url))
    status.textContent = 'That does not look like an Apps Script Web App URL — it should start with https://script.google.com/macros/ and end with /exec. Trying anyway…';
  const btn = $('wizardConnectBtn');
  btn.disabled = true; btn.textContent = 'Creating your database…';
  status.textContent = 'Connecting to your Google account and creating your “EdgeJournal Database” Sheet…';
  try{
    await connectSync(url, token);
    const cfg = syncConfig();
    const link = $('wizardSheetLink');
    if(link && cfg.sheetUrl){ link.href = cfg.sheetUrl; link.hidden = false; }
    if($('wizardSuccessText'))
      $('wizardSuccessText').textContent =
        `Connected! Your “${cfg.sheetName || 'EdgeJournal Database'}” Sheet is ready in your Google Drive` +
        ` and your ${trades.length} trade${trades.length === 1 ? '' : 's'} auto-saved into it.`;
    localStorage.removeItem(LS_SYNC_BANNER);
    showWizardStep(4);
  }catch(err){
    status.textContent = 'Could not connect: ' + (err.message || err) +
      ' — check the URL, that the token matches Step 1, and that web app access is “Anyone with the link”, then try again.';
  } finally {
    btn.disabled = false; btn.textContent = 'Connect & Create My Database';
  }
}

function fillSyncForm(){
  const cfg = syncConfig();
  if($('sync-url')) $('sync-url').value = cfg.url || '';
  if($('sync-token')) $('sync-token').value = cfg.token || '';
  if(typeof googleSignedIn === 'function' && googleSignedIn())
    setGoogleStatus('saved');
  else setSyncStatus(cfg.url ? 'connected' : 'off');
  updateSyncUI();
}
document.addEventListener('DOMContentLoaded', ()=>{
  const connectBtn = $('syncConnectBtn');
  if(!connectBtn) return;
  connectBtn.addEventListener('click', ()=>connectSync().catch(()=>{}));
  const wizardBtn = $('syncWizardBtn');
  if(wizardBtn) wizardBtn.addEventListener('click', openSyncWizard);
  const bannerBtn = $('syncBannerConnectBtn');
  if(bannerBtn) bannerBtn.addEventListener('click', openSyncWizard);
  const bannerX = $('syncBannerDismissBtn');
  if(bannerX) bannerX.addEventListener('click', ()=>{
    localStorage.setItem(LS_SYNC_BANNER, '1'); updateSyncUI();
  });
  const copyBtn = $('wizardCopyBtn');
  if(copyBtn) copyBtn.addEventListener('click', copyConnectorCode);
  const tokenBtn = $('wizardTokenBtn');
  if(tokenBtn) tokenBtn.addEventListener('click', ()=>{
    const token = makeSyncToken();
    $('wizard-token').value = token;
    if($('wizard-token2')) $('wizard-token2').value = token;
    if($('wizardCopyNote'))
      $('wizardCopyNote').textContent = 'New token generated — copy the connector code again so the token inside it matches.';
  });
  const wizardConnectBtn = $('wizardConnectBtn');
  if(wizardConnectBtn) wizardConnectBtn.addEventListener('click', wizardConnect);
  document.querySelectorAll('[data-wizard-next]').forEach(btn=>
    btn.addEventListener('click', ()=>showWizardStep(Number(btn.dataset.wizardNext))));
  $('syncNowBtn').addEventListener('click', ()=>pushSync(true));
  $('syncPullBtn').addEventListener('click', ()=>pullSync(true));
  $('syncDisconnectBtn').addEventListener('click', ()=>{
    settings.sync = { url:'', token:'', lastSynced:'', sheetName:'', sheetUrl:'' };
    localStorage.removeItem(LS_SYNC_BANNER);
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    fillSyncForm(); toast('Disconnected. Your journal stays in this browser.');
  });
  fillSyncForm();
  // Apps Script pull only when not signed in with one-click Google
  // (google-auth.js pulls on sign-in / session restore itself).
  if(syncConfig().url &&
     !(typeof googleSignedIn === 'function' && googleSignedIn()))
    pullSync(false);
});
window.addEventListener('online', ()=>{
  if(typeof googleSignedIn === 'function' && googleSignedIn()) return; // google-auth.js handles it
  if(syncConfig().url) pushSync(false);
});
