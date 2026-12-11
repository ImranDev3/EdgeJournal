/* ================================================================
   EdgeJournal — one-click "Sign in with Google" (no server)
   ----------------------------------------------------------------
   Uses Google Identity Services (GIS) OAuth token client in the
   browser. After one click + Google account chooser, EdgeJournal
   finds or auto-creates the "EdgeJournal Database" spreadsheet in
   YOUR Google Drive and syncs your journal to it through the
   Drive + Sheets APIs. Every user gets their own Sheet in their
   own account — nobody sees anyone else's data.

   Scopes (minimum needed):
     openid email profile  -> show who is signed in
     drive.file            -> only files this app creates/opens
     spreadsheets          -> read/write that spreadsheet
   The access token lives in memory + sessionStorage only (gone
   when the tab closes). No token is ever sent anywhere except
   Google's own APIs. There is no EdgeJournal server.

   Needs GOOGLE_CLIENT_ID in js/google-config.js (owner one-time
   setup: docs/GOOGLE_ONE_CLICK_SETUP.md). Without it, the button
   shows a setup-needed message — never a fake login. The manual
   Apps Script sync (js/sync.js) stays as fallback; when signed
   in with Google, one-click sync takes precedence.
   ================================================================ */
'use strict';

const GOOGLE_SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets'
].join(' ');
const GOOGLE_DB_NAME = 'EdgeJournal Database';
const GOOGLE_SETUP_DOC =
  'https://github.com/ImranDev3/EdgeJournal/blob/main/docs/GOOGLE_ONE_CLICK_SETUP.md';
const LS_GOOGLE_SHEET = 'edgejournal_google_sheet_v1';
const SS_GOOGLE_TOKEN = 'edgejournal_google_token_v1';
/* Same columns as the Apps Script database, so both sync paths
   read/write the same Sheet shape. Last column is full JSON. */
const GOOGLE_TRADE_COLUMNS = ['id','date','pair','direction','session','timeframe',
  'entry','exit','sl','tp','rr','pips','result','emotion','setup','notes',
  'account','strategy','profit','fees','planFollowed','mistakes','tags',
  'source','updatedAt','json'];
const GOOGLE_SHEETS = {
  Trades: GOOGLE_TRADE_COLUMNS,
  DailyNotes: ['date','plan','review','mood','updatedAt','json'],
  Settings: ['key','value'],
  Accounts: ['name']
};

let googleToken = '';          // access token (memory + sessionStorage)
let googleTokenExpiry = 0;
let googleUser = null;         // { name, email, picture }
let googleSheetId = '';
let googleSheetUrl = '';
let googleTokenClient = null;
let googleSyncTimer = null;
let googleSyncBusy = false;
let googleSyncDirty = false;

function googleConfigured(){
  return typeof GOOGLE_CLIENT_ID === 'string' && GOOGLE_CLIENT_ID.trim().length > 0;
}
function googleSignedIn(){
  return !!googleToken && Date.now() < googleTokenExpiry;
}
window.__ejGoogleSignedIn = googleSignedIn;

