/* ================================================================
   EdgeJournal — Live Chart (free TradingView widget embed)
   Lazy-loads the iframe only when the Live Chart section is
   opened (or a symbol/timeframe chip is tapped while it is open),
   so the journal itself stays fast and works offline.
   ================================================================ */
'use strict';

const CHART_SYMBOLS = [
  { label:'Gold',     symbol:'OANDA:XAUUSD' },
  { label:'Silver',   symbol:'OANDA:XAGUSD' },
  { label:'BTC',      symbol:'BINANCE:BTCUSDT' },
  { label:'ETH',      symbol:'BINANCE:ETHUSDT' },
  { label:'EUR/USD',  symbol:'OANDA:EURUSD' },
  { label:'GBP/USD',  symbol:'OANDA:GBPUSD' },
  { label:'Nasdaq',   symbol:'FOREXCOM:NSXUSD' },
  { label:'S&P 500',  symbol:'FOREXCOM:SPXUSD' },
  { label:'Oil',      symbol:'TVC:USOIL' }
];
const CHART_TIMEFRAMES = [
  { label:'1m', interval:'1' }, { label:'5m', interval:'5' },
  { label:'15m', interval:'15' }, { label:'1H', interval:'60' },
  { label:'4H', interval:'240' }, { label:'1D', interval:'D' }
];
const LS_CHART = 'edgejournal_chart_v1';
let chartSymbol = 'OANDA:XAUUSD';
let chartInterval = '60';
let chartLoadedKey = '';
try{
  const saved = JSON.parse(localStorage.getItem(LS_CHART) || 'null');
  if(saved && CHART_SYMBOLS.some(s=>s.symbol===saved.symbol)) chartSymbol = saved.symbol;
  if(saved && CHART_TIMEFRAMES.some(t=>t.interval===saved.interval)) chartInterval = saved.interval;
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
function renderChartChips(){
  const symBox = $('chartSymbols'), tfBox = $('chartTimeframes');
  if(!symBox || !tfBox) return;
  symBox.innerHTML = CHART_SYMBOLS.map(s=>
    `<button class="chart-chip${s.symbol===chartSymbol?' active':''}" data-chart-symbol="${esc(s.symbol)}">${esc(s.label)}</button>`).join('');
  tfBox.innerHTML = CHART_TIMEFRAMES.map(t=>
    `<button class="chart-chip chart-chip-sm${t.interval===chartInterval?' active':''}" data-chart-interval="${esc(t.interval)}">${esc(t.label)}</button>`).join('');
  const link = $('tvOpenLink');
  if(link) link.href = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(chartSymbol);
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
  renderChartChips(); // chips ready; iframe stays unloaded until section opens
  const symBox = $('chartSymbols'), tfBox = $('chartTimeframes');
  if(symBox) symBox.addEventListener('click', e=>{
    const btn = e.target.closest('[data-chart-symbol]'); if(!btn) return;
    chartSymbol = btn.dataset.chartSymbol; saveChartChoice(); renderChartChips(); loadLiveChart(true);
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
