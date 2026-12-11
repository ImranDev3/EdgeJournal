/* EdgeJournal — analytics + advanced charts */
/* ---------- Analytics ---------- */
function breakdown(keyFn){
  const groups = {};
  for(const t of visibleTrades()){
    const key = keyFn(t) || '—';
    (groups[key] = groups[key] || []).push(t);
  }
  return Object.entries(groups)
    .map(([key,list])=>({ key, ...computeStats(list) }))
    .sort((a,b)=>b.netR-a.netR);
}
function renderBreakdown(elId, rows){
  const el = $(elId);
  if(!rows.length){ el.innerHTML = '<p style="color:var(--muted)">No trades yet.</p>'; return; }
  el.innerHTML = rows.map(r=>`
    <div class="bar-row">
      <div><b>${esc(r.key)}</b><br><span style="color:var(--faint);font-size:12px">${r.total} trades</span></div>
      <div class="bar-track"><div class="bar-fill ${r.winRate<50?'bad':''}" style="width:${r.winRate.toFixed(0)}%"></div></div>
      <div class="bar-val">${r.winRate.toFixed(0)}% win<br>
        <b class="${r.netR>=0?'pos':'neg'}">${fmtR(r.netR)}</b> · ${fmtPips(r.pips)}</div>
    </div>`).join('');
}
function renderAnalytics(){
  renderBreakdown('anaPair',    breakdown(t=>t.pair));
  renderBreakdown('anaSession', breakdown(t=>t.session));
  renderBreakdown('anaEmotion', breakdown(t=>t.emotion));
  renderBreakdown('anaTF',      breakdown(t=>t.timeframe));
  renderAdvancedAnalytics();
}


