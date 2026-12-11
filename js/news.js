/* ================================================================
   EdgeJournal — live forex news ticker + economic calendar
   Dashboard-only slim ticker (right-to-left marquee). Free,
   no-key sources with fallbacks, because the primary calendar
   feed sends NO CORS header (browsers block reading it directly
   from another origin — that is why the ticker used to be empty):
     calendar: ForexFactory JSON direct -> CORS proxies (raced)
     prices:   Binance data-api (CORS *) -> Binance api -> CoinGecko
   Cached in localStorage; the bar ALWAYS renders — live prices,
   upcoming events, and built-in session/market status — so it is
   never blank or hidden. Nothing here fakes events or prices:
   session items are computed from the clock, labelled as such.
   ================================================================ */
'use strict';

const NEWS_FEED_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
/* Tested 2026-12-11 from a browser origin: corsproxy.link returns the
   feed with Access-Control-Allow-Origin:* (but rate-limits repeats,
   hence the 6h cache below); allorigins/codetabs were 500/520/521,
   corsproxy.io/cors.lol/corsfix need API keys/registration. Sources
   are tried SEQUENTIALLY (not raced) so we never burn rate limits. */
const NEWS_SOURCES = [
  'https://corsproxy.link/?' + encodeURIComponent(NEWS_FEED_URL),
  'https://api.allorigins.win/raw?url=' + encodeURIComponent(NEWS_FEED_URL),
  'https://api.codetabs.com/v1/proxy?quest=' + NEWS_FEED_URL,
  'https://api.allorigins.win/get?url=' + encodeURIComponent(NEWS_FEED_URL),
  NEWS_FEED_URL
];
const NEWS_CACHE_TTL = 6*3600000; // calendar cache good for 6 hours
const PRICE_SYMBOLS = [['BTCUSDT','BTC'], ['PAXGUSDT','Gold (PAXG)'], ['ETHUSDT','ETH']];
const LS_NEWS_CACHE = 'edgejournal_news_cache_v2';
let newsEvents = [];
let newsPrices = [];
let newsDismissedAlert = '';
let newsLoading = false;
let newsCacheAt = 0;      // when the shown calendar was fetched
let newsFromCache = false;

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

/* Short event name written directly: CPI, PMI, FOMC, NFP… */
function shortEventName(ev){
  const t = String(ev.title || '');
  const rules = [
    [/core cpi/i,'Core CPI'], [/\bcpi\b/i,'CPI'],
    [/core ppi/i,'Core PPI'], [/\bppi\b/i,'PPI'],
    [/non[- ]?farm|\bnfp\b/i,'NFP'],
    [/fomc (statement|minutes|press conference|economic projections)|federal funds rate/i,'FOMC'],
    [/fomc member|\bfed\b.*(speak|speech|chair)/i,'Fed Speech'],
    [/manufacturing pmi/i,'Manufacturing PMI'],
    [/services pmi/i,'Services PMI'],
    [/composite pmi/i,'Composite PMI'], [/\bpmi\b/i,'PMI'],
    [/unemployment claims/i,'Jobless Claims'],
    [/unemployment rate/i,'Unemployment Rate'],
    [/\bgdp\b/i,'GDP'], [/retail sales/i,'Retail Sales'],
    [/interest rate decision|bank rate|official bank rate|cash rate|policy rate/i,'Rate Decision'],
    [/powell/i,'Powell Speech'],
    [/\becb\b/i,'ECB'], [/\bboe\b/i,'BoE'], [/\bboj\b/i,'BoJ'],
    [/adp/i,'ADP Jobs'], [/jolts/i,'JOLTS'], [/ism/i,'ISM'],
    [/consumer confidence/i,'Consumer Confidence'],
    [/durable goods/i,'Durable Goods'], [/trade balance/i,'Trade Balance'],
    [/building permits/i,'Building Permits'], [/housing starts/i,'Housing Starts'],
    [/crude oil inventories/i,'Oil Inventories'], [/\bpce\b/i,'PCE']
  ];
  for(const [re,name] of rules) if(re.test(t)) return name;
  return t;
}

function upcomingEvents(){
  const now = Date.now();
  return newsEvents
    .filter(ev => { const t = eventTime(ev).getTime(); return Number.isFinite(t) && t > now - 2*3600000; })
    .sort((a,b)=>eventTime(a)-eventTime(b));
}

/* Built-in session / market status — always available, no network.
   Session hours in UTC (approximate; DST shifts them). */
