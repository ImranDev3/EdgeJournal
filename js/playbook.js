/* EdgeJournal — strategies, auto-tag rules, prop firm tracker */
/* ---------- Playbook: strategies + tag rules ---------- */
function renderPlaybook(){
  const list = visibleTrades();
  $('strategyList').innerHTML = settings.strategies.length
    ? settings.strategies.map((st,i)=>{
        const mine = list.filter(t=>t.strategy===st.name);
        const s = computeStats(mine);
        const adhered = mine.filter(t=>t.planFollowed==='Yes').length;
        const adherence = mine.length ? Math.round(adhered/mine.length*100) : 0;
        return `<div class="insight">
          <b>${esc(st.name)}</b> — ${mine.length} trades · ${mine.length?s.winRate.toFixed(0):0}% win ·
          <b class="${s.netR>=0?'pos':'neg'}">${fmtR(s.netR)}</b> ·
          PF ${s.pf===Infinity?'∞':s.pf.toFixed(2)} · adherence ${adherence}%
          <button class="btn btn-sm btn-danger" style="float:right" data-del-strat="${i}">Delete</button>
          ${st.criteria?`<br><span style="color:var(--muted);font-size:13px">Criteria: ${esc(st.criteria)}</span>`:''}
          ${st.rules?`<br><span style="color:var(--muted);font-size:13px">${esc(st.rules)}</span>`:''}
        </div>`; }).join('')
    : '<p style="color:var(--muted)">No strategies yet. Add your first playbook below, then link trades to it in the trade form.</p>';
  $('strategyList').querySelectorAll('[data-del-strat]').forEach(btn=>
    btn.addEventListener('click', ()=>{
      settings.strategies.splice(+btn.dataset.delStrat,1);
      saveSettings(); renderPlaybook(); toast('Strategy deleted.');
    }));
  $('tagRuleList').innerHTML = (settings.tagRules||[]).length
    ? settings.tagRules.map((r,i)=>`<div class="insight"><b>${esc(r.tag)}</b>
        <span style="color:var(--muted)">when ${[r.pair&&'pair='+r.pair, r.session&&'session='+r.session,
          r.result&&'result='+r.result, r.minRR!==''&&r.minRR!=null&&'RR ≥ '+r.minRR]
          .filter(Boolean).join(', ') || 'any trade'}</span>
        <button class="btn btn-sm btn-danger" style="float:right" data-del-rule="${i}">Delete</button></div>`).join('')
    : '<p style="color:var(--muted)">No custom rules yet. Example: tag “Gold London” when pair = XAUUSD and session = London.</p>';
  $('tagRuleList').querySelectorAll('[data-del-rule]').forEach(btn=>
    btn.addEventListener('click', ()=>{
      settings.tagRules.splice(+btn.dataset.delRule,1);
      saveSettings(); renderPlaybook(); toast('Rule deleted.');
    }));
}
$('addStrategyBtn').addEventListener('click', ()=>{
  const name=$('strat-name').value.trim();
  if(!name){ toast('Give the strategy a name first.'); return; }
  settings.strategies.push({ name, criteria:$('strat-criteria').value.trim(), rules:$('strat-rules').value.trim() });
  saveSettings();
  $('strat-name').value=''; $('strat-criteria').value=''; $('strat-rules').value='';
  renderPlaybook(); toast('Strategy added to your playbook.');
});
$('addRuleBtn').addEventListener('click', ()=>{
  const tag=$('rule-tag').value.trim();
  if(!tag){ toast('Give the tag a name first.'); return; }
  settings.tagRules.push({ tag, pair:$('rule-pair').value.trim().toUpperCase(),
    session:$('rule-session').value, result:$('rule-result').value, minRR:$('rule-minrr').value });
  saveSettings();
  $('rule-tag').value=''; $('rule-pair').value=''; $('rule-minrr').value='';
  renderPlaybook(); toast('Auto-tag rule added — applies to new and imported trades.');
});

