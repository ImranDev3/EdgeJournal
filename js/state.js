/* EdgeJournal — state, storage, demo data */
/* ================================================================
   EdgeJournal — open-source trading journal (single file)
   Data model: a trade is a plain object:
   { id, pair, direction, date, session, timeframe, entry, exit,
     sl, tp, rr, pips, result, emotion, setup, notes, image, source }
   rr is the achieved R multiple (signed: +2.4 win, -1 loss).
   Everything persists in localStorage; nothing leaves the browser.
   ================================================================ */
'use strict';

/* ---------- Storage keys ---------- */
const LS_TRADES   = 'edgejournal_trades_v1';
const LS_SETTINGS = 'edgejournal_settings_v1';

const MISTAKE_LIBRARY = ['FOMO','Revenge','Early entry','Late entry','Moved SL','Overrisk','No plan','Chased price','Traded news','Overtrading','Broke rules'];
const DEFAULT_SETTINGS = {
  setups: ['Breakout retest','Liquidity sweep','Trend continuation','Range reversal','News momentum','Pullback entry'],
  emotions: ['Calm','Confident','Patient','Focused','Excited','Anxious','FOMO','Frustrated','Revenge'],
  accounts: ['Personal','Prop Firm'],
  activeAccount: 'All Accounts',
  monthlyGoalR: 10,
  dailyLossLimitR: 3,
  maxTradesPerDay: 3,
  checklistEnabled: false,
  checklist: ['Bias / direction clear','Key level marked','Entry confirmation seen','Risk within plan','RR at least 1:2'],
  theme: 'light',
  lastBackup: '',
  tagRules: [],
  strategies: [],
  propRules: {},
  dailyNotes: {},
  startingBalance: 10000,
  equityMode: 'R',
  sync: { url:'', token:'', lastSynced:'' },
  news: { show:true, highOnly:false, speed:'normal' }
};

/* ---------- Demo data (seeded on first load) ---------- */
function demoTrades(){
  const t = (date,pair,direction,session,timeframe,entry,exit,rr,pips,result,emotion,setup,notes)=>({
    id:'demo-'+date+'-'+pair+'-'+Math.random().toString(36).slice(2,7),
    date,pair,direction,session,timeframe,entry,exit,sl:'',tp:'',
    rr,pips,result,emotion,setup,notes,image:'',source:'Demo',account:'Personal',strategy:'',mistakes:[],tags:[],planFollowed:'Yes',fees:'',mae:'',mfe:'',partials:'',profit:'',time:''
  });
  return [
    t('2026-12-01','XAUUSD','Long','London','1H',3742.10,3768.40,2.4,263,'Win','Patient','Liquidity sweep','Waited for the sweep of Asia low, entered on confirmation. Clean run to target.'),
    t('2026-12-01','EURUSD','Short','London','15m',1.0842,1.0871,-1,-29,'Loss','Anxious','Range reversal','Faded the range top too early. No confirmation — lesson logged.'),
    t('2026-12-02','BTCUSD','Long','New York','4H',48250,50180,3.1,1930,'Win','Confident','Trend continuation','Higher-timeframe trend aligned, bought the pullback into support.'),
    t('2026-12-03','XAGUSD','Long','London','1H',44.62,45.31,1.8,69,'Win','Calm','Breakout retest','Silver broke the weekly level and retested. Textbook.'),
    t('2026-12-03','GBPUSD','Long','New York','15m',1.2718,1.2695,-1,-23,'Loss','FOMO','News momentum','Chased after the spike. Entry was late, stop was honest.'),
    t('2026-12-04','EURUSD','Long','London','1H',1.0795,1.0868,2.2,73,'Win','Focused','Pullback entry','Planned the level the night before. Executed without hesitation.'),
    t('2026-12-05','GBPUSD','Short','London','1H',1.2840,1.2752,2.6,88,'Win','Patient','Liquidity sweep','Swept London high, reversed hard. Best trade of the week.'),
    t('2026-12-05','XAUUSD','Short','New York','15m',3789.00,3798.50,-1,-95,'Loss','Frustrated','Range reversal','Shorted into strength. Bias was wrong, size was small.'),
    t('2026-12-06','ETHUSD','Long','Asia','4H',3120,3315,2.9,195,'Win','Confident','Trend continuation','Crypto majors leading, ETH followed. Held through the noise.'),
    t('2026-12-07','XAUUSD','Long','London','1H',3760.84,3786.97,2.6,261,'Win','Calm','Breakout retest','Full target hit. Waited for the raid, took the move, no chasing.'),
    t('2026-12-08','BTCUSD','Short','New York','1H',49800,50450,-1,-650,'Loss','Excited','News momentum','Counter-trend short into the headline. Paid for the lesson.'),
    t('2026-12-09','EURUSD','Short','London','15m',1.0912,1.0910,0,2,'Breakeven','Focused','Pullback entry','Moved stop to breakeven when momentum stalled. Protected capital.'),
    t('2026-12-10','XAGUSD','Short','New York','1H',45.90,44.85,2.1,105,'Win','Patient','Liquidity sweep','Silver rejected the highs after gold turned. Aligned and patient.'),
    t('2026-12-11','XAUUSD','Long','Asia','15m',3652.30,3641.80,-1,-105,'Loss','Anxious','Range reversal','Bought the dip without a plan while the dollar was strong.')
  ];
}

/* ---------- State ---------- */
let trades = loadTrades();
let settings = loadSettings();
let calCursor = initialCalendarMonth();
let detailId = null;
let pendingImport = [];

function loadTrades(){
  try{
    const raw = localStorage.getItem(LS_TRADES);
    if(raw === null){ const demo = demoTrades(); localStorage.setItem(LS_TRADES, JSON.stringify(demo)); return demo; }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }catch(e){ return demoTrades(); }
}
function saveTrades(){
  localStorage.setItem(LS_TRADES, JSON.stringify(trades));
  if(typeof scheduleSync === 'function') scheduleSync();
}
function loadSettings(){
  try{
    const parsed = JSON.parse(localStorage.getItem(LS_SETTINGS) || 'null');
    if(parsed && Array.isArray(parsed.setups) && Array.isArray(parsed.emotions))
      return { ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), ...parsed };
  }catch(e){}
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}
function saveSettings(){
  localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  if(typeof scheduleSync === 'function') scheduleSync();
}
function initialCalendarMonth(){
  const latest = [...trades].sort((a,b)=>b.date.localeCompare(a.date))[0];
  const base = latest ? new Date(latest.date+'T12:00:00') : new Date();
  return new Date(base.getFullYear(), base.getMonth(), 1);
}