function sessionTickerItems(){
  const now = new Date();
  const h = now.getUTCHours() + now.getUTCMinutes()/60;
  const day = now.getUTCDay();
  const sessions = [
    { name:'Asia (Tokyo)', open:0, close:9 },
    { name:'London', open:8, close:17 },
    { name:'New York', open:13, close:22 }
  ];
  const items = [];
  if(day === 0 || day === 6){
    items.push('<span class="ticker-item">🌍 <b>Forex market closed</b> <span class="ticker-time">weekend — reopens Sunday evening (your time)</span></span>');
  }
  for(const s of sessions){
    const open = h >= s.open && h < s.close;
    const mins = Math.round((open ? s.close - h : (s.open - h + 24) % 24) * 60);
    const when = mins >= 60 ? `${Math.floor(mins/60)}h${mins%60 ? ' '+(mins%60)+'m' : ''}` : `${mins}m`;
    items.push(`<span class="ticker-item">${open ? '🟢' : '⚪'} <b>${s.name}</b> ${open ? 'OPEN' : 'closed'}
      <span class="ticker-time">${open ? 'closes' : 'opens'} in ${when}</span></span>`);
  }
  if(h >= 13 && h < 17)
    items.push('<span class="ticker-item">🔥 <b>London + New York overlap live</b> <span class="ticker-time">highest volume window</span></span>');
  items.push(`<span class="ticker-item">🕐 <b>${now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</b>
    <span class="ticker-time">your local time · tap ticker for economic calendar</span></span>`);
  return items;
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
    const short = shortEventName(ev);
    items.push(`<span class="ticker-item">${impactDot(ev.impact)}<span class="ticker-event-name">${esc(short)}</span>
      <b>${esc(ev.country||'')}</b> <span class="impact-tag ${impactClass(ev.impact)}">${esc(ev.impact||'Low')}</span>
      <span class="ticker-time">${t.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}${cd?' · '+cd:''}</span>
      ${short!==ev.title?`<span class="ticker-event-full">${esc(ev.title||'')}</span>`:''}
      ${ev.forecast?`<span class="ticker-time">F ${esc(ev.forecast)}${ev.previous?' · P '+esc(ev.previous):''}</span>`:''}
    </span>`);
  }
  if(!events.length){
    items.push(`<span class="ticker-item">📰 ${newsLoading ? 'Loading economic calendar…' :
      'Calendar feed unreachable — live TradingView calendar in News section · tap ↻ to retry'}</span>`);
  } else if(newsFromCache && newsCacheAt){
    items.push(`<span class="ticker-item">🗂️ <b>Calendar cached</b>
      <span class="ticker-time">saved ${new Date(newsCacheAt).toLocaleString([], {day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</span></span>`);
  }
  items.push(...sessionTickerItems());
  const html = items.join('<span class="ticker-sep">◆</span>');
  const track = $('newsTickerTrack');
  if(track){
    track.innerHTML = `<span class="ticker-half">${html}</span><span class="ticker-half">${html}</span>`;
    const speeds = { slow:95, normal:62, fast:36 };
    track.style.animationDuration = (speeds[cfg.speed] || 62) + 's';
  }
  const retry = $('newsRetryBtn');
  if(retry) retry.classList.toggle('spinning', newsLoading);
  const pill = $('topSessionPill');
  if(pill){
    const h = new Date().getUTCHours() + new Date().getUTCMinutes()/60;
    const open = [['Asia',0,9],['London',8,17],['New York',13,22]]
      .filter(([,o,c])=>h>=o && h<c).map(([n])=>n);
    pill.textContent = open.length ? '● ' + open.join(' + ') + ' open' : '○ Sessions closed';
  }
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
    ${esc(soon.country)} ${esc(shortEventName(soon))} (${esc(soon.title)}) — spreads can widen. Consider reducing risk or waiting.
    <button class="btn btn-sm" id="newsAlertDismiss" style="float:right">Dismiss</button>`;
  banner.classList.add('show');
  $('newsAlertDismiss').addEventListener('click', ()=>{
    newsDismissedAlert = soon.title + soon.date;
    banner.classList.remove('show');
  });
}

/* ---------- Fetch helpers: timeout + first-success race ---------- */
function fetchJson(url, timeoutMs, signal){
  const ctrl = new AbortController();
  const timer = setTimeout(()=>ctrl.abort(), timeoutMs || 8000);
  if(signal) signal.addEventListener('abort', ()=>ctrl.abort(), { once:true });
  return fetch(url, { signal:ctrl.signal })
    .then(res=>{ if(!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .finally(()=>clearTimeout(timer));
}
async function fetchFirstOk(urls, timeoutMs, parse){
  const ctrl = new AbortController();
  try{
    return await Promise.any(urls.map(async url=>{
      const data = await fetchJson(url, timeoutMs, ctrl.signal);
      const parsed = parse ? parse(data) : data;
      if(parsed == null) throw new Error('unexpected shape');
      return parsed;
    }));
  } finally { ctrl.abort(); }
}
function parseCalendar(data){
  if(Array.isArray(data) && data.length && data[0].title) return data;
  if(data && typeof data.contents === 'string'){ // allorigins /get wrapper
    const inner = JSON.parse(data.contents);
    if(Array.isArray(inner) && inner.length) return inner;
  }
  return null;
}
async function fetchCalendarEvents(){
  // Sequential with per-source timeout: first good source wins,
  // no parallel hammering (proxies rate-limit).
  let lastErr;
  for(const url of NEWS_SOURCES){
    try{
      const data = await fetchJson(url, 9000);
      const parsed = parseCalendar(data);
      if(parsed) return parsed;
      lastErr = new Error('unexpected shape from ' + url);
    }catch(e){ lastErr = e; }
  }
  throw lastErr || new Error('calendar unreachable');
}
async function fetchPrices(){
  const symbols = encodeURIComponent(JSON.stringify(PRICE_SYMBOLS.map(s=>s[0])));
  const fromBinance = data=>{
    if(!Array.isArray(data)) return null;
    const bySym = Object.fromEntries(data.map(d=>[d.symbol, d]));
    const out = PRICE_SYMBOLS
      .map(([sym,label])=> bySym[sym] ? { label,
        price:parseFloat(bySym[sym].lastPrice),
        change:parseFloat(bySym[sym].priceChangePercent) } : null)
      .filter(p=>p && Number.isFinite(p.price));
    return out.length ? out : null;
  };
  try{
    return await fetchFirstOk([
      `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbols}`,
      `https://api.binance.com/api/v3/ticker/24hr?symbols=${symbols}`
    ], 8000, fromBinance);
  }catch(e){
    const data = await fetchJson(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,pax-gold&vs_currencies=usd&include_24hr_change=true', 8000);
    const map = [['bitcoin','BTC'], ['pax-gold','Gold (PAXG)'], ['ethereum','ETH']];
    const out = map.map(([id,label])=> data && data[id]
      ? { label, price:data[id].usd, change:data[id].usd_24h_change } : null)
      .filter(p=>p && Number.isFinite(p.price));
    if(!out.length) throw new Error('no prices');
    return out;
  }
}

