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
    off:'○ Local only', connected:'● Sheets connected', syncing:'◌ Syncing…',
    saved:'✓ Saved to Sheets', offline:'⚠ Sync offline', error:'⚠ Sync error'
  };
  if(pill){
    pill.textContent = labels[state] || state;
    pill.style.color = state==='saved'||state==='connected' ? 'var(--emerald-light)'
      : state==='error'||state==='offline' ? 'var(--amber)' : 'var(--muted)';
  }
  const detail = $('syncStatusText');
  if(detail){
    const last = syncConfig().lastSynced;
    detail.textContent = (labels[state] || state) +
      (last ? ` · last synced ${new Date(last).toLocaleString()}` : '') +
      (extra ? ` · ${extra}` : '');
  }
}

/* Called from saveTrades()/saveSettings() — debounced auto-sync. */
function scheduleSync(){
  if(applyingRemote) return;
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

async function connectSync(){
  const url = $('sync-url').value.trim();
  const token = $('sync-token').value.trim();
  if(!url){ toast('Paste your Apps Script Web App URL first (guide below).'); return; }
  settings.sync = { url, token, lastSynced: syncConfig().lastSynced || '' };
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
  }catch(err){
    setSyncStatus('error', String(err.message||err));
    toast('Could not connect: ' + (err.message||err) +
      ' — check the URL, token, and that the web app access is “Anyone with the link”.');
  }
}

function fillSyncForm(){
  const cfg = syncConfig();
  if($('sync-url')) $('sync-url').value = cfg.url || '';
  if($('sync-token')) $('sync-token').value = cfg.token || '';
  setSyncStatus(cfg.url ? 'connected' : 'off');
}
document.addEventListener('DOMContentLoaded', ()=>{
  const connectBtn = $('syncConnectBtn');
  if(!connectBtn) return;
  connectBtn.addEventListener('click', connectSync);
  $('syncNowBtn').addEventListener('click', ()=>pushSync(true));
  $('syncPullBtn').addEventListener('click', ()=>pullSync(true));
  $('syncDisconnectBtn').addEventListener('click', ()=>{
    settings.sync = { url:'', token:'', lastSynced:'' };
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    fillSyncForm(); toast('Disconnected. Your journal stays in this browser.');
  });
  fillSyncForm();
  if(syncConfig().url) pullSync(false); // fresh data on open, then auto-sync keeps it current
});
window.addEventListener('online', ()=>{ if(syncConfig().url) pushSync(false); });