/* ---------- UI ---------- */
function googleWho(){
  if(!googleUser) return '';
  return googleUser.name || googleUser.email || '';
}
function setGoogleStatus(state, extra){
  const pill = $('syncPill');
  const who = googleWho();
  const labels = {
    signedin: 'Google ✓' + (who ? ' ' + who : ' Synced'),
    syncing: '◌ Syncing to Google…',
    saved: 'Google ✓' + (who ? ' ' + who : ' Synced'),
    error: '⚠ Google sync error',
    offline: '⚠ Google offline — will sync'
  };
  if(pill && labels[state]){
    pill.textContent = labels[state];
    pill.style.color = state === 'saved' || state === 'signedin'
      ? 'var(--emerald-light)'
      : state === 'error' || state === 'offline' ? 'var(--amber)' : 'var(--muted)';
    pill.title = googleUser && googleUser.email
      ? 'Signed in as ' + googleUser.email : 'Google sync status';
  }
  const side = $('sidebarGoogleStatus');
  if(side) side.textContent = (pill && labels[state]) ? labels[state] : side.textContent;
  const detail = $('googleStatusText');
  if(detail){
    detail.textContent = googleSignedIn()
      ? 'Signed in' + (who ? ' as ' + who : '') +
        (googleUser && googleUser.email && googleUser.name ? ' (' + googleUser.email + ')' : '') +
        ' · database: ' + GOOGLE_DB_NAME + (extra ? ' · ' + extra : '')
      : (extra || 'Not signed in. One click connects your own Google Sheet database.');
  }
  updateGoogleUI();
}
function updateGoogleUI(){
  const signedIn = googleSignedIn();
  document.querySelectorAll('[data-google-signin]').forEach(btn=>{
    btn.hidden = signedIn;
  });
  document.querySelectorAll('[data-google-signout]').forEach(btn=>{
    btn.hidden = !signedIn;
  });
  const avatar = $('topAvatar');
  if(avatar){
    const who = googleWho();
    avatar.textContent = signedIn && who
      ? who.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase() : 'EJ';
    avatar.title = signedIn && googleUser && googleUser.email
      ? 'Signed in as ' + googleUser.email : 'Account & settings';
  }
  const sheetLink = $('googleSheetLink');
  if(sheetLink){
    sheetLink.hidden = !(signedIn && googleSheetUrl);
    if(googleSheetUrl) sheetLink.href = googleSheetUrl;
  }
  if(typeof updateSyncUI === 'function') updateSyncUI();
}
function googleSetupNeeded(){
  const msg = 'One-click Google sign-in needs a one-time owner setup first ' +
    '(Google Client ID). Manual setup below works right now.';
  toast(msg);
  const detail = $('googleStatusText');
  if(detail){
    detail.innerHTML = '⚠ One-click sign-in is not set up yet. Owner: follow ' +
      '<a href="' + GOOGLE_SETUP_DOC + '" target="_blank" rel="noopener">' +
      'docs/GOOGLE_ONE_CLICK_SETUP.md</a> (one time, ~5 minutes), paste the ' +
      'Client ID in js/google-config.js, and this button works in one click. ' +
      'Until then, use Manual setup — it works today.';
  }
  const bannerNote = $('googleBannerNote');
  if(bannerNote){
    bannerNote.innerHTML = '⚠ One-click needs a one-time owner setup — ' +
      '<a href="' + GOOGLE_SETUP_DOC + '" target="_blank" rel="noopener">see the guide</a>. ' +
      'Manual setup works right now.';
    bannerNote.hidden = false;
  }
}

