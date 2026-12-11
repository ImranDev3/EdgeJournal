/* EdgeJournal — trades table, trade form, detail, export */
/* ---------- Trades table ---------- */
function renderTrades(){
  const list = filteredTrades();
  $('tradesCount').textContent = `${list.length} of ${visibleTrades().length} trades shown (${settings.activeAccount})`;
  $('tradesEmpty').hidden = list.length > 0;
  $('tradesBody').innerHTML = list.map(t=>`
    <tr data-open="${esc(t.id)}">
      <td>${esc(t.date)}</td><td><b>${esc(t.pair)}</b></td>
      <td class="${t.direction==='Long'?'dir-long':'dir-short'}">${esc(t.direction)}</td>
      <td>${esc(t.session)}</td><td>${esc(t.timeframe)}</td>
      <td>${esc(t.entry ?? '')}</td><td>${esc(t.exit ?? '')}</td>
      <td class="${num(t.rr)>=0?'pos':'neg'}"><b>${fmtR(num(t.rr))}</b></td>
      <td class="${num(t.pips)>=0?'pos':'neg'}">${fmtPips(num(t.pips))}</td>
      <td>${esc(t.result)}</td><td>${esc(t.emotion || '')}</td>
      <td><button class="btn btn-sm" data-edit="${esc(t.id)}">Edit</button></td>
    </tr>`).join('');
  bindOpenCards($('tradesBody'));
  $('tradesBody').querySelectorAll('[data-edit]').forEach(btn=>{
    btn.addEventListener('click', e=>{ e.stopPropagation(); openForm(btn.dataset.edit); });
  });
}
function bindOpenCards(root){
  root.querySelectorAll('[data-open]').forEach(el=>{
    el.addEventListener('click', ()=>openDetail(el.dataset.open));
    el.addEventListener('keydown', e=>{ if(e.key==='Enter') openDetail(el.dataset.open); });
  });
}


/* ---------- Add / edit trade form ---------- */
let uploadedImageData = '';
$('f-imageFile').addEventListener('change', e=>{
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{ uploadedImageData = reader.result; toast('Chart image attached.'); };
  reader.readAsDataURL(file);
});
function openForm(id){
  const form = $('tradeForm'); form.reset(); uploadedImageData = '';
  applySettingsToForm();
  const t = id ? trades.find(x=>x.id===id) : null;
  $('formTitle').textContent = t ? 'Edit Trade' : 'Add Trade';
  $('f-id').value = t ? t.id : '';
  $('f-pair').value = t ? t.pair : '';
  $('f-direction').value = t ? t.direction : 'Long';
  $('f-date').value = t ? t.date : new Date().toISOString().slice(0,10);
  $('f-session').value = t ? t.session : 'New York';
  $('f-timeframe').value = t ? t.timeframe : '1H';
  $('f-result').value = t ? t.result : '';
  $('f-entry').value = t?.entry ?? ''; $('f-exit').value = t?.exit ?? '';
  $('f-sl').value = t?.sl ?? '';       $('f-tp').value = t?.tp ?? '';
  $('f-rr').value = t?.rr ?? '';       $('f-pips').value = t?.pips ?? '';
  if(t?.emotion && ![...$('f-emotion').options].some(o=>o.value===t.emotion)){
    $('f-emotion').insertAdjacentHTML('beforeend', `<option>${esc(t.emotion)}</option>`);
  }
  $('f-emotion').value = t?.emotion || settings.emotions[0] || 'Calm';
  $('f-setup').value = t?.setup || '';
  $('f-image').value = t && t.image && !t.image.startsWith('data:') ? t.image : '';
  if(t?.image?.startsWith('data:')) uploadedImageData = t.image;
  $('f-notes').value = t?.notes || '';
  $('f-account').innerHTML = settings.accounts.map(a=>`<option>${esc(a)}</option>`).join('');
  $('f-account').value = t?.account || defaultAccount();
  $('f-strategy').innerHTML = '<option value="">— none —</option>' +
    settings.strategies.map(st=>`<option ${t?.strategy===st.name?'selected':''}>${esc(st.name)}</option>`).join('');
  $('f-time').value = t?.time || '';
  $('f-profit').value = t?.profit ?? ''; $('f-fees').value = t?.fees ?? '';
  $('f-plan').value = t?.planFollowed || '';
  $('f-mae').value = t?.mae ?? ''; $('f-mfe').value = t?.mfe ?? '';
  $('f-partials').value = t?.partials || '';
  const myMistakes = t?.mistakes || [];
  $('f-mistakes').innerHTML = MISTAKE_LIBRARY.map(m=>
    `<label class="tag" style="cursor:pointer;display:inline-flex;gap:6px;align-items:center;padding:6px 11px">
       <input type="checkbox" data-mistake="${esc(m)}" ${myMistakes.includes(m)?'checked':''} style="accent-color:var(--gold)">${esc(m)}</label>`).join('');
  renderFormChecklist(t);
  $('formOverlay').classList.add('open');
  $('f-pair').focus();
}
$('addTradeBtn').addEventListener('click', ()=>openForm(null));

