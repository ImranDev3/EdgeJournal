/* EdgeJournal — settings, accounts/goals/checklist, daily note */
/* ---------- Settings: custom setups & emotions ---------- */
function applySettingsToForm(){
  const emotionSel = $('f-emotion');
  const current = emotionSel.value;
  emotionSel.innerHTML = settings.emotions.map(e=>`<option>${esc(e)}</option>`).join('');
  if(settings.emotions.includes(current)) emotionSel.value = current;
  $('setupList').innerHTML = settings.setups.map(s=>`<option value="${esc(s)}"></option>`).join('');
  $('set-setups').value = settings.setups.join('\n');
  $('set-emotions').value = settings.emotions.join('\n');
}
$('saveSettingsBtn').addEventListener('click', ()=>{
  const lines = id => $(id).value.split('\n').map(s=>s.trim()).filter(Boolean);
  settings = { ...settings, setups:lines('set-setups'), emotions:lines('set-emotions') };
  if(!settings.emotions.length) settings.emotions = [...DEFAULT_SETTINGS.emotions];
  saveSettings(); renderAll(); toast('Settings saved — your lists are in the trade form.');
});
$('resetSettingsBtn').addEventListener('click', ()=>{
  settings = { ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), accounts:settings.accounts,
    activeAccount:settings.activeAccount, dailyNotes:settings.dailyNotes, theme:settings.theme };
  saveSettings(); renderAll(); toast('Settings reset to defaults.');
});


/* ---------- Settings: accounts/goals/checklist ---------- */
function fillSettingsV2(){
  $('set-accounts').value=settings.accounts.join('\n');
  $('set-goal').value=settings.monthlyGoalR;
  $('set-dailyloss').value=settings.dailyLossLimitR;
  $('set-maxtrades').value=settings.maxTradesPerDay;
  $('set-checklistOn').checked=!!settings.checklistEnabled;
  $('set-checklist').value=settings.checklist.join('\n');
}
$('saveGoalsBtn').addEventListener('click', ()=>{
  const accounts=$('set-accounts').value.split('\n').map(x=>x.trim()).filter(Boolean);
  if(accounts.length) settings.accounts=accounts;
  if(settings.activeAccount!=='All Accounts' && !settings.accounts.includes(settings.activeAccount))
    settings.activeAccount='All Accounts';
  settings.monthlyGoalR=num($('set-goal').value)||10;
  settings.dailyLossLimitR=num($('set-dailyloss').value);
  settings.maxTradesPerDay=num($('set-maxtrades').value)||3;
  saveSettings(); renderAll(); toast('Accounts, goal and discipline settings saved.');
});
$('saveChecklistBtn').addEventListener('click', ()=>{
  settings.checklistEnabled=$('set-checklistOn').checked;
  const items=$('set-checklist').value.split('\n').map(x=>x.trim()).filter(Boolean);
  if(items.length) settings.checklist=items;
  saveSettings(); toast('Checklist saved.');
});

/* ---------- Daily journal note ---------- */
function loadDailyNote(){
  const dateEl=$('noteDate'); if(!dateEl) return;
  if(!dateEl.value) dateEl.value=new Date().toISOString().slice(0,10);
  const note=(settings.dailyNotes||{})[dateEl.value]||{};
  $('notePlan').value=note.plan||''; $('noteReview').value=note.review||'';
  $('noteMood').value=note.mood||'';
}
$('noteDate').addEventListener('change', loadDailyNote);
$('saveNoteBtn').addEventListener('click', ()=>{
  const date=$('noteDate').value; if(!date) return;
  settings.dailyNotes[date]={ plan:$('notePlan').value.trim(),
    review:$('noteReview').value.trim(), mood:$('noteMood').value };
  saveSettings(); renderCalendar(); toast('Daily note saved for '+date+'.');
});

