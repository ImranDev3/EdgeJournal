/* EdgeJournal — helpers, toast, statistics */
/* ---------- Small helpers ---------- */
const $  = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const fmtR = r => (r > 0 ? '+' : '') + r.toFixed(1) + 'R';
const fmtPips = p => (p > 0 ? '+' : '') + Math.round(p) + ' pips';
const resultClass = r => r === 'Win' ? 'win' : r === 'Loss' ? 'loss' : 'be';
const sortedTrades = list => [...list].sort((a,b)=> a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
/* Multi-account: everything renders from the selected account profile */
function visibleTrades(){
  if(!settings.activeAccount || settings.activeAccount==='All Accounts') return trades;
  return trades.filter(t=>(t.account||'Personal')===settings.activeAccount);
}
function defaultAccount(){
  return (settings.activeAccount && settings.activeAccount!=='All Accounts')
    ? settings.activeAccount : (settings.accounts[0] || 'Personal');
}

let toastTimer = null;
function toast(msg, actionLabel, actionFn){
  const el = $('toast'); $('toastMsg').textContent = msg; el.classList.add('show');
  const btn = $('toastBtn');
  if(actionLabel && actionFn){
    btn.hidden = false; btn.textContent = actionLabel;
    btn.onclick = ()=>{ el.classList.remove('show'); actionFn(); };
  } else btn.hidden = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>el.classList.remove('show'), actionLabel ? 7000 : 3200);
}

/* ---------- Statistics ---------- */
function computeStats(list){
  const wins   = list.filter(t=>t.result==='Win');
  const losses = list.filter(t=>t.result==='Loss');
  const bes    = list.filter(t=>t.result==='Breakeven');
  const netR   = list.reduce((s,t)=>s+num(t.rr),0);
  const pips   = list.reduce((s,t)=>s+num(t.pips),0);
  const grossWin  = wins.reduce((s,t)=>s+Math.abs(num(t.rr)),0);
  const grossLoss = losses.reduce((s,t)=>s+Math.abs(num(t.rr)),0);
  const decided = wins.length + losses.length;
  const winRate = decided ? wins.length/decided*100 : 0;
  const pf = grossLoss > 0 ? grossWin/grossLoss : (grossWin > 0 ? Infinity : 0);
  const avgRR = list.length ? netR/list.length : 0;
  const expectancy = list.length ? netR/list.length : 0;
  const best  = list.length ? [...list].sort((a,b)=>num(b.rr)-num(a.rr))[0] : null;
  const worst = list.length ? [...list].sort((a,b)=>num(a.rr)-num(b.rr))[0] : null;
  // Current streak from the most recent decided trades
  let streak = 0, streakType = '';
  for(const t of sortedTrades(list).reverse()){
    if(t.result==='Breakeven') continue;
    if(!streakType){ streakType = t.result; streak = 1; }
    else if(t.result === streakType) streak++;
    else break;
  }
  return { total:list.length, wins:wins.length, losses:losses.length, bes:bes.length,
           netR, pips, winRate, pf, avgRR, expectancy, best, worst, streak, streakType };
}