/* Auto-calculate achieved R from prices when RR is left blank.
   Uses exit vs entry over entry vs stop; falls back to planned
   reward:risk from take-profit, signed by the pips result. */
function autoRR({direction, entry, exit, sl, tp, pips}){
  const dir = direction==='Long' ? 1 : -1;
  if(entry && sl && exit && entry!==sl) return +(((exit-entry)*dir)/Math.abs(entry-sl)).toFixed(2);
  if(entry && sl && tp && entry!==sl){
    const planned = Math.abs(tp-entry)/Math.abs(entry-sl);
    return +(pips < 0 ? -Math.min(planned,1) : planned).toFixed(2);
  }
  return pips > 0 ? 1 : pips < 0 ? -1 : 0;
}
$('tradeForm').addEventListener('submit', e=>{
  e.preventDefault();
  const id = $('f-id').value;
  const existing = id ? trades.find(t=>t.id===id) : null;
  const pips = num($('f-pips').value);
  const entry = $('f-entry').value, exit = $('f-exit').value;
  const sl = $('f-sl').value, tp = $('f-tp').value;
  const direction = $('f-direction').value;
  let result = $('f-result').value;
  if(!result) result = pips > 0 ? 'Win' : pips < 0 ? 'Loss' : 'Breakeven';
  const rrRaw = $('f-rr').value;
  const rr = rrRaw !== '' ? num(rrRaw)
    : autoRR({direction, entry:num(entry), exit:num(exit), sl:num(sl), tp:num(tp), pips});
  const trade = {
    id: existing ? existing.id : 't-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
    pair: $('f-pair').value.trim().toUpperCase(),
    direction,
    date: $('f-date').value,
    session: $('f-session').value,
    timeframe: $('f-timeframe').value,
    entry, exit, sl, tp, rr, pips, result,
    emotion: $('f-emotion').value,
    setup: $('f-setup').value.trim(),
    notes: $('f-notes').value.trim(),
    image: uploadedImageData || $('f-image').value.trim(),
    source: existing?.source || 'Manual',
    account: $('f-account').value || defaultAccount(),
    strategy: $('f-strategy').value,
    time: $('f-time').value,
    profit: $('f-profit').value, fees: $('f-fees').value,
    planFollowed: $('f-plan').value,
    mae: $('f-mae').value, mfe: $('f-mfe').value,
    partials: $('f-partials').value.trim(),
    mistakes: [...document.querySelectorAll('[data-mistake]:checked')].map(c=>c.dataset.mistake),
    checklistDone: [...document.querySelectorAll('[data-check]')].filter(c=>c.checked).length,
    checklistTotal: document.querySelectorAll('[data-check]').length,
    tags: existing?.tags || []
  };
  if(settings.checklistEnabled && trade.checklistTotal && trade.checklistDone < trade.checklistTotal){
    if(!confirm(`Checklist is ${trade.checklistDone}/${trade.checklistTotal} complete. Save anyway?`)) return;
  }
  trade.tags = applyAutoTags(trade, existing ? trades.filter(x=>x.id!==id) : trades);
  trade.updatedAt = new Date().toISOString();
  if(existing) trades = trades.map(t=>t.id===id ? trade : t);
  else trades.push(trade);
  saveTrades(); renderAll();
  $('formOverlay').classList.remove('open');
  toast(existing ? 'Trade updated.' : 'Trade added to your journal.');
});

