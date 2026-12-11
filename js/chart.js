/* ================================================================
   EdgeJournal — Live Chart (free TradingView widget embed)
   TradingView-style picker: search box + category tabs
   (Forex / Crypto / Indices / Commodities / Stocks).
   Only the active category (or search matches) is listed —
   never all pairs at once. Iframe lazy-loads when the section
   opens, so the journal stays fast and works offline.
   ================================================================ */
'use strict';

const CHART_CATEGORIES = [
  { id:'forex', label:'Forex', symbols:[
    { label:'XAUUSD · Gold',   name:'Gold',        symbol:'OANDA:XAUUSD' },
    { label:'XAGUSD · Silver', name:'Silver',      symbol:'OANDA:XAGUSD' },
    { label:'EURUSD', name:'Euro / US Dollar',        symbol:'OANDA:EURUSD' },
    { label:'GBPUSD', name:'Pound / US Dollar',       symbol:'OANDA:GBPUSD' },
    { label:'USDJPY', name:'US Dollar / Yen',         symbol:'OANDA:USDJPY' },
    { label:'AUDUSD', name:'Australian Dollar',       symbol:'OANDA:AUDUSD' },
    { label:'USDCAD', name:'US Dollar / Canadian',    symbol:'OANDA:USDCAD' },
    { label:'USDCHF', name:'US Dollar / Swiss Franc', symbol:'OANDA:USDCHF' },
    { label:'NZDUSD', name:'New Zealand Dollar',      symbol:'OANDA:NZDUSD' },
    { label:'EURGBP', name:'Euro / Pound',            symbol:'OANDA:EURGBP' },
    { label:'EURJPY', name:'Euro / Yen',              symbol:'OANDA:EURJPY' },
    { label:'GBPJPY', name:'Pound / Yen',             symbol:'OANDA:GBPJPY' }
  ]},
  { id:'crypto', label:'Crypto', symbols:[
    { label:'BTCUSD · Bitcoin',  name:'Bitcoin',  symbol:'BINANCE:BTCUSDT' },
    { label:'ETHUSD · Ethereum', name:'Ethereum', symbol:'BINANCE:ETHUSDT' },
    { label:'SOLUSD · Solana',   name:'Solana',   symbol:'BINANCE:SOLUSDT' },
    { label:'XRPUSD',  name:'XRP',      symbol:'BINANCE:XRPUSDT' },
    { label:'DOGEUSD', name:'Dogecoin', symbol:'BINANCE:DOGEUSDT' },
    { label:'ADAUSD',  name:'Cardano',  symbol:'BINANCE:ADAUSDT' },
    { label:'BNBUSD',  name:'BNB',      symbol:'BINANCE:BNBUSDT' }
  ]},
  { id:'indices', label:'Indices', symbols:[
    { label:'US30 · Dow Jones', name:'Dow Jones', symbol:'FOREXCOM:US30' },
    { label:'NAS100 · Nasdaq',  name:'Nasdaq 100', symbol:'FOREXCOM:NSXUSD' },
    { label:'SPX500 · S&P 500', name:'S&P 500',   symbol:'FOREXCOM:SPXUSD' },
    { label:'GER40 · DAX',      name:'DAX',       symbol:'FOREXCOM:GER40' },
    { label:'UK100 · FTSE',     name:'FTSE 100',  symbol:'FOREXCOM:UK100' },
    { label:'JP225 · Nikkei',   name:'Nikkei 225', symbol:'OANDA:JP225USD' }
  ]},
  { id:'commodities', label:'Commodities', symbols:[
    { label:'WTI · US Oil',    name:'Crude Oil WTI', symbol:'TVC:USOIL' },
    { label:'Brent Oil',       name:'Brent Crude',   symbol:'TVC:UKOIL' },
    { label:'Natural Gas',     name:'Natural Gas',   symbol:'OANDA:NATGASUSD' },
    { label:'Copper',          name:'Copper',        symbol:'OANDA:XCUUSD' },
    { label:'XAUUSD · Gold',   name:'Gold',          symbol:'OANDA:XAUUSD' },
    { label:'XAGUSD · Silver', name:'Silver',        symbol:'OANDA:XAGUSD' }
  ]},
  { id:'stocks', label:'Stocks', symbols:[
    { label:'AAPL · Apple',     name:'Apple',     symbol:'NASDAQ:AAPL' },
    { label:'TSLA · Tesla',     name:'Tesla',     symbol:'NASDAQ:TSLA' },
    { label:'NVDA · Nvidia',    name:'Nvidia',    symbol:'NASDAQ:NVDA' },
    { label:'MSFT · Microsoft', name:'Microsoft', symbol:'NASDAQ:MSFT' },
    { label:'AMZN · Amazon',    name:'Amazon',    symbol:'NASDAQ:AMZN' },
    { label:'META · Meta',      name:'Meta',      symbol:'NASDAQ:META' },
    { label:'GOOGL · Google',   name:'Alphabet',  symbol:'NASDAQ:GOOGL' }
  ]}
];
const CHART_ALL = CHART_CATEGORIES.flatMap(c =>
  c.symbols.map(s => ({ ...s, cat:c.id, catLabel:c.label })));