async function fetchNews(force){
  if(newsLoading) return;
  // Cache first (instant ticker), then refresh in background.
  let cacheFresh = false;
  try{
    const cached = JSON.parse(localStorage.getItem(LS_NEWS_CACHE) || 'null');
    if(cached && Array.isArray(cached.events)){
      if(!newsEvents.length) newsEvents = cached.events;
      if(!newsPrices.length) newsPrices = cached.prices || [];
      newsCacheAt = cached.at || 0;
      newsFromCache = !!cached.events.length;
      cacheFresh = Date.now() - cached.at < NEWS_CACHE_TTL;
    }
  }catch(e){}
  renderTicker();
  if(!force && cacheFresh && upcomingEvents().length) return;
  newsLoading = true; renderTicker();
  const jobs = [
    (cacheFresh && !force && upcomingEvents().length)
      ? Promise.resolve() // 6h cache still good — don't burn proxy rate limits
      : fetchCalendarEvents().then(events=>{
          newsEvents = events; newsCacheAt = Date.now(); newsFromCache = false;
          renderTicker(); if(typeof renderNewsBoard==='function') renderNewsBoard();
        }).catch(()=>{}),
    fetchPrices().then(prices=>{ newsPrices = prices; renderTicker(); }).catch(()=>{})
  ];
  await Promise.allSettled(jobs);
  newsLoading = false;
  // Only cache real data — never overwrite a good cache with emptiness.
  if(newsEvents.length || newsPrices.length){
    try{
      localStorage.setItem(LS_NEWS_CACHE, JSON.stringify(
        { at:newsCacheAt || Date.now(), events:newsEvents, prices:newsPrices }));
    }catch(e){}
  }
  renderTicker();
  if(typeof renderNewsBoard==='function') renderNewsBoard();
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
    : '<p style="color:var(--muted)">Calendar feed unreachable right now (the source blocks direct browser reads, and its proxies timed out). Prices and session status still show in the ticker — tap Refresh to try again.</p>';
}
document.addEventListener('DOMContentLoaded', ()=>{
  if(!$('newsTickerWrap')) return;
  renderTicker(); // never blank, even before any fetch returns
  $('newsTickerWrap').addEventListener('click', ()=>{
    $('newsOverlay').classList.add('open'); renderNewsPanel();
  });
  const retry = $('newsRetryBtn');
  if(retry) retry.addEventListener('click', e=>{
    e.stopPropagation(); fetchNews(true);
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

/* ---------- News board: session clock + economic calendar table ---------- */
function newsTableRows(events){
  const now = Date.now();
  if(!events.length)
    return '<tr><td colspan="7">Calendar feed unreachable right now — the live TradingView economic calendar below still shows CPI / PMI / NFP events. Tap ↻ Refresh to retry the table.</td></tr>';
  return events.map(ev=>{
    const t = eventTime(ev);
    const cls = t.getTime() < now ? 'past'
      : (impactClass(ev.impact)==='high' && t.getTime()-now <= 60*60000 ? 'soon' : '');
    const cd = countdownText(t);
    return `<tr class="${cls}">
      <td style="white-space:nowrap"><b>${t.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</b><br>
        ${t.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}${cd?`<br><span style="color:var(--faint);font-size:12px">${cd}</span>`:''}</td>
      <td><b>${esc(ev.country||'')}</b></td>
      <td><span class="impact-tag ${impactClass(ev.impact)}">${esc(ev.impact||'Low')}</span></td>
      <td><b>${esc(shortEventName(ev))}</b>${shortEventName(ev)!==ev.title?`<br><span style="color:var(--muted);font-size:12.5px">${esc(ev.title||'')}</span>`:''}</td>
      <td>${ev.actual?`<b>${esc(ev.actual)}</b>`:'—'}</td>
      <td>${esc(ev.forecast||'—')}</td>
      <td>${esc(ev.previous||'—')}</td></tr>`;
  }).join('');
}
function sessionChipsHtml(){
  const now = new Date();
  const h = now.getUTCHours() + now.getUTCMinutes()/60;
  return [['Asia · Tokyo',0,9],['London',8,17],['New York',13,22]].map(([name,o,c])=>{
    const open = h>=o && h<c;
    const mins = Math.round((open ? c-h : (o-h+24)%24)*60);
    const when = mins>=60 ? Math.floor(mins/60)+'h'+(mins%60?' '+(mins%60)+'m':'') : mins+'m';
    return `<span class="news-session-chip${open?' open':''}">${open?'🟢':'⚪'} ${name} ${open?'OPEN':'closed'} · ${open?'closes':'opens'} in ${when}</span>`;
  }).join('');
}
function renderNewsBoard(){
  // Session clock cards (News view)
  const clock = $('newsSessionClock');
  if(clock && typeof SESSIONS !== 'undefined' && typeof sessionState === 'function'){
    const now = new Date();
    clock.innerHTML = SESSIONS.map(sess=>{
      const st = sessionState(sess, now);
      return `<div class="glass clock-card">
        <div class="city">${sess.name} · ${sess.city}</div>
        <div class="time">${now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</div>
        <div class="state ${st.open?'pos':'neg'}">${st.open?'● OPEN':'○ CLOSED'}</div>
        <div style="color:var(--muted);font-size:13px;margin-top:6px">
          ${st.openLocal} – ${st.closeLocal} your time<br>
          ${st.open?'Closes':'Opens'} in ${Math.floor(st.mins/60)}h ${st.mins%60}m</div></div>`;
    }).join('');
  }
  const row = $('boardSessionRow');
  if(row) row.innerHTML = sessionChipsHtml();
  // Full table (News view) with its filters
  const highOnly = $('newsBoardHighOnly')?.checked;
  const currency = $('newsBoardCurrency')?.value || '';
  let events = [...newsEvents].sort((a,b)=>eventTime(a)-eventTime(b));
  if(highOnly) events = events.filter(ev=>impactClass(ev.impact)==='high');
  if(currency) events = events.filter(ev=>String(ev.country||'').toUpperCase()===currency);
  const body = $('newsTableBody');
  if(body) body.innerHTML = newsTableRows(events);
  const sub = $('newsBoardSub');
  if(sub) sub.textContent = events.length
    ? `${events.length} events this week · times in your local timezone · red = high impact (CPI, PMI, NFP, rates)` +
      (newsFromCache && newsCacheAt
        ? ` · cached ${new Date(newsCacheAt).toLocaleString([], {day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} (feed refreshes every 6h)`
        : '')
    : 'This week · times in your local timezone · live TradingView calendar below always works';
  // Mini table (Dashboard News board): next 8 upcoming
  const mini = $('boardNewsBody');
  if(mini) mini.innerHTML = newsTableRows(upcomingEvents().slice(0,8));
}
document.addEventListener('DOMContentLoaded', ()=>{
  const cur = $('newsBoardCurrency');
  if(cur){
    cur.innerHTML = '<option value="">All currencies</option>' +
      ['USD','EUR','GBP','JPY','AUD','CAD','CHF','NZD','CNY'].map(c=>`<option>${c}</option>`).join('');
    cur.addEventListener('change', renderNewsBoard);
  }
  const high = $('newsBoardHighOnly');
  if(high) high.addEventListener('change', renderNewsBoard);
  const refresh = $('newsBoardRefreshBtn');
  if(refresh) refresh.addEventListener('click', ()=>fetchNews(true));
  renderNewsBoard();
  setInterval(renderNewsBoard, 60000);
});
