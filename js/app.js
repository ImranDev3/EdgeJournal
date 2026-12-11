/* EdgeJournal — boot, navigation, theme, accounts, auto-tagging, shortcuts */
/* ---------- Render everything ---------- */
function renderAll(){
  buildFilters();
  renderDashboard(); renderCalendar(); renderGallery(); renderTrades(); renderAnalytics();
  applySettingsToForm(); renderAccountSwitch(); renderPlaybook(); renderPropTracker();
  renderSimOptions(); loadDailyNote();
  if($('view-reports').classList.contains('active')) renderReport();
  if($('view-tools').classList.contains('active')) renderTools();
}

/* ---------- Tabs: one section at a time ---------- */
$('tabs').addEventListener('click', e=>{
  const btn = e.target.closest('.tab'); if(!btn) return;
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active', t===btn));
  document.querySelectorAll('.view').forEach(v=>
    v.classList.toggle('active', v.id === 'view-'+btn.dataset.view));
  if(btn.dataset.view==='dashboard') renderDashboard(); // charts need visible size
  if(btn.dataset.view==='analytics') renderAnalytics();
  if(btn.dataset.view==='reports') renderReport();
  if(btn.dataset.view==='tools') renderTools();
  if(btn.dataset.view==='playbook'){ renderPlaybook(); renderPropTracker(); }
  if(btn.dataset.view==='chart' && typeof openLiveChart==='function') openLiveChart();
  if(btn.dataset.view==='news' && typeof renderNewsBoard==='function') renderNewsBoard();
  document.querySelectorAll('.seg-btn').forEach(b=>
    b.classList.toggle('active', b.dataset.goto===btn.dataset.view));
  window.scrollTo({top:0, behavior:'smooth'});
});
$('calPrev').addEventListener('click', ()=>{ calCursor.setMonth(calCursor.getMonth()-1); renderCalendar(); });
$('calNext').addEventListener('click', ()=>{ calCursor.setMonth(calCursor.getMonth()+1); renderCalendar(); });
$('calToday').addEventListener('click', ()=>{
  const now = new Date(); calCursor = new Date(now.getFullYear(), now.getMonth(), 1); renderCalendar();
});


/* ---------- Theme ---------- */
function applyTheme(){
  document.body.classList.toggle('light', settings.theme==='light');
  $('themeBtn').textContent = settings.theme==='light' ? '🌙 Dark' : '☀️ Light';
}
$('themeBtn').addEventListener('click', ()=>{
  settings.theme = settings.theme==='light' ? 'dark' : 'light';
  saveSettings(); applyTheme(); renderDashboard();
  if($('view-analytics').classList.contains('active')) renderAnalytics();
});

/* ---------- Multi-account switcher ---------- */
function renderAccountSwitch(){
  const sel = $('accountSwitch');
  const options = ['All Accounts', ...settings.accounts];
  sel.innerHTML = options.map(a=>`<option ${settings.activeAccount===a?'selected':''}>${esc(a)}</option>`).join('');
  const propSel = $('prop-account');
  if(propSel) propSel.innerHTML = settings.accounts.map(a=>
    `<option ${defaultAccount()===a?'selected':''}>${esc(a)}</option>`).join('');
}
$('accountSwitch').addEventListener('change', e=>{
  settings.activeAccount = e.target.value; saveSettings(); renderAll();
  toast('Showing: ' + settings.activeAccount);
});


