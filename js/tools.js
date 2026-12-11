/* EdgeJournal — session clock, calculators, simulators */
/* ---------- Trader tools: session clock + calculators ---------- */
const SESSIONS = [
  {name:'Asia', city:'Tokyo', openUTC:0, closeUTC:9},
  {name:'London', city:'London', openUTC:8, closeUTC:17},
  {name:'New York', city:'New York', openUTC:13, closeUTC:22}
];
function sessionState(sess, now){
  const h = now.getUTCHours() + now.getUTCMinutes()/60;
  const open = h >= sess.openUTC && h < sess.closeUTC;
  let mins;
  if(open) mins = (sess.closeUTC - h)*60;
  else mins = ((sess.openUTC - h + 24)%24)*60;
  const local = utcH => { const d=new Date(now); d.setUTCHours(utcH,0,0,0);
    return d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); };
  return { open, mins:Math.round(mins), openLocal:local(sess.openUTC), closeLocal:local(sess.closeUTC) };
}
function renderSessionClock(){
  const now = new Date();
  $('sessionClock').innerHTML = SESSIONS.map(sess=>{
    const st = sessionState(sess, now);
    const localTime = now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
    const hrs = Math.floor(st.mins/60), mins = st.mins%60;
    return `<div class="glass clock-card">
      <div class="city">${sess.name} · ${sess.city}</div>
      <div class="time">${localTime}</div>
      <div class="state ${st.open?'pos':'neg'}">${st.open?'● OPEN':'○ CLOSED'}</div>
      <div style="color:var(--muted);font-size:13px;margin-top:6px">
        ${st.openLocal} – ${st.closeLocal} your time<br>
        ${st.open?'Closes':'Opens'} in ${hrs}h ${mins}m</div></div>`;
  }).join('');
  const london = sessionState(SESSIONS[1],now).open;
  const ny = sessionState(SESSIONS[2],now).open;
  $('overlapText').innerHTML = (london && ny)
    ? '🔥 <b>London + New York overlap is live</b> — historically the highest-volume, highest-volatility window of the day.'
    : 'London + New York overlap (13:00–17:00 UTC) is not active right now — expect thinner moves outside it.';
}
const PIP_PRESETS = {
  XAUUSD:{pip:0.1, valuePerLot:10, label:'Gold: 1 pip = 0.1 move, $10/pip per 1.00 lot'},
  EURUSD:{pip:0.0001, valuePerLot:10, label:'EURUSD: 1 pip = 0.0001, $10/pip per 1.00 lot'},
  GBPUSD:{pip:0.0001, valuePerLot:10, label:'GBPUSD: 1 pip = 0.0001, $10/pip per 1.00 lot'},
  BTCUSD:{pip:1, valuePerLot:1, label:'BTCUSD: 1 pip = $1 move, $1/pip per 1.00 lot (1 BTC)'},
  USDJPY:{pip:0.01, valuePerLot:6.7, label:'USDJPY: 1 pip = 0.01, ≈$6.70/pip per 1.00 lot (rate-dependent)'},
  Custom:{pip:0.0001, valuePerLot:10, label:'Custom: assumes $10/pip per 1.00 lot'}
};
function calcPositionSize(){
  const balance=num($('ps-balance').value), riskPct=num($('ps-risk').value);
  const preset=PIP_PRESETS[$('ps-pair').value] || PIP_PRESETS.Custom;
  let slPips=num($('ps-sl').value);
  const entry=num($('ps-entry').value), stop=num($('ps-stop').value);
  if(entry && stop) slPips = Math.abs(entry-stop)/preset.pip;
  const riskMoney = balance*riskPct/100;
  const lots = slPips>0 ? riskMoney/(slPips*preset.valuePerLot) : 0;
  $('psResult').innerHTML =
    `Risk amount: <b>$${riskMoney.toFixed(2)}</b> (${riskPct}% of $${balance.toLocaleString()})<br>` +
    `Stop distance: <b>${slPips.toFixed(1)} pips</b><br>` +
    `Position size: <b>${lots.toFixed(2)} lots</b> (${(lots*100).toFixed(0)} micro lots)<br>` +
    `<span style="color:var(--faint);font-size:12.5px">${preset.label}. Always confirm contract size with your broker.</span>`;
}
function calcRR(){
  const dir = $('rr-dir').value==='Long' ? 1 : -1;
  const entry=num($('rr-entry').value), sl=num($('rr-sl').value), tp=num($('rr-tp').value);
  const lots=num($('rr-lots').value);
  const preset=PIP_PRESETS[$('rr-pair').value] || PIP_PRESETS.Custom;
  if(!entry || !sl){ $('rrResult').innerHTML='Enter entry and stop loss to calculate.'; return; }
  const riskPips=Math.abs(entry-sl)/preset.pip;
  const rewardPips=tp?Math.abs(tp-entry)/preset.pip:0;
  const rr=riskPips?rewardPips/riskPips:0;
  const pipValue=lots*preset.valuePerLot;
  $('rrResult').innerHTML =
    `Risk: <b>${riskPips.toFixed(1)} pips</b> · Reward: <b>${rewardPips.toFixed(1)} pips</b><br>` +
    `Reward : Risk = <b>1 : ${rr.toFixed(2)}</b>${rr>=2?' ✅ A-grade RR':rr>=1?' — acceptable':' — below 1:1, think twice'}<br>` +
    `Pip value at ${lots} lots: <b>$${pipValue.toFixed(2)}/pip</b> · ` +
    `Risk $: <b>$${(riskPips*pipValue).toFixed(2)}</b> · Reward $: <b>$${(rewardPips*pipValue).toFixed(2)}</b><br>` +
    `<span style="color:var(--faint);font-size:12.5px">${preset.label}</span>`;
}
['ps-balance','ps-risk','ps-pair','ps-sl','ps-entry','ps-stop']
  .forEach(id=>$(id).addEventListener('input', calcPositionSize));