/* ---------- GIS loading + sign in / out ---------- */
function loadGoogleIdentity(){
  return new Promise((resolve, reject)=>{
    if(window.google && google.accounts && google.accounts.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true; s.defer = true;
    s.onload = ()=>resolve();
    s.onerror = ()=>reject(new Error('Could not load Google sign-in (offline?)'));
    document.head.appendChild(s);
  });
}
async function initGoogleTokenClient(){
  await loadGoogleIdentity();
  if(googleTokenClient) return googleTokenClient;
  googleTokenClient = google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID.trim(),
    scope: GOOGLE_SCOPES,
    callback: ()=>{},           // replaced per request below
    error_callback: ()=>{}
  });
  return googleTokenClient;
}
function requestGoogleToken(prompt){
  return new Promise(async (resolve, reject)=>{
    try{
      const client = await initGoogleTokenClient();
      client.callback = (resp)=>{
        if(resp && resp.access_token){
          googleToken = resp.access_token;
          googleTokenExpiry = Date.now() + (Number(resp.expires_in) || 3600) * 1000 - 60000;
          try{
            sessionStorage.setItem(SS_GOOGLE_TOKEN, JSON.stringify({
              token: googleToken, expiry: googleTokenExpiry, user: googleUser
            }));
          }catch(e){}
          resolve(resp);
        } else reject(new Error((resp && resp.error) || 'Google sign-in was cancelled'));
      };
      client.error_callback = (err)=>
        reject(new Error((err && err.type) || 'Google sign-in popup was closed'));
      client.requestAccessToken({ prompt: prompt == null ? '' : prompt });
    }catch(err){ reject(err); }
  });
}
async function googleSignIn(){
  if(!googleConfigured()){ googleSetupNeeded(); return; }
  try{
    setGoogleStatus('syncing', 'opening Google sign-in…');
    await requestGoogleToken('');
    await fetchGoogleUser();
    await connectGoogleDatabase();       // find or auto-create the Sheet
    setGoogleStatus('signedin');
    toast('Signed in with Google' + (googleWho() ? ' as ' + googleWho() : '') +
      ' — your journal now auto-saves to your Google Sheet.');
    await pullGoogleSync(false);          // pull first, then push merged data
    await pushGoogleSync(false);
  }catch(err){
    setGoogleStatus(googleSignedIn() ? 'error' : 'signedin', '');
    if(!googleSignedIn()) updateGoogleUI();
    toast('Google sign-in did not finish: ' + (err.message || err) +
      ' — your local journal is safe. You can also use Manual setup.');
  }
}
function googleSignOut(){
  const token = googleToken;
  googleToken = ''; googleTokenExpiry = 0; googleUser = null;
  googleSheetId = ''; googleSheetUrl = '';
  try{ sessionStorage.removeItem(SS_GOOGLE_TOKEN); }catch(e){}
  if(token && window.google && google.accounts && google.accounts.oauth2)
    google.accounts.oauth2.revoke(token, ()=>{});
  updateGoogleUI();
  if(typeof fillSyncForm === 'function') fillSyncForm();
  else setGoogleStatus('signedin', 'Signed out. Your journal stays in this browser.');
  toast('Signed out of Google. Your journal stays in this browser and in your Google Sheet.');
}
async function fetchGoogleUser(){
  try{
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + googleToken }
    });
    if(res.ok){
      const u = await res.json();
      googleUser = { name: u.name || '', email: u.email || '', picture: u.picture || '' };
      try{
        sessionStorage.setItem(SS_GOOGLE_TOKEN, JSON.stringify({
          token: googleToken, expiry: googleTokenExpiry, user: googleUser
        }));
      }catch(e){}
    }
  }catch(e){ /* name/email are nice-to-have only */ }
}