/* ---------- Trade detail modal ---------- */
function openDetail(id){
  const t = trades.find(x=>x.id===id); if(!t) return;
  detailId = id;
  $('detailTitle').textContent = `${t.pair} · ${t.direction}`;
  const rows = [
    ['Date', t.date], ['Result', t.result], ['RR', fmtR(num(t.rr))], ['Pips', fmtPips(num(t.pips))],
    ['Session', t.session], ['Timeframe', t.timeframe],
    ['Entry', t.entry || '—'], ['Exit', t.exit || '—'],
    ['Stop Loss', t.sl || '—'], ['Take Profit', t.tp || '—'],
    ['Emotion', t.emotion || '—'], ['Setup', t.setup || '—'],
    ['Source', t.source || 'Manual'], ['Account', t.account || 'Personal'],
    ['Strategy', t.strategy || '—'], ['Plan Followed', t.planFollowed || '—'],
    ['Review Score', reviewScore(t) + ' / 100'],
    ['Profit ($)', t.profit !== '' && t.profit != null ? t.profit : '—'],
    ['Fees ($)', t.fees !== '' && t.fees != null ? t.fees : '—'],
    ['MAE / MFE (R)', `${t.mae || '—'} / ${t.mfe || '—'}`],
    ['Mistakes', (t.mistakes||[]).join(', ') || 'None'],
    ['Tags', (t.tags||[]).join(', ') || '—'],
    ['Partial Exits', t.partials || '—'], ['Notes', t.notes || '—']
  ];
  $('detailBody').innerHTML = `
    ${t.image ? `<img class="detail-img" src="${esc(t.image)}" alt="${esc(t.pair)} chart">` : ''}
    <div class="detail-grid">
      ${rows.map(([k,v])=>`<div><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('')}
    </div>`;
  $('detailOverlay').classList.add('open');
}
$('detailEdit').addEventListener('click', ()=>{
  $('detailOverlay').classList.remove('open'); openForm(detailId);
});
$('detailDelete').addEventListener('click', ()=>{
  const removed = trades.find(t=>t.id===detailId);
  if(!removed || !confirm('Delete this trade from your journal?')) return;
  trades = trades.filter(t=>t.id!==detailId);
  if(typeof markDeleted === 'function') markDeleted(detailId);
  saveTrades(); renderAll();
  $('detailOverlay').classList.remove('open');
  toast('Trade deleted.', 'Undo', ()=>{
    if(typeof unmarkDeleted === 'function') unmarkDeleted(removed.id);
    trades.push(removed); saveTrades(); renderAll(); toast('Trade restored.');
  });
});
document.querySelectorAll('[data-close]').forEach(btn=>
  btn.addEventListener('click', ()=>$(btn.dataset.close).classList.remove('open')));
document.querySelectorAll('.overlay').forEach(ov=>
  ov.addEventListener('click', e=>{ if(e.target===ov) ov.classList.remove('open'); }));
document.addEventListener('keydown', e=>{
  if(e.key==='Escape') document.querySelectorAll('.overlay.open')
    .forEach(ov=>ov.classList.remove('open'));
});

/* ---------- Export / import / data actions ---------- */
function download(name, content, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], {type}));
  a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 800);
}
function exportJSON(){
  settings.lastBackup = new Date().toISOString().slice(0,10); saveSettings();
  download('edgejournal-backup.json', JSON.stringify(trades,null,2), 'application/json');
  toast('Journal exported as JSON.');
}
function exportCSV(){
  const cols = ['date','pair','direction','session','timeframe','entry','exit','sl','tp','rr','pips','result','emotion','setup','notes','source','account','strategy','profit','fees','planFollowed','mae','mfe'];
  const cell = v => `"${String(v ?? '').replace(/"/g,'""')}"`;
  const csv = [cols.join(','), ...sortedTrades(trades).map(t=>cols.map(c=>cell(t[c])).join(','))].join('\n');
  download('edgejournal-trades.csv', csv, 'text/csv');
  toast('Journal exported as CSV.');
}
['exportJsonBtn','exportJsonBtn2'].forEach(id=>$(id).addEventListener('click', exportJSON));
['exportCsvBtn','exportCsvBtn2'].forEach(id=>$(id).addEventListener('click', exportCSV));
$('importBtn').addEventListener('click', ()=>$('importFile').click());
$('importFile').addEventListener('change', e=>{
  const file = e.target.files[0]; if(!file) return;
  file.text().then(text=>{
    try{
      const parsed = JSON.parse(text);
      if(!Array.isArray(parsed)) throw new Error('not an array');
      if(!confirm(`Replace your journal with ${parsed.length} imported trades?`)) return;
      trades = parsed.map(normaliseTrade);
      saveTrades(); calCursor = initialCalendarMonth(); renderAll();
      toast('Journal restored from backup.');
    }catch(err){ toast('That file is not a valid EdgeJournal JSON backup.'); }
    e.target.value = '';
  });
});
function loadDemo(){
  if(!confirm('Replace your current journal with the demo trades?')) return;
  trades = demoTrades(); saveTrades();
  calCursor = initialCalendarMonth(); renderAll();
  toast('Demo data loaded.');
}
function clearAll(){
  if(!confirm('Delete ALL trades? Export a backup first if you might want them back.')) return;
  if(typeof markDeleted === 'function') trades.forEach(t=>markDeleted(t.id));
  trades = []; saveTrades(); renderAll();
  toast('Journal cleared. Fresh start.');
}
['demoBtn','demoBtn2'].forEach(id=>$(id).addEventListener('click', loadDemo));
['clearBtn','clearBtn2'].forEach(id=>$(id).addEventListener('click', clearAll));

