/* EdgeJournal — MetaTrader / CSV import, drag & drop, paste */
/* ================================================================
   Import / Connect
   - MetaTrader 4/5 HTML statement + MT CSV
   - Generic CSV with column mapping (any broker / exchange)
   Imports are previewed first and duplicates are skipped.
   ================================================================ */
function parseCSV(text){
  const rows = []; let row = [], cell = '', inQuotes = false;
  for(let i=0;i<text.length;i++){
    const c = text[i], next = text[i+1];
    if(inQuotes){
      if(c==='"' && next==='"'){ cell += '"'; i++; }
      else if(c==='"') inQuotes = false;
      else cell += c;
    }else if(c==='"') inQuotes = true;
    else if(c===',' || c===';' || c==='\t'){ row.push(cell.trim()); cell=''; }
    else if(c==='\n'){ row.push(cell.trim()); rows.push(row); row=[]; cell=''; }
    else if(c!=='\r') cell += c;
  }
  if(cell || row.length){ row.push(cell.trim()); rows.push(row); }
  return rows.filter(r=>r.some(c=>c!==''));
}
function toISODate(value){
  if(!value) return '';
  const s = String(value).trim();
  let m = s.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if(m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m = s.match(/(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/);
  if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  const d = new Date(s);
  return isNaN(d) ? '' : d.toISOString().slice(0,10);
}
function pipSize(pair){
  if(/JPY/.test(pair)) return 0.01;
  if(/XAU|GOLD/.test(pair)) return 0.1;
  if(/XAG|SILVER/.test(pair)) return 0.01;
  if(/BTC|ETH|NAS|US30|SPX/.test(pair)) return 1;
  return 0.0001;
}
function tradeFromImport({date,pair,direction,entry,exit,sl,tp,profit,source}){
  const dir = direction==='Long' ? 1 : -1;
  const pips = (entry && exit) ? +(((exit-entry)*dir)/pipSize(pair)).toFixed(1) : 0;
  const result = profit !== undefined && profit !== ''
    ? (num(profit) > 0 ? 'Win' : num(profit) < 0 ? 'Loss' : 'Breakeven')
    : (pips > 0 ? 'Win' : pips < 0 ? 'Loss' : 'Breakeven');
  const rr = autoRR({direction, entry:num(entry), exit:num(exit), sl:num(sl), tp:num(tp), pips});
  const trade = normaliseTrade({
    date, pair, direction, entry:entry||'', exit:exit||'', sl:sl||'', tp:tp||'',
    rr, pips, result, source,
    notes: profit !== undefined && profit !== '' ? `Imported profit: ${profit}` : ''
  });
  trade.profit = profit ?? ''; // kept: powers prop-firm tracking
  return trade;
}

/* ---- MetaTrader HTML statement parser ----
   MT4 reports list closed orders in one table:
   Ticket | Open Time | Type | Size | Item | Price | S/L | T/P |
   Close Time | Price | Commission | Taxes | Swap | Profit
   MT5 reports have a Deals table:
   Time | Deal | Symbol | Type | Direction | Volume | Price | Order |
   Commission | Fee | Swap | Profit | Balance | Comment
   We read every table row and keep the ones that look like trades. */
function parseMTStatement(html){
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const found = [];
  doc.querySelectorAll('tr').forEach(tr=>{
    const cells = [...tr.querySelectorAll('td,th')].map(td=>td.textContent.trim());
    if(cells.length < 6) return;
    const joined = cells.join(' ').toLowerCase();
    const isBuy  = /\bbuy\b/.test(joined);
    const isSell = /\bsell\b/.test(joined);
    if(!isBuy && !isSell) return;
    if(/balance|deposit|withdrawal|credit/.test(joined)) return;
    // Symbol: first cell that looks like an instrument code
    const symbolCell = cells.find(c=>/^[A-Za-z]{3,10}([._][A-Za-z0-9]+)?$/.test(c) &&
      !/buy|sell|in|out/i.test(c));
    if(!symbolCell) return;
    const pair = symbolCell.toUpperCase().replace(/[._].*$/,'');
    const dates = cells.map(toISODate).filter(Boolean);
    const numbers = cells.map(c=>parseFloat(String(c).replace(/\s/g,'')))
                         .filter(n=>Number.isFinite(n));
    const profit = numbers.length ? numbers[numbers.length-1] : '';
    // Prices sit after the symbol column (this skips the lot-size volume)
    const symbolIdx = cells.indexOf(symbolCell);
    const prices = cells.slice(symbolIdx+1)
      .filter(c=>/^\d+\.\d+$/.test(c.replace(/\s/g,'')))
      .map(c=>parseFloat(c));
    // MT5 deal rows are wide (13+ cells) with the price 4 columns after
    // the symbol; MT4 closed-order rows put Price, S/L, T/P, Close Price
    // as the first four decimals after the symbol.
    const isMT5Deal = cells.length >= 13 && symbolIdx <= 3;
    found.push(tradeFromImport({
      date: dates[dates.length-1] || dates[0] || new Date().toISOString().slice(0,10),
      pair,
      direction: isBuy ? 'Long' : 'Short',
      entry: isMT5Deal ? (parseFloat(cells[symbolIdx+4]) || '') : (prices[0] ?? ''),
      exit:  isMT5Deal ? (parseFloat(cells[symbolIdx+4]) || '') : (prices[3] ?? prices[prices.length-1] ?? ''),
      sl: isMT5Deal ? '' : (prices[1] ?? ''),
      tp: isMT5Deal ? '' : (prices[2] ?? ''),
      profit, source:'MT import'
    }));
  });
  return found;
}
/* MT CSV exports share the statement columns, comma separated. */
function parseMTCSV(text){
  const rows = parseCSV(text);
  if(rows.length < 2) return [];
  const head = rows[0].map(h=>h.toLowerCase());
  const col = (...names)=> head.findIndex(h=>names.some(n=>h.includes(n)));
  const iSymbol = col('symbol','item'), iType = col('type'),
        iOpen = col('open time','time'), iClose = col('close time'),
        iEntry = col('open price','price'), iProfit = col('profit');
  if(iSymbol < 0 || iType < 0) return [];
  return rows.slice(1).filter(r=>/buy|sell/i.test(r[iType]||'')).map(r=>{
    const prices = r.filter(c=>/^\d+\.\d+$/.test(c)).map(Number);
    return tradeFromImport({
      date: toISODate(r[iClose] || r[iOpen]) || new Date().toISOString().slice(0,10),
      pair: String(r[iSymbol]).toUpperCase().replace(/[._].*$/,''),
      direction: /buy/i.test(r[iType]) ? 'Long' : 'Short',
      entry: prices[0] ?? '', exit: prices[prices.length-1] ?? '',
      profit: iProfit >= 0 ? r[iProfit] : '', source:'MT import'
    });
  });
}
$('mtImportBtn').addEventListener('click', ()=>{
  const file = $('mtFile').files[0];
  if(!file){ toast('Choose your MetaTrader statement file first.'); return; }
  file.text().then(text=>{
    const isCSV = /\.csv$/i.test(file.name) || !/<html|<table/i.test(text);
    const found = isCSV ? parseMTCSV(text) : parseMTStatement(text);
    if(!found.length){
      toast('No closed trades found in that file. Check it is an MT4/MT5 statement export.');
      return;
    }
    showImportPreview(found, 'MetaTrader statement');
  });
});

/* ---- Generic CSV with column mapping ---- */
let csvRows = [];
const MAP_FIELDS = [
  ['date','Date *'], ['pair','Pair / Symbol *'], ['direction','Direction (buy/sell/long/short)'],
  ['entry','Entry Price'], ['exit','Exit Price'], ['sl','Stop Loss'], ['tp','Take Profit'],
  ['pips','Pips'], ['rr','RR'], ['profit','Profit'], ['notes','Notes']
];
$('csvFile').addEventListener('change', e=>{
  const file = e.target.files[0]; if(!file) return;
  file.text().then(text=>{
    csvRows = parseCSV(text);
    if(csvRows.length < 2){ toast('That CSV needs a header row plus at least one trade.'); return; }
    const headers = csvRows[0];
    const guess = field => headers.findIndex(h=>{
      const s = h.toLowerCase();
      return { date:/date|time/, pair:/pair|symbol|instrument|market/,
               direction:/direction|side|type/, entry:/entry|open price|buy price/,
               exit:/exit|close price|sell price/, sl:/stop|s\/l/, tp:/take|t\/p|target/,
               pips:/pips|points/, rr:/^rr$|r multiple/, profit:/profit|pnl|p&l|result/,
               notes:/note|comment/ }[field].test(s);
    });
    $('csvMapping').innerHTML = '<div class="form-grid">' + MAP_FIELDS.map(([field,label])=>{
      const g = guess(field);
      return `<label class="field">${label}
        <select data-map="${field}">
          <option value="-1">— not in file —</option>
          ${headers.map((h,i)=>`<option value="${i}" ${i===g?'selected':''}>${esc(h)}</option>`).join('')}
        </select></label>`;
    }).join('') + '</div>';
    $('csvImportBtn').disabled = false;
    toast(`CSV loaded: ${csvRows.length-1} rows. Check the column mapping, then preview.`);
  });
});
$('csvImportBtn').addEventListener('click', ()=>{
  const map = {};
  document.querySelectorAll('[data-map]').forEach(sel=> map[sel.dataset.map] = parseInt(sel.value,10));
  if(map.date < 0 || map.pair < 0){ toast('Map at least the Date and Pair columns.'); return; }
  const get = (row,field)=> map[field] >= 0 ? (row[map[field]] ?? '') : '';
  const found = csvRows.slice(1).map(row=>{
    const direction = /short|sell/i.test(get(row,'direction')) ? 'Short' : 'Long';
    const t = tradeFromImport({
      date: toISODate(get(row,'date')) || new Date().toISOString().slice(0,10),
      pair: String(get(row,'pair')).toUpperCase().replace(/[^A-Z0-9]/g,''),
      direction,
      entry: get(row,'entry'), exit: get(row,'exit'),
      sl: get(row,'sl'), tp: get(row,'tp'),
      profit: get(row,'profit'), source:'CSV import'
    });
    if(get(row,'pips') !== '') t.pips = num(get(row,'pips'));
    if(get(row,'rr') !== '') t.rr = num(get(row,'rr'));
    if(get(row,'notes')) t.notes = get(row,'notes');
    if(get(row,'pips') !== '' && get(row,'profit') === '')
      t.result = t.pips > 0 ? 'Win' : t.pips < 0 ? 'Loss' : 'Breakeven';
    return t;
  }).filter(t=>t.pair);
  if(!found.length){ toast('No trades could be read with that mapping.'); return; }
  showImportPreview(found, 'CSV file');
});

/* ---- Preview + confirm (with duplicate protection) ---- */
function showImportPreview(found, label){
  const key = t => `${t.date}|${t.pair}|${t.entry}|${t.direction}`;
  const existing = new Set(trades.map(key));
  const seen = new Set();
  pendingImport = found.filter(t=>{
    const k = key(t);
    if(existing.has(k) || seen.has(k)) return false;
    seen.add(k); return true;
  });
  const skipped = found.length - pendingImport.length;
  $('importSummary').textContent =
    `${found.length} trades found in ${label} · ${pendingImport.length} new` +
    (skipped ? ` · ${skipped} duplicates skipped` : '') +
    '. Review, then add them to your journal.';
  $('importPreviewBody').innerHTML = pendingImport.slice(0,100).map(t=>`
    <tr>
      <td>${esc(t.date)}</td><td><b>${esc(t.pair)}</b></td>
      <td class="${t.direction==='Long'?'dir-long':'dir-short'}">${esc(t.direction)}</td>
      <td>${esc(t.entry)}</td><td>${esc(t.exit)}</td>
      <td class="${num(t.pips)>=0?'pos':'neg'}">${fmtPips(num(t.pips))}</td>
      <td>${esc(t.profit ?? '')}</td><td>${esc(t.result)}</td><td>${esc(t.source)}</td>
    </tr>`).join('') +
    (pendingImport.length > 100
      ? `<tr><td colspan="9" style="color:var(--muted)">…and ${pendingImport.length-100} more</td></tr>` : '');
  $('importPreview').hidden = false;
  $('importPreview').scrollIntoView({behavior:'smooth'});
  $('importConfirm').disabled = pendingImport.length === 0;
}
$('importCancel').addEventListener('click', ()=>{
  pendingImport = []; $('importPreview').hidden = true;
});
$('importConfirm').addEventListener('click', ()=>{
  if(!pendingImport.length) return;
  const incoming = pendingImport.map(t=>({ ...t, account: defaultAccount(),
    updatedAt: new Date().toISOString() }));
  incoming.forEach(t=>{ t.tags = applyAutoTags(t, [...trades, ...incoming.filter(x=>x!==t)]); });
  trades.push(...incoming);
  saveTrades();
  calCursor = initialCalendarMonth();
  renderAll();
  $('importPreview').hidden = true;
  const importedCount = pendingImport.length;
  if(typeof syncConfig === 'function' && syncConfig().url)
    toast(`Imported ${importedCount} trades → saving to your Google Sheet…`);
  else
    toast(`${importedCount} trades added to ${defaultAccount()} — see them in Calendar, Reports and Analytics.`);
  pendingImport = [];
});



/* ---------- Drag & drop import + clipboard paste ---------- */
const dropZone=$('dropZone');
['dragenter','dragover'].forEach(ev=>dropZone.addEventListener(ev,e=>{
  e.preventDefault(); dropZone.classList.add('over');
}));
['dragleave','drop'].forEach(ev=>dropZone.addEventListener(ev,e=>{
  e.preventDefault(); dropZone.classList.remove('over');
}));
dropZone.addEventListener('drop', e=>{
  const file=e.dataTransfer.files[0]; if(!file) return;
  file.text().then(text=>{
    const isCSV=/\.csv$/i.test(file.name) || !/<html|<table/i.test(text);
    if(!isCSV){
      const found=parseMTStatement(text);
      if(found.length) return showImportPreview(found,'MetaTrader statement');
      return toast('No closed trades found in that statement file.');
    }
    const mt=parseMTCSV(text);
    if(mt.length) return showImportPreview(mt,'MetaTrader CSV');
    // fall through to generic CSV mapping
    const dt=new DataTransfer(); dt.items.add(file);
    $('csvFile').files=dt.files;
    $('csvFile').dispatchEvent(new Event('change'));
    toast('CSV loaded — check the column mapping below.');
  });
});
document.addEventListener('paste', e=>{
  if(!$('formOverlay').classList.contains('open')) return;
  const item=[...(e.clipboardData||{}).items||[]].find(i=>i.type.startsWith('image/'));
  if(!item) return;
  const reader=new FileReader();
  reader.onload=()=>{ uploadedImageData=reader.result; toast('Chart screenshot pasted.'); };
  reader.readAsDataURL(item.getAsDataURL ? item.getAsFile() : item.getAsFile());
});