/* ---------- Auto-tagging + review score ---------- */
function applyAutoTags(trade, context){
  const tags = new Set((trade.tags||[]).filter(t=>
    !['A+ setup','Overtrading day','Revenge risk'].includes(t)));
  // Built-in smart tags
  if(trade.checklistTotal && trade.checklistDone===trade.checklistTotal && num(trade.rr)>=2)
    tags.add('A+ setup');
  const sameDay = context.filter(t=>t.date===trade.date &&
    (t.account||'Personal')===(trade.account||'Personal'));
  if(sameDay.length >= (num(settings.maxTradesPerDay)||3)) tags.add('Overtrading day');
  const prevLoss = sortedTrades(sameDay).filter(t=>t.result==='Loss').pop();
  if(prevLoss){
    const mins = (trade.time && prevLoss.time)
      ? (new Date(trade.date+'T'+trade.time) - new Date(prevLoss.date+'T'+prevLoss.time))/60000
      : null;
    if((mins!==null && mins>=0 && mins<30) || ['Revenge','FOMO'].includes(trade.emotion))
      tags.add('Revenge risk');
  }
  if(num(trade.rr) >= 3) tags.add('High RR');
  // User rules
  for(const r of settings.tagRules || []){
    if(r.pair && trade.pair !== r.pair.toUpperCase()) continue;
    if(r.session && trade.session !== r.session) continue;
    if(r.result && trade.result !== r.result) continue;
    if(r.minRR !== '' && r.minRR != null && num(trade.rr) < num(r.minRR)) continue;
    if(r.tag) tags.add(r.tag);
  }
  return [...tags];
}
function reviewScore(t){
  let score = 0;
  // Checklist adherence (30)
  score += t.checklistTotal ? 30*(t.checklistDone/t.checklistTotal) : 18;
  // RR quality (30): -1R = 5, 0 = 15, +2R or better = 30
  score += Math.max(0, Math.min(30, 15 + num(t.rr)*7.5));
  // Emotion calmness (20)
  const calm = {Calm:20,Patient:20,Focused:19,Confident:17,Excited:11,Anxious:8,FOMO:4,Frustrated:4,Revenge:0};
  score += calm[t.emotion] ?? 12;
  // Plan followed (20)
  score += t.planFollowed==='Yes' ? 20 : t.planFollowed==='No' ? 0 : 11;
  // Mistakes deduct
  score -= Math.min(20, (t.mistakes||[]).length*7);
  return Math.max(0, Math.min(100, Math.round(score)));
}
function renderFormChecklist(t){
  const box = $('formChecklist');
  if(!settings.checklistEnabled){ box.innerHTML=''; return; }
  box.innerHTML = '<div class="section-title" style="font-size:16px;margin-bottom:6px">Pre-Trade Checklist</div>' +
    settings.checklist.map(item=>
      `<label class="check-item"><input type="checkbox" data-check> ${esc(item)}</label>`).join('');
}


/* ---------- Keyboard shortcuts ---------- */
document.addEventListener('keydown', e=>{
  const tag=(e.target.tagName||'').toLowerCase();
  if(tag==='input'||tag==='textarea'||tag==='select'||e.target.isContentEditable) return;
  if(e.metaKey||e.ctrlKey||e.altKey) return;
  const views=['dashboard','calendar','gallery','trades','analytics','reports','chart','news','tools','playbook','import','settings'];
  if(e.key==='n'||e.key==='N'){ openForm(null); }
  else if(e.key==='/'){
    e.preventDefault();
    document.querySelector('[data-view="gallery"]').click();
    const search=document.querySelector('[data-f="search"]'); if(search) search.focus();
  }
  else if(/^[0-9]$/.test(e.key)){
    const idx=e.key==='0'?views.length-1:+e.key-1;
    if(views[idx]) document.querySelector(`[data-view="${views[idx]}"]`).click();
  }
});

/* ---------- Init ---------- */
applyTheme();
fillSettingsV2();
renderAll();
window.addEventListener('resize', ()=>{
  if($('view-dashboard').classList.contains('active')) renderDashboard();
});

/* ---------- Sidebar collapse (desktop icons-only) ---------- */
(function(){
  try{ if(localStorage.getItem('edgejournal_sidebar')!=='rail')
    document.body.classList.add('sidebar-expanded'); }catch(e){
    document.body.classList.add('sidebar-expanded'); }
  const btn=$('sidebarToggle');
  if(btn) btn.addEventListener('click', ()=>{
    const expanded=document.body.classList.toggle('sidebar-expanded');
    try{ localStorage.setItem('edgejournal_sidebar', expanded?'expanded':'rail'); }catch(e){}
  });
})();

/* ---------- Top bar: segmented switcher, search, avatar; board tabs ---------- */
function gotoView(view){
  const btn=document.querySelector(`.side-item[data-view="${view}"]`);
  if(btn) btn.click();
}
document.querySelectorAll('[data-goto]').forEach(btn=>
  btn.addEventListener('click', ()=>gotoView(btn.dataset.goto)));
(function(){
  const search=$('topSearch');
  if(search) search.addEventListener('keydown', e=>{
    if(e.key!=='Enter') return;
    gotoView('gallery');
    const box=document.querySelector('[data-filters="gallery"] [data-f="search"]');
    if(box){ box.value=search.value; box.dispatchEvent(new Event('input',{bubbles:true})); }
  });
  const avatar=$('topAvatar');
  if(avatar) avatar.addEventListener('click', ()=>gotoView('settings'));
  document.querySelectorAll('.board-tab').forEach(tab=>
    tab.addEventListener('click', ()=>{
      document.querySelectorAll('.board-tab').forEach(t=>t.classList.toggle('active',t===tab));
      document.querySelectorAll('.board-panel').forEach(panel=>
        panel.hidden = panel.id !== 'board-'+tab.dataset.board);
      if(tab.dataset.board==='metrics') renderDashboard();
      if(tab.dataset.board==='calendar' && typeof renderBoardCalendar==='function') renderBoardCalendar();
      if(tab.dataset.board==='news' && typeof renderNewsBoard==='function') renderNewsBoard();
    }));
})();