/* Make any imported object safe + complete */
function normaliseTrade(t){
  const pips = num(t.pips);
  return {
    id: t.id || 't-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    pair: String(t.pair || 'UNKNOWN').toUpperCase(),
    direction: /short|sell/i.test(t.direction||'') ? 'Short' : 'Long',
    date: String(t.date || new Date().toISOString().slice(0,10)).slice(0,10),
    session: t.session || 'New York',
    timeframe: t.timeframe || '1H',
    entry: t.entry ?? '', exit: t.exit ?? '', sl: t.sl ?? '', tp: t.tp ?? '',
    rr: num(t.rr), pips,
    result: ['Win','Loss','Breakeven'].includes(t.result) ? t.result
      : (pips > 0 ? 'Win' : pips < 0 ? 'Loss' : 'Breakeven'),
    emotion: t.emotion || '', setup: t.setup || '', notes: t.notes || '',
    image: t.image || '', source: t.source || 'Import',
    account: t.account || defaultAccount(), strategy: t.strategy || '',
    time: t.time || '', profit: t.profit ?? '', fees: t.fees ?? '',
    planFollowed: t.planFollowed || '', mae: t.mae ?? '', mfe: t.mfe ?? '',
    partials: t.partials || '',
    mistakes: Array.isArray(t.mistakes) ? t.mistakes : [],
    tags: Array.isArray(t.tags) ? t.tags : [],
    checklistDone: t.checklistDone || 0, checklistTotal: t.checklistTotal || 0,
    updatedAt: t.updatedAt || new Date().toISOString()
  };
}