['rr-dir','rr-pair','rr-entry','rr-sl','rr-tp','rr-lots']
  .forEach(id=>$(id).addEventListener('input', calcRR));

/* ---------- Simulators ---------- */
function renderSimOptions(){
  const type = $('simExcludeType').value;
  const values = type==='mistake'
    ? [...new Set(visibleTrades().flatMap(t=>t.mistakes||[]))]
    : [...new Set(visibleTrades().map(t=>t[type]).filter(Boolean))];
  $('simExcludeValue').innerHTML = values.length
    ? values.map(v=>`<option>${esc(v)}</option>`).join('')
    : '<option value="">— nothing to exclude —</option>';
}
$('simExcludeType').addEventListener('change', renderSimOptions);
function equityPoints(list){
  let cum=0; return [0, ...sortedTrades(list).map(t=>cum+=num(t.rr))];
}
function drawSimChart(actual, simulated){
  const {ctx,w,h} = setupCanvas($('simChart'));
  ctx.clearRect(0,0,w,h);
  const all=[...actual,...simulated];
  const min=Math.min(0,...all), max=Math.max(0,...all), span=(max-min)||1, pad=38;
  const maxLen=Math.max(actual.length, simulated.length);
  const X=i=>pad+i*(w-pad*1.4)/Math.max(1,maxLen-1);
  const Y=v=>h-30-(v-min)/span*(h-58);
  ctx.strokeStyle='rgba(255,255,255,.07)'; ctx.fillStyle='rgba(154,163,178,.85)';
  ctx.font='11px '+getComputedStyle(document.body).fontFamily;
  for(let i=0;i<=4;i++){ const v=min+span*i/4, y=Y(v);
    ctx.beginPath(); ctx.moveTo(pad,y); ctx.lineTo(w-12,y); ctx.stroke();
    ctx.fillText(v.toFixed(1)+'R',2,y+4); }
  const plot=(pts,color)=>{ ctx.beginPath(); ctx.moveTo(X(0),Y(pts[0]));
    pts.forEach((p,i)=>ctx.lineTo(X(i),Y(p)));
    ctx.strokeStyle=color; ctx.lineWidth=2.6; ctx.lineJoin='round'; ctx.stroke(); };
  plot(actual,'rgba(154,163,178,.8)');
  plot(simulated,'#d4af37');
  ctx.fillStyle='rgba(154,163,178,.95)'; ctx.fillText('— actual', pad+6, 20);
  ctx.fillStyle='#f5d67b'; ctx.fillText('— simulated', pad+76, 20);
}
$('simRunBtn').addEventListener('click', ()=>{
  const type=$('simExcludeType').value, value=$('simExcludeValue').value;
  const list=visibleTrades();
  if(!value){ toast('Nothing to simulate yet.'); return; }
  const kept = list.filter(t=> type==='mistake'
    ? !(t.mistakes||[]).includes(value) : t[type]!==value);
  const a=computeStats(list), b=computeStats(kept);
  $('simResult').innerHTML =
    `Excluding <b>${esc(value)}</b> (${list.length-kept.length} trades removed):<br>` +
    `Net R: ${fmtR(a.netR)} → <b>${fmtR(b.netR)}</b> · Win rate: ${a.winRate.toFixed(0)}% → <b>${b.winRate.toFixed(0)}%</b> · ` +
    `Profit factor: ${a.pf===Infinity?'∞':a.pf.toFixed(2)} → <b>${b.pf===Infinity?'∞':b.pf.toFixed(2)}</b><br>` +
    (b.netR>a.netR ? '✅ Cutting this improves your curve. That is a leak worth plugging.'
                   : 'This is not your leak — excluding it does not help.');
  drawSimChart(equityPoints(list), equityPoints(kept));
});
function runRiskSim(){
  const start=num($('risk-balance').value)||10000;
  const pct=num($('risk-pct').value)||1;
  let bal=start, peak=start, maxDD=0;
  for(const t of sortedTrades(visibleTrades())){
    bal += bal*(pct/100)*num(t.rr);
    peak=Math.max(peak,bal); maxDD=Math.max(maxDD,(peak-bal)/peak*100);
    if(bal<=0){ bal=0; break; }
  }
  const growth = start?((bal-start)/start*100):0;
  $('riskResult').innerHTML =
    `Start <b>$${start.toLocaleString()}</b> at ${pct}% risk/trade → ` +
    `final <b>$${bal.toLocaleString(undefined,{maximumFractionDigits:0})}</b> ` +
    `(${growth>=0?'+':''}${growth.toFixed(1)}%) · max drawdown <b>${maxDD.toFixed(1)}%</b>` +
    (bal<=0?' · ⚠️ account blown at this risk level':'');
}
$('riskRunBtn').addEventListener('click', runRiskSim);
document.querySelectorAll('[data-riskpct]').forEach(btn=>
  btn.addEventListener('click', ()=>{ $('risk-pct').value=btn.dataset.riskpct; runRiskSim(); }));
