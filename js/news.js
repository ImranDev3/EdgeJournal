/* ================================================================
   EdgeJournal — live forex news ticker + economic calendar
   Dashboard-only slim ticker (right-to-left marquee). Free,
   no-key sources: ForexFactory weekly calendar JSON feed and
   Binance public price API. Cached in localStorage; graceful
   offline behaviour; never fakes events or prices.
   These fetches (plus the user's own sync endpoint) are the
   only external calls in the app.
   ================================================================ */
'use strict';

const NEWS_FEED_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const PRICE_API = 'https://api.binance.com/api/v3/ticker/24hr';
const LS_NEWS_CACHE = 'edgejournal_news_cache_v1';
let newsEvents = [];
let newsPrices = [];
let newsDismissedAlert = '';

function newsSettings(){
  return { show:true, highOnly:false, speed:'normal', ...(settings.news || {}) };
}
function impactClass(impact){
  const i = String(impact || '').toLowerCase();
  return i.includes('high') ? 'high' : i.includes('medium') ? 'medium' : 'low';
}
function impactDot(impact){
  const colors = { high:'#e11d48', medium:'#f59e0b', low:'#3b82f6' };
  return `<span class="impact-dot" style="background:${colors[impactClass(impact)]}"></span>`;
}
function eventTime(ev){ return new Date(ev.date); }
function countdownText(date){
  const mins = Math.round((date - Date.now())/60000);
  if(mins < 0) return Math.abs(mins) < 60 ? `${Math.abs(mins)}m ago` : '';
  if(mins < 60) return `in ${mins}m`;
  const h = Math.floor(mins/60), m = mins%60;
  return `in ${h}h${m ? ' '+m+'m' : ''}`;
}
function upcomingEvents(){
  const now = Date.now();
  return newsEvents
    .filter(ev => eventTime(ev).getTime() > now - 2*3600000)
    .sort((a,b)=>eventTime(a)-eventTime(b));
}

function renderTicker(){
  const wrap = $('newsTickerWrap');
  if(!wrap) return;
  const cfg = newsSettings();
  wrap.style.display = cfg.show ? '' : 'none';
  if(!cfg.show) return;
  let events = upcomingEvents().slice(0, 18);
  if(cfg.highOnly) events = events.filter(ev=>impactClass(ev.impact)==='high');
  const items = [];
  for(const p of newsPrices){
    const up = num(p.change) >= 0;
    items.push(`<span class="ticker-item"><b>${esc(p.label)}</b> $${Number(p.price).toLocaleString(undefined,{maximumFractionDigits:2})}
      <b class="${up?'pos':'neg'}">${up?'▲':'▼'} ${Math.abs(num(p.change)).toFixed(2)}%</b></span>`);
  }
  for(const ev of events){
    const t = eventTime(ev);
    const cd = countdownText(t);
    items.push(`<span class="ticker-item">${impactDot(ev.impact)}<b>${esc(ev.country||'')}</b> ${esc(ev.title||'')}
      <span class="ticker-time">${t.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}${cd?' · '+cd:''}</span>
      ${ev.forecast?`<span class="ticker-time">F ${esc(ev.forecast)}${ev.previous?' · P '+esc(ev.previous):''}</span>`:''}
    </span>`);
  }
  if(!items.length){
    items.push('<span class="ticker-item">📰 News feed unavailable offline — check connection. Session clock is in Tools.</span>');
  }
  const html = items.join('<span class="ticker-sep">◆</span>');
  const track = $('newsTickerTrack');
  track.innerHTML = `<span class="ticker-half">${html}</span><span class="ticker-half">${html}</span>`;
  const speeds = { slow:95, normal:62, fast:36 };
  track.style.animationDuration = (speeds[cfg.speed] || 62) + 's';
  renderNewsAlert();
}

function renderNewsAlert(){
  const banner = $('newsAlertBanner');
  if(!banner) return;
  const soon = upcomingEvents().find(ev =>
    impactClass(ev.impact)==='high' &&
    ['USD','EUR','GBP','JPY'].includes(String(ev.country||'').toUpperCase()) &&
    eventTime(ev).getTime() - Date.now() > 0 &&
    eventTime(ev).getTime() - Date.now() <= 60*60000);
  if(!soon || newsDismissedAlert === soon.title + soon.date){
    banner.classList.remove('show'); return;
  }
  banner.innerHTML = `⚠️ <b>High-impact news ${countdownText(eventTime(soon))}:</b>
    ${esc(soon.country)} ${esc(soon.title)} — spreads can widen. Consider reducing risk or waiting.
    <button class="btn btn-sm" id="newsAlertDismiss" style="float:right">Dismiss</button>`;
  banner.classList.add('show');
  $('newsAlertDismiss').addEventListener('click', ()=>{
    newsDismissedAlert = soon.title + soon.date;
    banner.classList.remove('show');
  });
}