/* ---------- Drive + Sheets API ---------- */
async function googleApi(url, options, retry){
  const res = await fetch(url, {
    ...(options || {}),
    headers: {
      Authorization: 'Bearer ' + googleToken,
      'Content-Type': 'application/json',
      ...((options && options.headers) || {})
    }
  });
  if(res.status === 401 && !retry && googleConfigured()){
    await requestGoogleToken('');        // silent refresh, then retry once
    return googleApi(url, options, true);
  }
  if(!res.ok){
    let detail = '';
    try{ detail = (await res.json()).error.message || ''; }catch(e){}
    throw new Error('Google API ' + res.status + (detail ? ': ' + detail : ''));
  }
  return res.status === 204 ? {} : res.json();
}
async function connectGoogleDatabase(){
  // Reuse the remembered Sheet for this same Google account.
  try{
    const saved = JSON.parse(localStorage.getItem(LS_GOOGLE_SHEET) || 'null');
    if(saved && saved.id && googleUser && saved.email === googleUser.email){
      googleSheetId = saved.id;
      googleSheetUrl = 'https://docs.google.com/spreadsheets/d/' + saved.id;
      await ensureGoogleSheets();
      return;
    }
  }catch(e){}
  // Find an existing database this app created/opened (drive.file scope).
  const q = encodeURIComponent(
    "name = '" + GOOGLE_DB_NAME + "' and " +
    "mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false");
  const found = await googleApi(
    'https://www.googleapis.com/drive/v3/files?q=' + q +
    '&spaces=drive&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc');
  if(found.files && found.files.length){
    googleSheetId = found.files[0].id;
  } else {
    const created = await googleApi('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: GOOGLE_DB_NAME },
        sheets: Object.keys(GOOGLE_SHEETS).map(title=>({ properties: { title } }))
      })
    });
    googleSheetId = created.spreadsheetId;
  }
  googleSheetUrl = 'https://docs.google.com/spreadsheets/d/' + googleSheetId;
  try{
    localStorage.setItem(LS_GOOGLE_SHEET, JSON.stringify({
      id: googleSheetId, email: googleUser ? googleUser.email : ''
    }));
  }catch(e){}
  await ensureGoogleSheets();
}
async function ensureGoogleSheets(){
  const meta = await googleApi(
    'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId +
    '?fields=sheets.properties.title');
  const existing = new Set((meta.sheets || []).map(s=>s.properties.title));
  const missing = Object.keys(GOOGLE_SHEETS).filter(t=>!existing.has(t));
  if(missing.length){
    await googleApi(
      'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId + ':batchUpdate', {
        method: 'POST',
        body: JSON.stringify({
          requests: missing.map(title=>({ addSheet: { properties: { title } } }))
        })
      });
  }
  // Header row on any sheet that is still empty.
  for(const [title, headers] of Object.entries(GOOGLE_SHEETS)){
    const data = await googleApi(
      'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId +
      '/values/' + encodeURIComponent(title + '!A1:Z1'));
    if(!data.values || !data.values.length){
      await writeGoogleRange(title + '!A1', [headers]);
    }
  }
}
async function readGoogleRange(range){
  const data = await googleApi(
    'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId +
    '/values/' + encodeURIComponent(range));
  return data.values || [];
}
async function writeGoogleRange(range, values){
  return googleApi(
    'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId +
    '/values/' + encodeURIComponent(range) + '?valueInputOption=RAW', {
      method: 'PUT',
      body: JSON.stringify({ range, majorDimension: 'ROWS', values })
    });
}
async function clearGoogleRange(range){
  return googleApi(
    'https://sheets.googleapis.com/v4/spreadsheets/' + googleSheetId +
    '/values/' + encodeURIComponent(range) + ':clear', {
      method: 'POST', body: JSON.stringify({})
    });
}
function parseJsonColumn(rows, colIndex){
  return rows.slice(1).map(r=>{
    try{ return JSON.parse(r[colIndex] || ''); }catch(e){ return null; }
  }).filter(Boolean);
}

