/* EdgeJournal — dashboard, charts, goal, achievements, tilt meter */
/* ---------- Canvas chart helpers ---------- */
function setupCanvas(canvas){
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(300, rect.width) * dpr;
  canvas.height = (canvas.classList.contains('chart-sm') ? 215 : 250) * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return { ctx, w:Math.max(300,rect.width), h:canvas.classList.contains('chart-sm')?215:250 };
}
/* Animated equity curve: line draws itself, gradient fades in,
   glowing end point, hover tooltip. R mode or $ balance mode. */
let equityMeta = null;
let equityAnim = null;
function equitySeries(){
  const list = sortedTrades(visibleTrades());
  const money = settings.equityMode === 'money';
  const start = num(settings.startingBalance) || 10000;
  let cumR = 0, balance = start;
  const points = [{ value: money ? start : 0, date:'Start', cumR:0, balance:start, trade:null }];
  for(const t of list){
    cumR += num(t.rr);
    const profit = (t.profit!=='' && t.profit!=null && Number.isFinite(parseFloat(t.profit)))
      ? parseFloat(t.profit) - num(t.fees)
      : num(t.rr) * start * 0.01 - num(t.fees); // 1R = 1% of starting balance
    balance += profit;
    points.push({ value: money ? balance : cumR, date:t.date, cumR, balance, trade:t });
  }
  return { points, money, start };
}
function drawEquity(){
  const canvas = $('equityChart');
  const { points, money } = equitySeries();
  $('equitySub').textContent = money
    ? 'Account balance over time (1R = 1% of starting balance, imported profit used when present)'
    : 'Cumulative R across every journalled trade';
  $('equityModeR').classList.toggle('btn-gold', !money);
  $('equityModeMoney').classList.toggle('btn-gold', money);
  if(document.activeElement !== $('startingBalance'))
    $('startingBalance').value = settings.startingBalance || 10000;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startTime = performance.now();
  const duration = reduced ? 0 : 1100;
  cancelAnimationFrame(equityAnim);
  const frame = now => {
    const progress = duration ? Math.min(1, (now-startTime)/duration) : 1;
    const eased = 1 - Math.pow(1-progress, 3);
    paintEquity(canvas, points, money, eased);
    if(progress < 1) equityAnim = requestAnimationFrame(frame);
  };
  equityAnim = requestAnimationFrame(frame);
}
function paintEquity(canvas, points, money, progress){
  const {ctx,w,h} = setupCanvas(canvas);
  ctx.clearRect(0,0,w,h);
  if(points.length < 2){ emptyChart(ctx,w,h,'Add trades to see your equity curve'); equityMeta=null; return; }
  const values = points.map(p=>p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const pad = 44, span = (max-min) || 1;
  const X = i => pad + i*(w-pad*1.35)/Math.max(1,points.length-1);
  const Y = v => h-30 - (v-min)/span*(h-58);
  equityMeta = { points, money, X, Y, w, h };
  const fmt = v => money ? '$'+Math.round(v).toLocaleString() : v.toFixed(1)+'R';
  ctx.strokeStyle='rgba(24,73,204,.10)'; ctx.fillStyle='rgba(91,107,140,.85)';
  ctx.font='11px '+getComputedStyle(document.body).fontFamily; ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const v = min + span*i/4, y = Y(v);
    ctx.beginPath(); ctx.moveTo(pad,y); ctx.lineTo(w-12,y); ctx.stroke();
    ctx.fillText(fmt(v), 2, y+4);
  }
  // reveal only the animated portion of the line
  const upto = Math.max(1, Math.floor((points.length-1)*progress));
  const frac = (points.length-1)*progress - upto;
  const head = points[Math.min(upto, points.length-1)];
  const next = points[Math.min(upto+1, points.length-1)];
  const headX = X(upto) + (X(Math.min(upto+1,points.length-1))-X(upto))*frac;
  const headY = Y(head.value) + (Y(next.value)-Y(head.value))*frac;
  // gradient area fill (fades in with progress)
  const grad = ctx.createLinearGradient(0,0,0,h);
  const rising = values[values.length-1] >= values[0];
  grad.addColorStop(0, rising ? `rgba(59,130,246,${.30*progress})` : `rgba(225,29,72,${.34*progress})`);
  grad.addColorStop(1,'rgba(0,0,0,0)');
  ctx.beginPath(); ctx.moveTo(X(0),Y(points[0].value));
  for(let i=1;i<=upto;i++) ctx.lineTo(X(i),Y(points[i].value));
  ctx.lineTo(headX,headY); ctx.lineTo(headX,Y(min)); ctx.lineTo(X(0),Y(min)); ctx.closePath();
  ctx.fillStyle=grad; ctx.fill();
  // the line itself
  const lineGrad = ctx.createLinearGradient(pad,0,w,0);
  lineGrad.addColorStop(0,'#1849cc'); lineGrad.addColorStop(1, rising ? '#38bdf8' : '#e11d48');
  ctx.beginPath(); ctx.moveTo(X(0),Y(points[0].value));
  for(let i=1;i<=upto;i++) ctx.lineTo(X(i),Y(points[i].value));
  ctx.lineTo(headX,headY);
  ctx.strokeStyle=lineGrad; ctx.lineWidth=2.8; ctx.lineJoin='round'; ctx.lineCap='round';
  ctx.shadowColor = rising ? 'rgba(37,99,235,.55)' : 'rgba(225,29,72,.55)';
  ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;
  // glowing end point with pulse ring
  const pulse = 5 + Math.sin(performance.now()/280)*1.6;
  ctx.beginPath(); ctx.arc(headX,headY,pulse+5,0,Math.PI*2);
  ctx.fillStyle = rising ? 'rgba(37,99,235,.20)' : 'rgba(225,29,72,.20)'; ctx.fill();
  ctx.beginPath(); ctx.arc(headX,headY,4.6,0,Math.PI*2);
  ctx.fillStyle='#2563eb'; ctx.fill();
  ctx.strokeStyle='#ffffff'; ctx.lineWidth=1.6; ctx.stroke();
  if(progress < 1) return;
  // keep the end point gently pulsing after the draw completes
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
     $('view-dashboard').classList.contains('active')){
    equityAnim = requestAnimationFrame(()=>paintEquity(canvas, points, money, 1));
  }
}
document.addEventListener('DOMContentLoaded', ()=>{
  const canvas = $('equityChart'); if(!canvas) return;
  $('equityModeR').addEventListener('click', ()=>{
    settings.equityMode='R'; saveSettings(); drawEquity(); });
  $('equityModeMoney').addEventListener('click', ()=>{
    settings.equityMode='money'; saveSettings(); drawEquity(); });
  $('startingBalance').addEventListener('change', e=>{
    settings.startingBalance = num(e.target.value) || 10000;
    saveSettings(); drawEquity(); });
  canvas.addEventListener('mousemove', e=>{
    if(!equityMeta) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX-rect.left;
    const { points, money, X, Y } = equityMeta;
    let best=0, bestDist=1e9;
    points.forEach((p,i)=>{ const d=Math.abs(X(i)-mx); if(d<bestDist){bestDist=d;best=i;} });
    const p = points[best];
    const tip = $('equityTooltip');
    tip.hidden = false;
    tip.innerHTML = `<b>${esc(p.date)}</b>${p.trade?` · ${esc(p.trade.pair)} ${esc(p.trade.direction)}`:''}<br>` +
      `Balance <b>$${Math.round(p.balance).toLocaleString()}</b> · ${fmtR(p.cumR)}` +
      (p.trade?`<br>Trade ${fmtR(num(p.trade.rr))} · ${fmtPips(num(p.trade.pips))}`:'');
    tip.style.left = Math.min(rect.width-170, Math.max(4, X(best)+14))+'px';
    tip.style.top = Math.max(4, Y(p.value)-58)+'px';
    paintEquity(canvas, points, money, 1);
    const {ctx} = setupCanvas(canvas);
    // redraw happens in paintEquity; overlay hover marker on a fresh pass
    paintEquity(canvas, points, money, 1);
    const c2 = canvas.getContext('2d');
    c2.beginPath(); c2.arc(X(best),Y(p.value),6,0,Math.PI*2);
    c2.fillStyle='#fff'; c2.fill(); c2.strokeStyle='#1849cc'; c2.lineWidth=2.4; c2.stroke();
  });
  canvas.addEventListener('mouseleave', ()=>{ $('equityTooltip').hidden = true; drawEquity(); });
});
/* Smooth count-up for headline numbers */
function countUp(el, target, formatter){
  if(!el) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    el.textContent = formatter(target); return;
  }
  const start = performance.now(), dur = 850;
  const step = now => {
    const p = Math.min(1,(now-start)/dur), eased = 1-Math.pow(1-p,3);
    el.textContent = formatter(target*eased);
    if(p<1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function drawDonut(){
  const {ctx,w,h} = setupCanvas($('donutChart'));
  const s = computeStats(visibleTrades());
  ctx.clearRect(0,0,w,h);
  const total = s.wins + s.losses + s.bes;
  $('donutLegend').innerHTML =
    `<span><span class="dot" style="background:#1849cc"></span>Wins ${s.wins}</span>
     <span><span class="dot" style="background:#e11d48"></span>Losses ${s.losses}</span>
     <span><span class="dot" style="background:#38bdf8"></span>Breakeven ${s.bes}</span>`;
  if(!total){ emptyChart(ctx,w,h,'No trades yet'); return; }
  const cx=w/2, cy=h/2, r=Math.min(w,h)/2-18, inner=r*0.62;
  const parts=[[s.wins,'#1849cc'],[s.losses,'#e11d48'],[s.bes,'#38bdf8']];
  let angle=-Math.PI/2;
  for(const [count,color] of parts){
    if(!count) continue;
    const sweep = count/total*Math.PI*2;
    ctx.beginPath();
    ctx.arc(cx,cy,r,angle,angle+sweep);
    ctx.arc(cx,cy,inner,angle+sweep,angle,true);
    ctx.closePath(); ctx.fillStyle=color; ctx.fill();
    angle += sweep;
  }
  ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--text').trim()||'#102a5c'; ctx.textAlign='center';
  ctx.font='800 30px '+getComputedStyle(document.body).fontFamily;
  ctx.fillText(s.winRate.toFixed(0)+'%', cx, cy+2);
  ctx.font='12px '+getComputedStyle(document.body).fontFamily;
  ctx.fillStyle='rgba(91,107,140,.95)';
  ctx.fillText('win rate', cx, cy+22);
  ctx.textAlign='left';
}
function drawMonthly(){
  const {ctx,w,h} = setupCanvas($('monthlyChart'));
  ctx.clearRect(0,0,w,h);
  const byMonth = {};
  for(const t of visibleTrades()){
    const key = String(t.date).slice(0,7);
    byMonth[key] = (byMonth[key]||0) + num(t.rr);
  }
  const keys = Object.keys(byMonth).sort().slice(-12);
  if(!keys.length){ emptyChart(ctx,w,h,'Monthly results will appear here'); return; }
  const maxAbs = Math.max(1,...keys.map(k=>Math.abs(byMonth[k])));
  const pad=36, chartH=h-64, zeroY=28+chartH/2;
  ctx.strokeStyle='rgba(24,73,204,.25)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(pad,zeroY); ctx.lineTo(w-12,zeroY); ctx.stroke();
  const slot=(w-pad-16)/keys.length, barW=Math.min(56,slot*0.55);
  ctx.font='11.5px '+getComputedStyle(document.body).fontFamily;
  keys.forEach((k,i)=>{
    const v=byMonth[k], bh=Math.abs(v)/maxAbs*(chartH/2-8);
    const x=pad+slot*i+(slot-barW)/2, y=v>=0?zeroY-bh:zeroY;
    const grad=ctx.createLinearGradient(0,y,0,y+Math.max(bh,2));
    if(v>=0){ grad.addColorStop(0,'#38bdf8'); grad.addColorStop(1,'#1849cc'); }
    else{ grad.addColorStop(0,'#e11d48'); grad.addColorStop(1,'#b3123a'); }
    ctx.fillStyle=grad;
    roundRect(ctx,x,y,barW,Math.max(bh,2),6); ctx.fill();
    ctx.fillStyle='rgba(16,42,92,.92)'; ctx.textAlign='center';
    ctx.fillText(fmtR(v), x+barW/2, v>=0? y-7 : y+bh+15);
    ctx.fillStyle='rgba(91,107,140,.9)';
    const label=new Date(k+'-02T12:00:00').toLocaleDateString('en-GB',{month:'short',year:'2-digit'});
    ctx.fillText(label, x+barW/2, h-10);
    ctx.textAlign='left';
  });
}
function roundRect(ctx,x,y,w,h,r){
  r=Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
function emptyChart(ctx,w,h,msg){
  ctx.fillStyle='rgba(91,107,140,.9)'; ctx.textAlign='center';
  ctx.font='14px '+getComputedStyle(document.body).fontFamily;
  ctx.fillText(msg,w/2,h/2); ctx.textAlign='left';
}

/* ---------- Dashboard render ---------- */
function renderDashboard(){
  const s = computeStats(visibleTrades());
  countUp($('heroNetR'), s.netR, v=>fmtR(v));
  if(s.total) countUp($('heroWinRate'), s.winRate, v=>v.toFixed(1)+'%');
  else $('heroWinRate').textContent = '—';
  $('heroPF').textContent = !s.total ? '—' : (s.pf===Infinity ? '∞' : s.pf.toFixed(2));
  if(s.total) countUp($('heroPips'), s.pips, v=>fmtPips(v));
  else $('heroPips').textContent = '—';
  $('heroStreak').textContent = s.streak ? s.streak+' '+(s.streakType==='Win'?'wins':'losses') : '—';
  // KPI strip (Net P&L / Win Rate / Profit Factor / Expectancy)
  const netMoney = visibleTrades().reduce((sum,t)=>{
    const profit=(t.profit!=='' && t.profit!=null && Number.isFinite(parseFloat(t.profit)))
      ? parseFloat(t.profit) : num(t.rr)*(num(settings.startingBalance)||10000)*0.01;
    return sum + profit - num(t.fees);
  },0);
  $('kpiNetMoney').textContent = s.total
    ? (netMoney>=0?'+':'−') + '$' + Math.abs(Math.round(netMoney)).toLocaleString() + ' approx. (1R = 1% of start balance)'
    : 'add trades to see P&L';
  $('heroNetR').className = 'kpi-value ' + (s.netR>=0?'pos':'neg');
  $('heroWinRate').className = 'kpi-value ' + (s.winRate>=50?'pos':'');
  $('heroPF').className = 'kpi-value ' + (s.pf>=1?'pos':'neg');
  $('kpiWinHint').textContent = s.total ? `${s.wins}W · ${s.losses}L · ${s.bes}BE` : 'of decided trades';
  $('heroExpectancy').textContent = s.total ? fmtR(s.expectancy) : '—';
  $('heroExpectancy').className = 'kpi-value ' + (s.expectancy>=0?'pos':'neg');
  $('heroLine').textContent = s.total
    ? `You have journalled ${s.total} trades (${s.wins} wins, ${s.losses} losses, ${s.bes} breakeven). Keep reviewing — that is where the edge compounds.`
    : 'Every trade you journal makes your edge clearer. Add your first trade to begin.';
  const cards = [
    ['Total Trades', s.total, `${s.wins}W · ${s.losses}L · ${s.bes}BE`, ''],
    ['Win Rate', s.total?s.winRate.toFixed(1)+'%':'—', 'of decided trades', s.winRate>=50?'pos':''],
    ['Profit Factor', !s.total?'—':(s.pf===Infinity?'∞':s.pf.toFixed(2)), 'gross win R ÷ gross loss R', s.pf>=1?'pos':'neg'],
    ['Net R', fmtR(s.netR), 'total achieved R', s.netR>=0?'pos':'neg'],
    ['Total Pips', fmtPips(s.pips), 'across all pairs', s.pips>=0?'pos':'neg'],
    ['Expectancy', fmtR(s.expectancy), 'average R per trade', s.expectancy>=0?'pos':'neg'],
    ['Average RR', fmtR(s.avgRR), 'mean achieved R', 'gold-text'],
    ['Best / Worst', s.best?fmtR(num(s.best.rr))+' / '+fmtR(num(s.worst.rr)):'—',
      s.best?`${s.best.pair} best · ${s.worst.pair} worst`:'no trades yet', '']
  ];
  $('statsGrid').innerHTML = cards.map(([label,value,hint,cls])=>`
    <div class="glass stat"><div class="glow"></div>
      <div class="label">${label}</div>
      <div class="value ${cls}">${esc(value)}</div>
      <div class="hint">${esc(hint)}</div>
    </div>`).join('');
  drawEquity(); drawDonut(); drawMonthly();
  renderGoal(); renderAchievements(); renderTilt(); renderBanners();
  $('dataInfo').textContent =
    `${trades.length} trades stored locally (${settings.accounts.length} account profiles)` +
    (trades.length ? ` · ${sortedTrades(trades)[0].date} to ${sortedTrades(trades)[trades.length-1].date}` : '') +
    ` · net ${fmtR(s.netR)}.`;
}


/* ---------- Banners: daily loss guard + backup reminder ---------- */
function renderBanners(){
  const today = new Date().toISOString().slice(0,10);
  const todayR = visibleTrades().filter(t=>t.date===today).reduce((s,t)=>s+num(t.rr),0);
  const limit = num(settings.dailyLossLimitR);
  const dl = $('dailyLossBanner');
  if(limit > 0 && todayR <= -limit){
    dl.textContent = `⛔ Daily loss limit hit: ${fmtR(todayR)} today (limit -${limit}R). Protect the account — stop trading for today.`;
    dl.classList.add('show');
  } else dl.classList.remove('show');
  const bb = $('backupBanner');
  const last = settings.lastBackup;
  const daysSince = last ? Math.floor((Date.now()-new Date(last+'T12:00:00'))/86400000) : 999;
  if(trades.length >= 5 && daysSince >= 14){
    bb.textContent = last
      ? `💾 Last backup was ${daysSince} days ago. Export a JSON backup from Settings to keep your journal safe.`
      : '💾 You have no backup yet. Export a JSON backup from Settings to keep your journal safe.';
    bb.classList.add('show');
  } else bb.classList.remove('show');
}

/* ---------- Monthly goal ring + achievements + tilt ---------- */
function renderGoal(){
  const now = new Date();
  const monthTrades = visibleTrades().filter(t=>{
    const d = new Date(t.date+'T12:00:00');
    return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth();
  });
  const s = computeStats(monthTrades);
  const goal = num(settings.monthlyGoalR) || 10;
  const pct = Math.max(0, Math.min(100, s.netR/goal*100));
  $('goalRing').style.strokeDashoffset = (326.7*(1-pct/100)).toFixed(1);
  $('goalPct').textContent = pct.toFixed(0)+'%';
  $('goalSub').textContent = `Progress toward your ${fmtR(goal)} target this month`;
  $('goalText').innerHTML =
    `This month: <b>${fmtR(s.netR)}</b> of ${fmtR(goal)}<br>` +
    `${s.total} trades · ${s.total?s.winRate.toFixed(0):0}% win rate<br>` +
    (s.netR >= goal ? '🎯 Goal reached. Protect the month.'
      : `${fmtR(goal-s.netR)} to go — one good setup at a time.`);
}
function journalingStreak(){
  const days = new Set(trades.map(t=>t.date));
  let streak = 0; const d = new Date();
  if(!days.has(d.toISOString().slice(0,10))) d.setDate(d.getDate()-1);
  while(days.has(d.toISOString().slice(0,10))){ streak++; d.setDate(d.getDate()-1); }
  return streak;
}
function maxWinStreak(list){
  let best=0, cur=0;
  for(const t of sortedTrades(list)){
    if(t.result==='Win'){ cur++; best=Math.max(best,cur); }
    else if(t.result==='Loss') cur=0;
  }
  return best;
}
function renderAchievements(){
  const list = visibleTrades(); const s = computeStats(list);
  const items = [
    ['📓','First Trade', list.length>=1],
    ['🔟','10 Trades Journalled', list.length>=10],
    ['5️⃣0️⃣','50 Trades Journalled', list.length>=50],
    ['🔥','5-Win Streak', maxWinStreak(list)>=5],
    ['🎯','+10R Net', s.netR>=10],
    ['💎','Profit Factor 2+', s.pf>=2],
    ['📅','7-Day Journal Streak', journalingStreak()>=7],
    ['🏆','Monthly Goal Hit', (()=>{ const n=new Date();
      return list.filter(t=>{const d=new Date(t.date+'T12:00:00');
        return d.getFullYear()===n.getFullYear()&&d.getMonth()===n.getMonth();})
        .reduce((a,t)=>a+num(t.rr),0) >= (num(settings.monthlyGoalR)||10); })()]
  ];
  $('achievements').innerHTML = items.map(([ic,label,earned])=>
    `<div class="achv ${earned?'earned':''}"><span class="ic">${ic}</span>${label}${earned?' ✓':''}</div>`).join('');
}
function tiltAssessment(){
  const recent = sortedTrades(visibleTrades()).slice(-10);
  let score = 0; const reasons = [];
  const losses = recent.filter(t=>t.result==='Loss').length;
  if(losses>=4){ score+=30; reasons.push(`${losses} losses in your last ${recent.length} trades`); }
  else if(losses>=3){ score+=18; reasons.push(`${losses} recent losses`); }
  const revenge = recent.filter(t=>(t.tags||[]).includes('Revenge risk') ||
    (t.mistakes||[]).includes('Revenge') || t.emotion==='Revenge').length;
  if(revenge){ score+=25; reasons.push(`${revenge} revenge-risk trade${revenge>1?'s':''}`); }
  const today = new Date().toISOString().slice(0,10);
  const todayCount = visibleTrades().filter(t=>t.date===today).length;
  if(todayCount > (num(settings.maxTradesPerDay)||3)){
    score+=20; reasons.push(`${todayCount} trades today (max ${settings.maxTradesPerDay})`);
  }
  const hot = recent.filter(t=>['FOMO','Frustrated','Anxious','Excited'].includes(t.emotion)).length;
  if(hot>=3){ score+=15; reasons.push(`${hot} high-emotion trades recently`); }
  const planBroken = recent.filter(t=>t.planFollowed==='No').length;
  if(planBroken>=2){ score+=15; reasons.push(`plan broken ${planBroken} times`); }
  return { score:Math.min(100,score), reasons };
}
function renderTilt(){
  const {score, reasons} = tiltAssessment();
  const label = score<25 ? 'Calm' : score<50 ? 'Warm' : score<75 ? 'Tilted' : 'Full Tilt';
  $('tiltScore').textContent = score + ' · ' + label;
  $('tiltScore').style.color = score<25 ? 'var(--emerald-light)' : score<50 ? 'var(--amber)' : 'var(--red)';
  const bar = $('tiltBar');
  bar.style.width = score+'%';
  bar.className = 'bar-fill' + (score>=50 ? ' bad' : '');
  $('tiltText').textContent = reasons.length
    ? 'Signals: ' + reasons.join(' · ') + '. ' +
      (score>=50 ? 'Step away, review the journal, come back tomorrow.' : 'Stay selective — only A+ setups.')
    : 'No tilt signals. Discipline is holding — keep journaling every trade.';
}


/* ---------- Dashboard Calendar board: heatmap + daily/weekly P&L bars ---------- */
function pnlBars(rows){
  if(!rows.length) return '<p style="color:var(--muted);font-size:13.5px">No trades yet.</p>';
  const maxAbs=Math.max(1,...rows.map(r=>Math.abs(r[1])));
  return rows.map(([label,v])=>{
    const w=Math.abs(v)/maxAbs*50;
    const style=v>=0?`left:50%;width:${w}%`:`right:50%;width:${w}%`;
    return `<div class="pnl-bar-row"><div>${esc(label)}</div>
      <div class="pnl-bar-track"><div class="pnl-bar ${v>=0?'pos':'neg'}" style="${style}"></div></div>
      <div class="${v>=0?'pos':'neg'}" style="text-align:right;font-weight:700">${fmtR(v)}</div></div>`;
  }).join('');
}
function renderBoardCalendar(){
  const list=visibleTrades();
  const byDay={};
  for(const t of list) byDay[t.date]=(byDay[t.date]||0)+num(t.rr);
  // Heatmap: last ~26 weeks, one cell per day
  const heat=$('boardHeatmap');
  if(heat){
    const cells=[]; const today=new Date(); today.setHours(12,0,0,0);
    const start=new Date(today); start.setDate(start.getDate()-181);
    start.setDate(start.getDate()-start.getDay());
    for(let d=new Date(start); d<=today; d.setDate(d.getDate()+1)){
      const key=d.toISOString().slice(0,10); const v=byDay[key];
      const bg=v==null?'':v>0?`background:rgba(13,148,136,${Math.min(.25+Math.abs(v)*.18,.95)})`
        :v<0?`background:rgba(225,29,72,${Math.min(.25+Math.abs(v)*.18,.95)})`:'background:rgba(245,181,68,.6)';
      cells.push(`<span class="heat-cell" style="${bg}" title="${key}${v==null?'':' · '+fmtR(v)}"></span>`);
    }
    heat.innerHTML=cells.join('');
  }
  const days=Object.keys(byDay).sort().slice(-14)
    .map(d=>[new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'}), byDay[d]]);
  if($('boardDailyBars')) $('boardDailyBars').innerHTML=pnlBars(days);
  const byWeek={};
  for(const t of list){
    const d=new Date(t.date+'T12:00:00'); d.setDate(d.getDate()-d.getDay());
    const key=d.toISOString().slice(0,10); byWeek[key]=(byWeek[key]||0)+num(t.rr);
  }
  const weeks=Object.keys(byWeek).sort().slice(-8)
    .map(d=>['Wk '+new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'}), byWeek[d]]);
  if($('boardWeeklyBars')) $('boardWeeklyBars').innerHTML=pnlBars(weeks);
}