/* ---------- Advanced analytics ---------- */
function dailyR(list){
  const map = {};
  for(const t of list) map[t.date] = (map[t.date]||0) + num(t.rr);
  return Object.entries(map).sort().map(([date,r])=>({date,r}));
}
function advancedStats(list){
  const days = dailyR(list);
  const rs = days.map(d=>d.r);
  const mean = rs.length ? rs.reduce((a,b)=>a+b,0)/rs.length : 0;
  const sd = rs.length>1 ? Math.sqrt(rs.reduce((a,b)=>a+(b-mean)**2,0)/(rs.length-1)) : 0;
  const downside = rs.filter(r=>r<0);
  const dd = downside.length ? Math.sqrt(downside.reduce((a,b)=>a+b*b,0)/rs.length) : 0;
  const sharpe = sd ? mean/sd*Math.sqrt(252) : 0;
  const sortino = dd ? mean/dd*Math.sqrt(252) : 0;
  let cum=0, peak=0, maxDD=0;
  for(const t of sortedTrades(list)){ cum+=num(t.rr); peak=Math.max(peak,cum); maxDD=Math.max(maxDD,peak-cum); }
  const netR = list.reduce((s,t)=>s+num(t.rr),0);
  const recovery = maxDD>0 ? netR/maxDD : 0;
  const avgScore = list.length ? list.reduce((s,t)=>s+reviewScore(t),0)/list.length : 0;
  return { sharpe, sortino, maxDD, recovery, avgScore, tradingDays:days.length };
}
function renderAdvancedAnalytics(){
  const list = visibleTrades(); const a = advancedStats(list);
  const cards = [
    ['Sharpe Ratio', list.length?a.sharpe.toFixed(2):'—', 'daily R, annualised'],
    ['Sortino Ratio', list.length?a.sortino.toFixed(2):'—', 'downside risk only'],
    ['Max Drawdown', fmtR(-a.maxDD), 'peak to trough'],
    ['Recovery Factor', list.length?a.recovery.toFixed(2):'—', 'net R ÷ max drawdown'],
    ['Avg Review Score', list.length?a.avgScore.toFixed(0)+' / 100':'—', 'process quality'],
    ['Trading Days', a.tradingDays, 'days with trades'],
    ['Best Day', (()=>{const d=dailyR(list).sort((x,y)=>y.r-x.r)[0];return d?fmtR(d.r):'—';})(),
      (()=>{const d=dailyR(list).sort((x,y)=>y.r-x.r)[0];return d?d.date:'—';})()],
    ['Worst Day', (()=>{const d=dailyR(list).sort((x,y)=>x.r-y.r)[0];return d?fmtR(d.r):'—';})(),
      (()=>{const d=dailyR(list).sort((x,y)=>x.r-y.r)[0];return d?d.date:'—';})()]
  ];
  $('advStats').innerHTML = cards.map(([label,value,hint])=>`
    <div class="glass stat"><div class="glow"></div><div class="label">${label}</div>
    <div class="value" style="font-size:27px">${esc(value)}</div><div class="hint">${esc(hint)}</div></div>`).join('');
  renderHeatmap(); drawDrawdown(); drawHistogram(); drawCumPips(); renderMistakeCost();
}
function renderHeatmap(){
  const map = {}; for(const d of dailyR(visibleTrades())) map[d.date]=d.r;
  const end = new Date(); end.setHours(12,0,0,0);
  const start = new Date(end); start.setDate(start.getDate()-363);
  start.setDate(start.getDate()-((start.getDay()+6)%7)); // back to Monday
  let html='';
  for(let d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
    const key = d.toISOString().slice(0,10); const r = map[key];
    let bg='';
    if(r!==undefined){
      const a = Math.min(.92, .3+Math.abs(r)/4*.62);
      bg = r>0 ? `background:rgba(16,185,129,${a})` : r<0 ? `background:rgba(251,77,109,${a})` : 'background:rgba(245,181,68,.7)';
    }
    html += `<div class="heat-cell" style="${bg}" title="${key}${r!==undefined?' · '+fmtR(r):''}"></div>`;
  }
  $('heatmap').innerHTML = html;
}
function lineChart(canvasId, points, color, fill, unit){
  const {ctx,w,h} = setupCanvas($(canvasId));
  ctx.clearRect(0,0,w,h);
  if(points.length<2){ emptyChart(ctx,w,h,'Add trades to see this chart'); return; }
  const min=Math.min(0,...points), max=Math.max(0,...points), span=(max-min)||1, pad=38;
  const X=i=>pad+i*(w-pad*1.4)/(points.length-1);
  const Y=v=>h-30-(v-min)/span*(h-58);
  ctx.strokeStyle='rgba(255,255,255,.07)'; ctx.fillStyle='rgba(154,163,178,.85)';
  ctx.font='11px '+getComputedStyle(document.body).fontFamily;
  for(let i=0;i<=4;i++){ const v=min+span*i/4, y=Y(v);
    ctx.beginPath(); ctx.moveTo(pad,y); ctx.lineTo(w-12,y); ctx.stroke();
    ctx.fillText(v.toFixed(unit==='pips'?0:1)+(unit==='R'?'R':''),2,y+4); }
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,fill); grad.addColorStop(1,'rgba(0,0,0,0)');
  ctx.beginPath(); ctx.moveTo(X(0),Y(points[0]));
  points.forEach((p,i)=>ctx.lineTo(X(i),Y(p)));
  ctx.lineTo(X(points.length-1),Y(min)); ctx.lineTo(X(0),Y(min)); ctx.closePath();
  ctx.fillStyle=grad; ctx.fill();
  ctx.beginPath(); ctx.moveTo(X(0),Y(points[0]));
  points.forEach((p,i)=>ctx.lineTo(X(i),Y(p)));
  ctx.strokeStyle=color; ctx.lineWidth=2.6; ctx.lineJoin='round'; ctx.stroke();
}
function drawDrawdown(){
  let cum=0, peak=0; const pts=[0];
  for(const t of sortedTrades(visibleTrades())){
    cum+=num(t.rr); peak=Math.max(peak,cum); pts.push(-(peak-cum));
  }
  lineChart('drawdownChart', pts, '#fb4d6d', 'rgba(251,77,109,.30)', 'R');
}
function drawCumPips(){
  let cum=0; const pts=[0, ...sortedTrades(visibleTrades()).map(t=>cum+=num(t.pips))];
  lineChart('pipsChart', pts, '#34d399', 'rgba(16,185,129,.28)', 'pips');
}
function drawHistogram(){
  const {ctx,w,h} = setupCanvas($('histChart'));
  ctx.clearRect(0,0,w,h);
  const list = visibleTrades();
  if(!list.length){ emptyChart(ctx,w,h,'No trades yet'); return; }
  const buckets = [
    ['≤ -1R', r=>r<=-1], ['-1 to 0', r=>r>-1&&r<0], ['0 to 1R', r=>r>=0&&r<1],
    ['1 to 2R', r=>r>=1&&r<2], ['2 to 3R', r=>r>=2&&r<3], ['3R+', r=>r>=3]
  ].map(([label,fn])=>({label, n:list.filter(t=>fn(num(t.rr))).length}));
  const maxN = Math.max(1,...buckets.map(b=>b.n));
  const pad=30, slot=(w-pad*2)/buckets.length, barW=Math.min(64,slot*.6);
  ctx.font='11.5px '+getComputedStyle(document.body).fontFamily;
  buckets.forEach((b,i)=>{
    const bh=(b.n/maxN)*(h-78), x=pad+slot*i+(slot-barW)/2, y=h-42-bh;
    const grad=ctx.createLinearGradient(0,y,0,y+Math.max(bh,2));
    if(i<2){ grad.addColorStop(0,'#fb4d6d'); grad.addColorStop(1,'#b3123a'); }
    else{ grad.addColorStop(0,'#f5d67b'); grad.addColorStop(1,'#9a7b24'); }
    ctx.fillStyle=grad; roundRect(ctx,x,y,barW,Math.max(bh,2),6); ctx.fill();
    ctx.fillStyle='rgba(243,241,234,.92)'; ctx.textAlign='center';
    if(b.n) ctx.fillText(b.n, x+barW/2, y-7);
    ctx.fillStyle='rgba(154,163,178,.9)';
    ctx.fillText(b.label, x+barW/2, h-16); ctx.textAlign='left';
  });
}
function renderMistakeCost(){
  const groups = {};
  for(const t of visibleTrades())
    for(const m of t.mistakes||[]) (groups[m]=groups[m]||[]).push(t);
  const rows = Object.entries(groups)
    .map(([key,list])=>({key, ...computeStats(list)}))
    .sort((a,b)=>a.netR-b.netR);
  if(!rows.length){
    $('mistakeCost').innerHTML = '<p style="color:var(--muted)">No mistake tags yet. Tick mistake tags in the trade form and this will show exactly what each one costs you.</p>';
    return;
  }
  $('mistakeCost').innerHTML = rows.map(r=>`
    <div class="bar-row">
      <div><b>${esc(r.key)}</b><br><span style="color:var(--faint);font-size:12px">${r.total} times</span></div>
      <div class="bar-track"><div class="bar-fill bad" style="width:${Math.min(100,Math.abs(r.netR)*14)}%"></div></div>
      <div class="bar-val"><b class="neg">${fmtR(r.netR)}</b> cost<br>${fmtPips(r.pips)}</div>
    </div>`).join('');
}