/* ---------- Pull / push (same merge rule as Apps Script sync) ---------- */
async function pullGoogleSync(manual){
  if(!googleSignedIn()) return;
  if(!googleSheetId) await connectGoogleDatabase();
  setGoogleStatus('syncing');
  try{
    const [tradeRows, noteRows, settingRows, accountRows] = await Promise.all([
      readGoogleRange('Trades!A:Z'),
      readGoogleRange('DailyNotes!A:F'),
      readGoogleRange('Settings!A:B'),
      readGoogleRange('Accounts!A:A')
    ]);
    const dailyNotes = {};
    parseJsonColumn(noteRows, 5).forEach(n=>{ if(n.date) dailyNotes[n.date] = n; });
    let remoteSettings = {}, deleted = [];
    settingRows.slice(1).forEach(row=>{
      try{
        if(row[0] === 'settings' && row[1]) remoteSettings = JSON.parse(row[1]);
        if(row[0] === 'deleted' && row[1]) deleted = JSON.parse(row[1]);
      }catch(e){}
    });
    mergeRemote({
      ok: true,
      spreadsheetName: GOOGLE_DB_NAME,
      spreadsheetUrl: googleSheetUrl,
      trades: parseJsonColumn(tradeRows, GOOGLE_TRADE_COLUMNS.length - 1),
      dailyNotes,
      settings: remoteSettings,
      accounts: accountRows.slice(1).map(r=>r[0]).filter(Boolean),
      deleted
    });
    setGoogleStatus('saved');
    calCursor = initialCalendarMonth();
    renderAll();
    if(manual) toast('Pulled latest data from your Google Sheet.');
  }catch(err){
    setGoogleStatus(navigator.onLine ? 'error' : 'offline', String(err.message || err));
    if(manual) toast('Pull failed: ' + (err.message || err));
    throw err;
  }
}
function googleTradeRow(t){
  return GOOGLE_TRADE_COLUMNS.map(col=>{
    if(col === 'json') return JSON.stringify(t);
    if(col === 'mistakes' || col === 'tags') return (t[col] || []).join(', ');
    const v = t[col];
    return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
  });
}
async function pushGoogleSync(manual){
  if(!googleSignedIn()) return;
  if(googleSyncBusy){ googleSyncDirty = true; return; }
  googleSyncBusy = true;
  setGoogleStatus('syncing');
  try{
    if(!googleSheetId) await connectGoogleDatabase();
    const payload = syncPayload();
    const noteRows = Object.entries(payload.dailyNotes || {}).map(([date, n])=>{
      const rec = { date, plan: n.plan || '', review: n.review || '',
                    mood: n.mood || '', updatedAt: n.updatedAt || '' };
      return [date, rec.plan, rec.review, rec.mood, rec.updatedAt, JSON.stringify(rec)];
    });
    const writes = [
      ['Trades', GOOGLE_TRADE_COLUMNS, payload.trades.map(googleTradeRow)],
      ['DailyNotes', GOOGLE_SHEETS.DailyNotes, noteRows],
      ['Settings', GOOGLE_SHEETS.Settings, [
        ['settings', JSON.stringify(payload.settings || {})],
        ['deleted', JSON.stringify(payload.deleted || [])]
      ]],
      ['Accounts', GOOGLE_SHEETS.Accounts,
        (payload.accounts || []).map(name=>[name])]
    ];
    for(const [title, headers, rows] of writes){
      await clearGoogleRange(title + '!A:Z');
      await writeGoogleRange(title + '!A1', [headers, ...rows]);
    }
    settings.sync = { ...syncConfig(), lastSynced: new Date().toISOString(),
                      sheetName: GOOGLE_DB_NAME, sheetUrl: googleSheetUrl };
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    setGoogleStatus('saved');
    if(manual) toast('Synced with your Google Sheet.');
  }catch(err){
    setGoogleStatus(navigator.onLine ? 'error' : 'offline', String(err.message || err));
    if(manual) toast('Sync failed: ' + (err.message || err) + ' — your local journal is safe.');
  } finally {
    googleSyncBusy = false;
    if(googleSyncDirty){ googleSyncDirty = false; scheduleGoogleSync(); }
  }
}
/* Called from scheduleSync() in js/sync.js when signed in —
   debounced auto-sync on add / edit / delete / import. */
function scheduleGoogleSync(){
  if(typeof applyingRemote !== 'undefined' && applyingRemote) return;
  setGoogleStatus('syncing');
  clearTimeout(googleSyncTimer);
  googleSyncTimer = setTimeout(()=>pushGoogleSync(false), 1200);
}

/* ---------- Restore session + wire buttons ---------- */
document.addEventListener('DOMContentLoaded', ()=>{
  document.querySelectorAll('[data-google-signin]').forEach(btn=>
    btn.addEventListener('click', googleSignIn));
  document.querySelectorAll('[data-google-signout]').forEach(btn=>
    btn.addEventListener('click', googleSignOut));
  const syncBtn = $('googleSyncNowBtn');
  if(syncBtn) syncBtn.addEventListener('click', async ()=>{
    if(!googleSignedIn()){ googleSignIn(); return; }
    try{ await pullGoogleSync(false); await pushGoogleSync(true); }catch(e){}
  });
  // Restore a still-valid token from this tab session.
  try{
    const saved = JSON.parse(sessionStorage.getItem(SS_GOOGLE_TOKEN) || 'null');
    if(saved && saved.token && Date.now() < saved.expiry){
      googleToken = saved.token;
      googleTokenExpiry = saved.expiry;
      googleUser = saved.user || null;
      setGoogleStatus('signedin');
      connectGoogleDatabase()
        .then(()=>pullGoogleSync(false))
        .then(()=>pushGoogleSync(false))
        .catch(err=>setGoogleStatus('error', String(err.message || err)));
      return;
    }
  }catch(e){}
  updateGoogleUI();
});
window.addEventListener('online', ()=>{ if(googleSignedIn()) pushGoogleSync(false); });