/* ---------- Prop firm rule tracker ---------- */
function tradeMoney(t, cfg){
  if(t.profit!=='' && t.profit!=null && Number.isFinite(parseFloat(t.profit)))
    return parseFloat(t.profit) - num(t.fees);
  return num(t.rr) * cfg.balance * (num(cfg.risk)||1)/100 - num(t.fees);
}
function renderPropTracker(){
  const account = $('prop-account').value || defaultAccount();
  const cfg = settings.propRules[account];
  const box = $('propStatus');
  if(!cfg){
    box.innerHTML = '<p style="color:var(--muted)">No rules saved for <b>'+esc(account)+
      '</b> yet. Set your challenge rules above and save — progress will track live from this account\'s trades.</p>';
    return;
  }
  // refill form from saved config
  $('prop-balance').value=cfg.balance; $('prop-target').value=cfg.target;
  $('prop-daily').value=cfg.daily; $('prop-dd').value=cfg.dd;
  $('prop-ddtype').value=cfg.ddType; $('prop-consistency').value=cfg.consistency;
  $('prop-mindays').value=cfg.minDays; $('prop-risk').value=cfg.risk;
  const mine = sortedTrades(trades.filter(t=>(t.account||'Personal')===account));
  const balance0=num(cfg.balance);
  let equity=balance0, peak=balance0, maxDDpct=0;
  const byDay={};
  for(const t of mine){
    const m=tradeMoney(t,cfg); equity+=m; peak=Math.max(peak,equity);
    const floor = cfg.ddType==='trailing' ? peak*(1-num(cfg.dd)/100) : balance0*(1-num(cfg.dd)/100);
    maxDDpct=Math.max(maxDDpct,(peak-equity)/balance0*100);
    byDay[t.date]=(byDay[t.date]||0)+m;
    var lastFloor=floor;
  }
  const profit=equity-balance0, profitPct=balance0?profit/balance0*100:0;
  const targetMoney=balance0*num(cfg.target)/100;
  const today=new Date().toISOString().slice(0,10);
  const todayMoney=byDay[today]||0;
  const dailyLimit=balance0*num(cfg.daily)/100;
  const bestDay=Math.max(0,...Object.values(byDay));
  const consistencyPct=profit>0?bestDay/profit*100:0;
  const tradingDays=Object.keys(byDay).length;
  const bar=(label,pct,text,danger)=>{
    const clamped=Math.max(0,Math.min(100,pct));
    return `<div style="margin:14px 0">
      <div style="display:flex;justify-content:space-between;font-size:14px">
        <span>${label}</span><b class="${danger?'neg':'pos'}">${text}</b></div>
      <div class="bar-track" style="height:13px;margin-top:6px">
        <div class="bar-fill ${danger?'bad':''}" style="width:${clamped}%"></div></div></div>`;
  };
  const warnings=[];
  if(todayMoney<=-dailyLimit) warnings.push('⛔ Daily loss limit breached today.');
  else if(todayMoney<=-dailyLimit*0.7) warnings.push('⚠️ Close to daily loss limit today — one more loss could breach it.');
  if(equity<=(lastFloor??balance0*(1-num(cfg.dd)/100))) warnings.push('⛔ Max drawdown breached.');
  else if(maxDDpct>=num(cfg.dd)*0.75) warnings.push('⚠️ Drawdown is within 25% of the max limit.');
  if(profit>0 && consistencyPct>num(cfg.consistency))
    warnings.push(`⚠️ Consistency: best day is ${consistencyPct.toFixed(0)}% of total profit (limit ${cfg.consistency}%). More even days needed.`);
  box.innerHTML =
    `<p style="font-size:15px">Account <b>${esc(account)}</b> · equity <b>$${equity.toLocaleString(undefined,{maximumFractionDigits:0})}</b>
     · profit <b class="${profit>=0?'pos':'neg'}">${profit>=0?'+':''}$${profit.toLocaleString(undefined,{maximumFractionDigits:0})}
     (${profitPct>=0?'+':''}${profitPct.toFixed(2)}%)</b> · ${mine.length} trades</p>` +
    bar('Profit target', targetMoney?profit/targetMoney*100:0,
        `$${profit.toFixed(0)} / $${targetMoney.toFixed(0)} (${cfg.target}%)`, profit<0) +
    bar('Daily loss used today', dailyLimit?Math.max(0,-todayMoney)/dailyLimit*100:0,
        `$${todayMoney.toFixed(0)} today / -$${dailyLimit.toFixed(0)} limit`, todayMoney<=-dailyLimit*0.7) +
    bar('Max drawdown used', num(cfg.dd)?maxDDpct/num(cfg.dd)*100:0,
        `${maxDDpct.toFixed(2)}% / ${cfg.dd}% (${cfg.ddType})`, maxDDpct>=num(cfg.dd)*0.75) +
    bar('Consistency (best day share)', num(cfg.consistency)?consistencyPct/num(cfg.consistency)*100:0,
        `${consistencyPct.toFixed(0)}% / ${cfg.consistency}% max`, profit>0&&consistencyPct>num(cfg.consistency)) +
    bar('Minimum trading days', num(cfg.minDays)?tradingDays/num(cfg.minDays)*100:100,
        `${tradingDays} / ${cfg.minDays} days`, false) +
    (warnings.length?warnings.map(w=>`<div class="banner danger show" style="margin:12px 0 0">${w}</div>`).join('')
      : '<p class="pos" style="margin-top:12px;font-weight:650">✅ All rules currently respected.</p>');
}
$('savePropBtn').addEventListener('click', ()=>{
  const account=$('prop-account').value || defaultAccount();
  settings.propRules[account]={
    balance:num($('prop-balance').value), target:num($('prop-target').value),
    daily:num($('prop-daily').value), dd:num($('prop-dd').value),
    ddType:$('prop-ddtype').value, consistency:num($('prop-consistency').value),
    minDays:num($('prop-mindays').value), risk:num($('prop-risk').value)
  };
  saveSettings(); renderPropTracker();
  toast('Prop firm rules saved for '+account+'.');
});
$('prop-account').addEventListener('change', renderPropTracker);