async function fetchNews(force){
  // cache first (instant ticker), then refresh in background
  try{
    const cached = JSON.parse(localStorage.getItem(LS_NEWS_CACHE) || 'null');
    if(cached && Array.isArray(cached.events)){
      newsEvents = cached.events; newsPrices = cached.prices || [];
      renderTicker();
      if(!force && Date.now() - cached.at < 30*60000) return;
    }
  }catch(e){}
  try{
    const res = await fetch(NEWS_FEED_URL);
    if(!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if(Array.isArray(data)) newsEvents = data;
  }catch(e){ /* keep cache; ticker shows offline message if empty */ }
  try{
    const symbols = [['BTCUSDT','BTC'], ['PAXGUSDT','Gold (PAXG)'], ['ETHUSDT','ETH']];
    const results = await Promise.all(symbols.map(async ([sym,label])=>{
      const res = await fetch(`${PRICE_API}?symbol=${sym}`);
      if(!res.ok) throw new Error('price HTTP ' + res.status);
      const d = await res.json();
      return { label, price:parseFloat(d.lastPrice), change:parseFloat(d.priceChangePercent) };
    }));
    newsPrices = results.filter(p=>Number.isFinite(p.price));
  }catch(e){ /* prices are optional — skip silently */ }
  try{
    localStorage.setItem(LS_NEWS_CACHE, JSON.stringify(
      { at:Date.now(), events:newsEvents, prices:newsPrices }));
  }catch(e){}
  renderTicker();
  if($('newsOverlay')?.classList.contains('open')) renderNewsPanel();
}

/* ---------- Economic calendar panel ---------- */
function renderNewsPanel(){
  const highOnly = $('newsHighOnly').checked;
  const currency = $('newsCurrency').value;
  let events = [...newsEvents].sort((a,b)=>eventTime(a)-eventTime(b));
  if(highOnly) events = events.filter(ev=>impactClass(ev.impact)==='high');
  if(currency) events = events.filter(ev=>String(ev.country||'').toUpperCase()===currency);
  const byDay = {};
  for(const ev of events){
    const day = eventTime(ev).toLocaleDateString('en-GB',
      { weekday:'long', day:'numeric', month:'long' });
    (byDay[day] = byDay[day] || []).push(ev);
  }
  const now = Date.now();
  $('newsPanelBody').innerHTML = Object.keys(byDay).length
    ? Object.entries(byDay).map(([day,list])=>`
      <div class="section-title" style="font-size:16px;margin:18px 0 8px">${esc(day)}</div>
      ${list.map(ev=>{
        const t = eventTime(ev); const past = t.getTime() < now;
        return `<div class="bar-row" style="grid-template-columns:86px 1fr 150px;${past?'opacity:.5':''}">
          <div>${impactDot(ev.impact)}<b>${esc(ev.country||'')}</b><br>
            <span style="color:var(--faint);font-size:12px">${t.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</span></div>
          <div><b>${esc(ev.title||'')}</b>
            <span style="color:var(--faint);font-size:12px"> · ${esc(ev.impact||'')} impact${countdownText(t)?' · '+countdownText(t):''}</span></div>
          <div class="bar-val">${ev.forecast?`Forecast ${esc(ev.forecast)}<br>`:''}${ev.previous?`Previous ${esc(ev.previous)}`:''}</div>
        </div>`; }).join('')}`).join('')
    : '<p style="color:var(--muted)">No events match. The feed may be unavailable offline — try Refresh.</p>';
}
document.addEventListener('DOMContentLoaded', ()=>{
  if(!$('newsTickerWrap')) return;
  $('newsTickerWrap').addEventListener('click', ()=>{
    $('newsOverlay').classList.add('open'); renderNewsPanel();
  });
  $('newsRefreshBtn').addEventListener('click', ()=>fetchNews(true));
  $('newsHighOnly').addEventListener('change', renderNewsPanel);
  $('newsCurrency').addEventListener('change', renderNewsPanel);
  const currencies = ['USD','EUR','GBP','JPY','AUD','CAD','CHF','NZD','CNY'];
  $('newsCurrency').innerHTML = '<option value="">All currencies</option>' +
    currencies.map(c=>`<option>${c}</option>`).join('');
  // settings toggles
  const cfg = newsSettings();
  $('set-newsShow').checked = cfg.show;
  $('set-newsHigh').checked = cfg.highOnly;
  $('set-newsSpeed').value = cfg.speed;
  const saveNews = ()=>{
    settings.news = { show:$('set-newsShow').checked,
      highOnly:$('set-newsHigh').checked, speed:$('set-newsSpeed').value };
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    renderTicker();
  };
  ['set-newsShow','set-newsHigh','set-newsSpeed'].forEach(id=>
    $(id).addEventListener('change', saveNews));
  fetchNews(false);
  setInterval(()=>fetchNews(false), 30*60000);       // auto-refresh 30 min
  setInterval(renderTicker, 60000);                  // countdowns stay fresh
});
