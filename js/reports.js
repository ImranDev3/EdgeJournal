/* EdgeJournal — history reports + Edge Finder */
/* ---------- Reports + Edge Finder ---------- */
function reportRange(){
  const period = $('reportPeriod').value;
  const now = new Date(); const iso = d=>d.toISOString().slice(0,10);
  if(period==='week'){ const d=new Date(now); d.setDate(d.getDate()-((d.getDay()+6)%7));
    return {from:iso(d), to:iso(now), label:'This Week'}; }
  if(period==='month') return {from:iso(new Date(now.getFullYear(),now.getMonth(),1)), to:iso(now),
    label:now.toLocaleDateString('en-GB',{month:'long',year:'numeric'})};
  if(period==='30d'){ const d=new Date(now); d.setDate(d.getDate()-29);
    return {from:iso(d), to:iso(now), label:'Last 30 Days'}; }
  if(period==='custom') return {from:$('reportFrom').value||'0000-01-01',
    to:$('reportTo').value||'9999-12-31', label:'Custom Range'};
  return {from:'0000-01-01', to:'9999-12-31', label:'All Time'};
}
function groupStats(list, keyFn){
  const groups={};
  for(const t of list){ const k=keyFn(t)||'—'; (groups[k]=groups[k]||[]).push(t); }
  return Object.entries(groups).map(([key,l])=>({key,...computeStats(l)}))
    .sort((a,b)=>b.netR-a.netR);
}
function buildReport(){
  const {from,to,label} = reportRange();
  const list = visibleTrades().filter(t=>t.date>=from && t.date<=to);
  const s = computeStats(list); const a = advancedStats(list);
  const days = dailyR(list);
  const bestDay = [...days].sort((x,y)=>y.r-x.r)[0];
  const worstDay = [...days].sort((x,y)=>x.r-y.r)[0];
  const byPair = groupStats(list,t=>t.pair), bySession = groupStats(list,t=>t.session);
  const byEmotion = groupStats(list,t=>t.emotion), bySetup = groupStats(list,t=>t.setup);
  const byWeekday = groupStats(list,t=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
    [new Date(t.date+'T12:00:00').getDay()]);
  const mistakeGroups = {};
  for(const t of list) for(const m of t.mistakes||[]) (mistakeGroups[m]=mistakeGroups[m]||[]).push(t);
  const mistakes = Object.entries(mistakeGroups)
    .map(([key,l])=>({key,...computeStats(l)})).sort((x,y)=>x.netR-y.netR);
  const losses = list.filter(t=>t.result==='Loss');
  const largestLoss = losses.length ? Math.min(...losses.map(t=>num(t.rr))) : 0;
  const avgWin = s.wins ? list.filter(t=>t.result==='Win').reduce((x,t)=>x+num(t.rr),0)/s.wins : 0;
  const avgLoss = s.losses ? losses.reduce((x,t)=>x+num(t.rr),0)/s.losses : 0;
  // Loss clustering: losses that immediately followed a loss
  const ordered = sortedTrades(list); let clustered=0;
  ordered.forEach((t,i)=>{ if(t.result==='Loss' && i>0 && ordered[i-1].result==='Loss') clustered++; });
  const consistency = days.length
    ? Math.max(0, Math.min(100, 100 - (days.filter(d=>d.r<0).length/days.length)*100)) : 0;
  // Edge Finder: top leaks + strengths (min 2 trades per group)
  const eligible = rows => rows.filter(r=>r.total>=2);
  const leakPool = [
    ...eligible(bySession).map(r=>({...r,dim:'session'})),
    ...eligible(byEmotion).map(r=>({...r,dim:'emotion'})),
    ...eligible(bySetup).map(r=>({...r,dim:'setup'})),
    ...eligible(byPair).map(r=>({...r,dim:'pair'})),
    ...mistakes.map(r=>({...r,dim:'mistake'}))
  ].sort((x,y)=>x.netR-y.netR);
  const leaks = leakPool.filter(r=>r.netR<0).slice(0,3);
  const strengths = [...leakPool].reverse().filter(r=>r.netR>0).slice(0,3);
  // Plain-English insights
  const insights = [];
  if(bySession.length && bySession[0].netR>0)
    insights.push(`${bySession[0].key} session is your most profitable (${fmtR(bySession[0].netR)}, ${bySession[0].winRate.toFixed(0)}% win rate). Protect that window.`);
  const worstSession = bySession[bySession.length-1];
  if(worstSession && worstSession.netR<0 && bySession.length>1)
    insights.push(`${worstSession.key} session is costing you ${fmtR(worstSession.netR)}. Consider sitting it out or halving size there.`);
  if(mistakes.length && mistakes[0].netR<0)
    insights.push(`Your costliest mistake is “${mistakes[0].key}” — ${fmtR(mistakes[0].netR)} across ${mistakes[0].total} trades. Fixing only this changes your curve.`);
  if(clustered>=2)
    insights.push(`Losses cluster: ${clustered} losses came immediately after another loss. A hard stop after 2 consecutive losses would help.`);
  if(byEmotion.length){
    const calmRow = byEmotion.find(r=>['Calm','Patient','Focused'].includes(r.key));
    const hotRow = byEmotion.filter(r=>['FOMO','Frustrated','Revenge','Anxious'].includes(r.key))
      .sort((x,y)=>x.netR-y.netR)[0];
    if(calmRow && hotRow && hotRow.netR<0)
      insights.push(`Calm trading pays (${fmtR(calmRow.netR)} when ${calmRow.key.toLowerCase()}); emotional trading charges (${fmtR(hotRow.netR)} when ${hotRow.key.toLowerCase()}).`);
  }
  if(a.avgScore>=70) insights.push(`Process quality is strong — average review score ${a.avgScore.toFixed(0)}/100. Keep doing exactly this.`);
  else if(list.length) insights.push(`Average review score is ${a.avgScore.toFixed(0)}/100. Checklist + plan-followed fields are the fastest way to raise it.`);
  if(s.winRate<45 && s.pf>=1.5)
    insights.push(`Low win rate (${s.winRate.toFixed(0)}%) but profit factor ${s.pf.toFixed(2)} — your winners are much bigger than your losers. That is a healthy profile; do not chase win rate.`);
  return { label, from, to, list, s, a, bestDay, worstDay, byPair, bySession, byEmotion,
           byWeekday, mistakes, largestLoss, avgWin, avgLoss, clustered, consistency,
           leaks, strengths, insights:insights.slice(0,5) };
}
function reportHTML(r){
  const card = (label,value,hint)=>`<div class="glass stat"><div class="glow"></div>
    <div class="label">${label}</div><div class="value" style="font-size:27px">${esc(value)}</div>
    <div class="hint">${esc(hint)}</div></div>`;
  const table = (title,rows)=> rows.length ? `
    <div class="glass"><div class="card-head"><div><div class="section-title">${title}</div></div></div>
    ${rows.map(x=>`<div class="bar-row">
      <div><b>${esc(x.key)}</b><br><span style="color:var(--faint);font-size:12px">${x.total} trades</span></div>
      <div class="bar-track"><div class="bar-fill ${x.winRate<50?'bad':''}" style="width:${x.winRate.toFixed(0)}%"></div></div>
      <div class="bar-val">${x.winRate.toFixed(0)}% win<br><b class="${x.netR>=0?'pos':'neg'}">${fmtR(x.netR)}</b></div>
    </div>`).join('')}</div>` : '';
  if(!r.list.length)
    return `<div class="empty-state glass"><div class="big">📄</div><h3>No trades in this period</h3>
      <p>Add or import trades, then generate the report again.</p></div>`;
  return `
  <div class="glass hero" style="margin-bottom:20px">
    <div class="label">EdgeJournal Report · ${esc(r.label)} · ${esc(settings.activeAccount)}</div>
    <div class="big">${fmtR(r.s.netR)}</div>
    <p>${r.s.total} trades · ${r.s.wins} wins · ${r.s.losses} losses · ${r.s.bes} breakeven ·
       ${fmtPips(r.s.pips)} · generated ${new Date().toLocaleDateString('en-GB')}</p>
  </div>
  <div class="grid report-grid">
    ${card('Win Rate', r.s.winRate.toFixed(1)+'%','of decided trades')}
    ${card('Profit Factor', r.s.pf===Infinity?'∞':r.s.pf.toFixed(2),'gross win ÷ gross loss')}
    ${card('Expectancy', fmtR(r.s.expectancy),'average R per trade')}
    ${card('Avg Review Score', r.a.avgScore.toFixed(0)+' / 100','process quality')}
    ${card('Best Day', r.bestDay?fmtR(r.bestDay.r):'—', r.bestDay?r.bestDay.date:'—')}
    ${card('Worst Day', r.worstDay?fmtR(r.worstDay.r):'—', r.worstDay?r.worstDay.date:'—')}
    ${card('Max Drawdown', fmtR(-r.a.maxDD),'peak to trough')}
    ${card('Consistency', r.consistency.toFixed(0)+'%','green trading days')}
    ${card('Avg Win / Avg Loss', fmtR(r.avgWin)+' / '+fmtR(r.avgLoss),'reward profile')}
    ${card('Largest Loss', fmtR(r.largestLoss),'single worst trade')}
    ${card('Sharpe / Sortino', r.a.sharpe.toFixed(2)+' / '+r.a.sortino.toFixed(2),'risk-adjusted return')}
    ${card('Recovery Factor', r.a.recovery.toFixed(2),'net R ÷ max drawdown')}
  </div>
  <div class="glass" style="margin-top:20px">
    <div class="card-head"><div><div class="section-title">🔎 Edge Finder — Weekly Scan</div>
    <div class="section-sub">Your biggest leaks and strengths, found automatically from your history</div></div></div>
    <div class="grid analytics-grid">
      <div><b class="neg">Top Leaks</b>
        ${r.leaks.length ? r.leaks.map(x=>`<div class="insight" style="border-color:var(--red)">
          <b>${esc(x.key)}</b> (${esc(x.dim)}) — ${fmtR(x.netR)} over ${x.total} trades, ${x.winRate.toFixed(0)}% win rate.</div>`).join('')
          : '<p style="color:var(--muted);margin-top:10px">No clear leaks found. Keep going.</p>'}
      </div>
      <div><b class="pos">Top Strengths</b>
        ${r.strengths.length ? r.strengths.map(x=>`<div class="insight" style="border-color:var(--emerald)">
          <b>${esc(x.key)}</b> (${esc(x.dim)}) — ${fmtR(x.netR)} over ${x.total} trades, ${x.winRate.toFixed(0)}% win rate.</div>`).join('')
          : '<p style="color:var(--muted);margin-top:10px">No clear strengths yet — more data will reveal them.</p>'}
      </div>
    </div>
  </div>
  <div class="glass" style="margin-top:20px">
    <div class="card-head"><div><div class="section-title">💡 Insights</div>
    <div class="section-sub">What your history is telling you</div></div></div>
    ${r.insights.length ? r.insights.map(i=>`<div class="insight">${esc(i)}</div>`).join('')
      : '<p style="color:var(--muted)">Journal more trades and insights will appear here.</p>'}
  </div>
  <div class="grid analytics-grid" style="margin-top:20px">
    ${table('By Session', r.bySession)}
    ${table('By Pair', r.byPair)}
    ${table('By Emotion', r.byEmotion)}
    ${table('By Weekday', r.byWeekday)}
  </div>`;
}
function renderReport(){ $('reportBody').innerHTML = reportHTML(buildReport()); }
$('genReportBtn').addEventListener('click', renderReport);
$('reportPeriod').addEventListener('change', renderReport);
$('printReportBtn').addEventListener('click', ()=>{ renderReport(); window.print(); });
$('downloadReportBtn').addEventListener('click', ()=>{
  const r = buildReport();
  const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>EdgeJournal Report — ' +
    esc(r.label) + '</title><style>body{font-family:system-ui,sans-serif;background:#ffffff;color:#0b1f4d;' +
    'max-width:980px;margin:0 auto;padding:32px 20px}.glass{background:#ffffff;' +
    'border:1px solid rgba(24,73,204,.25);border-radius:18px;padding:24px;margin-bottom:18px}' +
    '.grid{display:grid;gap:16px}.report-grid{grid-template-columns:repeat(4,1fr)}' +
    '.analytics-grid{grid-template-columns:1fr 1fr}.label{font-size:11px;letter-spacing:2px;' +
    'text-transform:uppercase;color:#5b6b8c}.value{font-size:27px;font-weight:800;margin:6px 0}' +
    '.hint,.section-sub{color:#5b6b8c;font-size:13px}.hero .big{font-size:48px;font-weight:820;color:#1849cc}' +
    '.insight{border-left:3px solid #1849cc;padding:10px 14px;margin:10px 0;background:rgba(24,73,204,.04)}' +
    '.bar-row{display:grid;grid-template-columns:120px 1fr 110px;gap:12px;padding:8px 0;align-items:center}' +
    '.bar-track{height:9px;background:rgba(24,73,204,.12);border-radius:99px}' +
    '.bar-fill{height:100%;background:linear-gradient(90deg,#1849cc,#38bdf8);border-radius:99px}.bar-fill.bad{background:#e11d48}' +
    '.pos{color:#0f766e}.neg{color:#e11d48}.section-title{font-size:18px;font-weight:700}' +
    '@media(max-width:700px){.report-grid,.analytics-grid{grid-template-columns:1fr 1fr}}</style></head><body>' +
    reportHTML(r) + '<p style="color:#8494b3;font-size:13px">Generated by EdgeJournal — free &amp; open source.</p></body></html>';
  download('edgejournal-report.html', html, 'text/html');
  toast('Report downloaded.');
});