$('mcRunBtn').addEventListener('click', ()=>{
  const rs = visibleTrades().map(t=>num(t.rr));
  if(rs.length<5){ toast('Monte Carlo needs at least 5 trades.'); return; }
  const finals=[], drawdowns=[];
  for(let run=0; run<500; run++){
    const seq=[...rs];
    for(let i=seq.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [seq[i],seq[j]]=[seq[j],seq[i]]; }
    let cum=0, peak=0, dd=0;
    for(const r of seq){ cum+=r; peak=Math.max(peak,cum); dd=Math.max(dd,peak-cum); }
    finals.push(cum); drawdowns.push(dd);
  }
  finals.sort((a,b)=>a-b); drawdowns.sort((a,b)=>a-b);
  const q=(arr,p)=>arr[Math.floor(p*(arr.length-1))];
  $('mcResult').innerHTML =
    `500 shuffles of your ${rs.length} trades:<br>` +
    `Final R — worst 5%: <b>${fmtR(q(finals,.05))}</b> · median: <b>${fmtR(q(finals,.5))}</b> · best 5%: <b>${fmtR(q(finals,.95))}</b><br>` +
    `Max drawdown — median: <b>${fmtR(-q(drawdowns,.5))}</b> · worst 5%: <b>${fmtR(-q(drawdowns,.95))}</b><br>` +
    `<span style="color:var(--faint);font-size:12.5px">Same edge, different order. Size so the worst 5% drawdown cannot break you.</span>`;
  // histogram of final R
  const {ctx,w,h}=setupCanvas($('mcChart')); ctx.clearRect(0,0,w,h);
  const min=finals[0], max=finals[finals.length-1], span=(max-min)||1, bins=18;
  const counts=new Array(bins).fill(0);
  finals.forEach(v=>counts[Math.min(bins-1,Math.floor((v-min)/span*bins))]++);
  const maxN=Math.max(...counts), pad=34, slot=(w-pad*2)/bins, barW=slot*.72;
  ctx.font='11px '+getComputedStyle(document.body).fontFamily;
  counts.forEach((n,i)=>{
    const bh=(n/maxN)*(h-66), x=pad+slot*i+(slot-barW)/2, y=h-40-bh;
    const midVal=min+span*(i+.5)/bins;
    ctx.fillStyle=midVal>=0?'rgba(16,185,129,.85)':'rgba(251,77,109,.85)';
    roundRect(ctx,x,y,barW,Math.max(bh,1),4); ctx.fill();
  });
  ctx.fillStyle='rgba(154,163,178,.9)'; ctx.textAlign='center';
  ctx.fillText(fmtR(min), pad+20, h-14);
  ctx.fillText('final R distribution', w/2, h-14);
  ctx.fillText(fmtR(max), w-pad-20, h-14); ctx.textAlign='left';
});
function renderTools(){
  renderSessionClock(); calcPositionSize(); calcRR(); renderSimOptions();
}
setInterval(()=>{ if($('view-tools').classList.contains('active')) renderSessionClock(); }, 30000);

