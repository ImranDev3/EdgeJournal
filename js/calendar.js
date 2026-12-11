/* EdgeJournal — trading calendar + daily notes */
/* ---------- Calendar ---------- */
function renderCalendar(){
  const year = calCursor.getFullYear(), month = calCursor.getMonth();
  const monthName = calCursor.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  $('calTitle').textContent = monthName;
  const monthTrades = visibleTrades().filter(t=>{
    const d = new Date(t.date+'T12:00:00');
    return d.getFullYear()===year && d.getMonth()===month;
  });
  const s = computeStats(monthTrades);
  const boxes = [
    ['Trades This Month', s.total, `${s.wins}W · ${s.losses}L · ${s.bes}BE`],
    ['Win Rate', s.total?s.winRate.toFixed(1)+'%':'—', 'of decided trades'],
    ['Net R', fmtR(s.netR), 'monthly total'],
    ['Total Pips', fmtPips(s.pips), 'monthly total']
  ];
  $('monthBoxes').innerHTML = boxes.map(([label,value,hint])=>`
    <div class="glass stat"><div class="glow"></div>
      <div class="label">${label}</div><div class="value">${esc(value)}</div>
      <div class="hint">${esc(hint)}</div></div>`).join('');

  const firstDay = new Date(year,month,1);
  const startOffset = (firstDay.getDay()+6)%7; // Monday-first grid
  const daysInMonth = new Date(year,month+1,0).getDate();
  const todayStr = new Date().toISOString().slice(0,10);
  let html = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
    .map(d=>`<div class="cal-dow">${d}</div>`).join('');
  for(let i=0;i<startOffset;i++) html += '<div class="cal-day empty"></div>';
  for(let day=1; day<=daysInMonth; day++){
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const dayTrades = monthTrades.filter(t=>t.date===dateStr);
    const hasNote = settings.dailyNotes && settings.dailyNotes[dateStr] &&
      (settings.dailyNotes[dateStr].plan || settings.dailyNotes[dateStr].review);
    const dayNet = dayTrades.reduce((sum,t)=>sum+num(t.rr),0);
    const intensity = dayTrades.length ? Math.min(.30, .08+Math.abs(dayNet)/6*.22) : 0;
    const tint = dayTrades.length
      ? `background:rgba(${dayNet>0?'16,185,129':dayNet<0?'251,77,109':'245,181,68'},${intensity})` : '';
    html += `<div class="cal-day ${dateStr===todayStr?'today':''}" style="${tint}" data-day="${dateStr}">
      <div class="dnum" data-note-day="${dateStr}" title="Open day">${day}${hasNote?' <span style="color:var(--gold)">●</span>':''}
      ${dayTrades.length?`<span class="day-net ${dayNet>=0?'pos':'neg'}">${fmtR(dayNet)}</span>`:''}</div>
      ${dayTrades.map(t=>`
        <button class="cal-chip ${resultClass(t.result)}" data-open="${esc(t.id)}"
          title="${esc(t.pair)} ${esc(t.direction)} — click for details">
          <b>${esc(t.pair)}</b><span class="rr">${fmtR(num(t.rr))}</span><br>
          ${esc(t.direction)} · ${fmtPips(num(t.pips))}
        </button>`).join('')}
    </div>`;
  }
  $('calGrid').innerHTML = html;
  bindOpenCards($('calGrid'));
  $('calGrid').querySelectorAll('[data-day]').forEach(el=>
    el.addEventListener('click', e=>{
      if(e.target.closest('[data-open]')) return;
      openDayDetail(el.dataset.day);
    }));
}


/* Day detail: that day's trades + daily journal note */
function openDayDetail(dateStr){
  $('noteDate').value = dateStr; loadDailyNote();
  const dayTrades = visibleTrades().filter(t=>t.date===dateStr);
  const s = computeStats(dayTrades);
  const note = (settings.dailyNotes||{})[dateStr] || {};
  const box = $('dayDetail');
  box.hidden = false;
  box.innerHTML = `
    <div class="card-head"><div>
      <div class="section-title">${esc(dateStr)} — Day Detail</div>
      <div class="section-sub">${dayTrades.length} trades · net <b class="${s.netR>=0?'pos':'neg'}">${fmtR(s.netR)}</b>
        · ${fmtPips(s.pips)}${note.mood?` · mood ${esc(note.mood)}/5`:''}</div></div>
      <button class="btn btn-sm" id="dayDetailClose">Close</button></div>
    ${dayTrades.length ? dayTrades.map(t=>`
      <div class="insight" data-open="${esc(t.id)}" style="cursor:pointer">
        <b>${esc(t.pair)}</b> ${esc(t.direction)} · ${esc(t.session)} · ${esc(t.timeframe)} —
        <b class="${num(t.rr)>=0?'pos':'neg'}">${fmtR(num(t.rr))}</b> · ${fmtPips(num(t.pips))}
        ${t.emotion?` · ${esc(t.emotion)}`:''}${t.setup?` · ${esc(t.setup)}`:''}
        ${t.notes?`<br><span style="color:var(--muted)">${esc(t.notes)}</span>`:''}
      </div>`).join('')
      : '<p style="color:var(--muted)">No trades this day. Rest is also a position.</p>'}
    ${note.plan?`<div class="insight"><b>Pre-market plan:</b> ${esc(note.plan)}</div>`:''}
    ${note.review?`<div class="insight"><b>Post-market review:</b> ${esc(note.review)}</div>`:''}
    <p style="color:var(--faint);font-size:12.5px;margin-top:10px">Edit this day's note in the Daily Journal Note panel below.</p>`;
  bindOpenCards(box);
  $('dayDetailClose').addEventListener('click', ()=>{ box.hidden = true; });
  box.scrollIntoView({behavior:'smooth', block:'nearest'});
}