const CHART_TIMEFRAMES = [
  { label:'1m', interval:'1' }, { label:'5m', interval:'5' },
  { label:'15m', interval:'15' }, { label:'1H', interval:'60' },
  { label:'4H', interval:'240' }, { label:'1D', interval:'D' }
];
const LS_CHART = 'edgejournal_chart_v1';
let chartSymbol = 'OANDA:XAUUSD';
let chartInterval = '60';
let chartCategory = 'forex';
let chartQuery = '';
let chartLoadedKey = '';
try{
  const saved = JSON.parse(localStorage.getItem(LS_CHART) || 'null');
  if(saved && CHART_ALL.some(s=>s.symbol===saved.symbol)) chartSymbol = saved.symbol;
  if(saved && CHART_TIMEFRAMES.some(t=>t.interval===saved.interval)) chartInterval = saved.interval;
  const cur = CHART_ALL.find(s=>s.symbol===chartSymbol);
  if(cur) chartCategory = cur.cat;
}catch(e){}

function chartWidgetUrl(){
  const p = new URLSearchParams({
    symbol: chartSymbol, interval: chartInterval,
    theme:'light', style:'1', locale:'en',
    timezone:'Etc/UTC', hidesidetoolbar:'0', symboledit:'1',
    saveimage:'0', toolbarbg:'f1f3f6', withdateranges:'1',
    showpopupbutton:'1', studies:'[]'
  });
  return 'https://s.tradingview.com/widgetembed/?' + p.toString();
}
function chartVisibleSymbols(){
  const q = chartQuery.trim().toLowerCase().replace(/[\s/]/g,'');
  if(q){
    const seen = new Set();
    return CHART_ALL.filter(s=>{
      const hay = (s.label + s.name + s.symbol.split(':')[1] + s.catLabel).toLowerCase().replace(/[\s/·:]/g,'');
      if(!hay.includes(q) || seen.has(s.symbol)) return false;
      seen.add(s.symbol); return true;
    });
  }
  const cat = CHART_CATEGORIES.find(c=>c.id===chartCategory) || CHART_CATEGORIES[0];
  return cat.symbols.map(s=>({ ...s, cat:cat.id, catLabel:cat.label }));
}
function renderChartChips(){
  const symBox = $('chartSymbols'), tfBox = $('chartTimeframes'), tabBox = $('chartCatTabs');
  if(tabBox){
    tabBox.innerHTML = CHART_CATEGORIES.map(c=>
      `<button class="chart-cat-tab${!chartQuery && c.id===chartCategory?' active':''}" role="tab"
        aria-selected="${!chartQuery && c.id===chartCategory}" data-chart-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('');
  }
  if(symBox){
    const list = chartVisibleSymbols();
    symBox.innerHTML = list.length ? list.map(s=>
      `<button class="chart-chip${s.symbol===chartSymbol?' active':''}" data-chart-symbol="${esc(s.symbol)}"
        title="${esc(s.catLabel)} — ${esc(s.symbol)}">${esc(s.label)}${chartQuery?` <span class="chart-chip-cat">${esc(s.catLabel)}</span>`:''}</button>`).join('')
      : '<div class="chart-no-results">No symbol matches — try “gold”, “btc”, “eurusd”, “nasdaq”…</div>';
  }
  if(tfBox){
    tfBox.innerHTML = CHART_TIMEFRAMES.map(t=>
      `<button class="chart-chip chart-chip-sm${t.interval===chartInterval?' active':''}" data-chart-interval="${esc(t.interval)}">${esc(t.label)}</button>`).join('');
  }
  const cur = CHART_ALL.find(s=>s.symbol===chartSymbol);
  const curBox = $('chartCurrent');
  if(curBox) curBox.textContent = cur ? cur.label : chartSymbol;
  const link = $('tvOpenLink');
  if(link) link.href = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(chartSymbol);
}
function selectChartSymbol(symbol){
  chartSymbol = symbol;
  const cur = CHART_ALL.find(s=>s.symbol===symbol);
  if(cur) chartCategory = cur.cat;
  chartQuery = '';
  const search = $('chartSearch'); if(search) search.value = '';
  saveChartChoice(); renderChartChips(); loadLiveChart(true);
}
function loadLiveChart(force){
  const wrap = $('tvFrameWrap');
  if(!wrap) return;
  const key = chartSymbol + '|' + chartInterval;
  if(!force && chartLoadedKey === key && wrap.querySelector('iframe')) return;
  chartLoadedKey = key;
  wrap.innerHTML = '';
  const frame = document.createElement('iframe');
  frame.className = 'tv-frame';
  frame.title = 'TradingView live chart — ' + chartSymbol;
  frame.src = chartWidgetUrl();
  frame.loading = 'lazy';
  frame.allowFullscreen = true;
  frame.setAttribute('allow', 'fullscreen');
  wrap.appendChild(frame);
}
function openLiveChart(){
  renderChartChips();
  loadLiveChart(false);
}
function saveChartChoice(){
  try{ localStorage.setItem(LS_CHART, JSON.stringify({ symbol:chartSymbol, interval:chartInterval })); }catch(e){}
}
/* Big chart: Expand toggle (full content width, sidebar hidden)
   + native Fullscreen on the chart wrapper. */
function setChartExpanded(on){
  document.body.classList.toggle('chart-expanded', !!on);
  const btn = $('chartExpandBtn');
  if(btn){
    btn.textContent = on ? '⛶ Shrink' : '⛶ Expand';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}
function toggleChartFullscreen(){
  const wrap = $('tvFrameWrap');
  if(!wrap) return;
  loadLiveChart(false); // make sure the iframe exists first
  if(document.fullscreenElement){
    document.exitFullscreen().catch(()=>{});
    return;
  }
  const req = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
  if(req){
    const p = req.call(wrap);
    if(p && p.catch) p.catch(()=> setChartExpanded(true)); // fallback: expand in-page
  }else{
    setChartExpanded(!document.body.classList.contains('chart-expanded'));
  }
}
document.addEventListener('DOMContentLoaded', ()=>{
  renderChartChips(); // picker ready; iframe stays unloaded until section opens
  const symBox = $('chartSymbols'), tfBox = $('chartTimeframes'),
        tabBox = $('chartCatTabs'), search = $('chartSearch');
  if(symBox) symBox.addEventListener('click', e=>{
    const btn = e.target.closest('[data-chart-symbol]'); if(!btn) return;
    selectChartSymbol(btn.dataset.chartSymbol);
  });
  if(tabBox) tabBox.addEventListener('click', e=>{
    const btn = e.target.closest('[data-chart-cat]'); if(!btn) return;
    chartCategory = btn.dataset.chartCat; chartQuery = '';
    if(search) search.value = '';
    renderChartChips();
  });
  if(search) search.addEventListener('input', ()=>{
    chartQuery = search.value; renderChartChips();
  });
  if(search) search.addEventListener('keydown', e=>{
    if(e.key === 'Enter'){
      const first = chartVisibleSymbols()[0];
      if(first) selectChartSymbol(first.symbol);
    }else if(e.key === 'Escape'){
      search.value = ''; chartQuery = ''; renderChartChips();
    }
  });
  if(tfBox) tfBox.addEventListener('click', e=>{
    const btn = e.target.closest('[data-chart-interval]'); if(!btn) return;
    chartInterval = btn.dataset.chartInterval; saveChartChoice(); renderChartChips(); loadLiveChart(true);
  });
  const expandBtn = $('chartExpandBtn'), fsBtn = $('chartFullscreenBtn');
  if(expandBtn) expandBtn.addEventListener('click', ()=>{
    loadLiveChart(false);
    setChartExpanded(!document.body.classList.contains('chart-expanded'));
  });
  if(fsBtn) fsBtn.addEventListener('click', toggleChartFullscreen);
  document.addEventListener('fullscreenchange', ()=>{
    if(fsBtn) fsBtn.textContent = document.fullscreenElement ? '⛶ Exit Fullscreen' : '⛶ Fullscreen';
  });
});
