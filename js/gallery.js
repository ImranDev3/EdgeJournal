/* EdgeJournal — filters + gallery */
/* ---------- Filters (shared by Gallery + Trades) ---------- */
const filterState = { search:'', pair:'', result:'', direction:'', session:'', emotion:'', from:'', to:'', sort:'newest' };
function buildFilters(){
  const pairs = [...new Set(visibleTrades().map(t=>t.pair))].sort();
  const emotions = [...new Set([...settings.emotions, ...trades.map(t=>t.emotion).filter(Boolean)])];
  const html = `
    <input class="search" type="search" placeholder="Search pair, setup, notes…" data-f="search" value="${esc(filterState.search)}">
    <select data-f="pair"><option value="">All Pairs</option>
      ${pairs.map(p=>`<option ${filterState.pair===p?'selected':''}>${esc(p)}</option>`).join('')}</select>
    <select data-f="result"><option value="">All Results</option>
      ${['Win','Loss','Breakeven'].map(r=>`<option ${filterState.result===r?'selected':''}>${r}</option>`).join('')}</select>
    <select data-f="direction"><option value="">Long + Short</option>
      ${['Long','Short'].map(d=>`<option ${filterState.direction===d?'selected':''}>${d}</option>`).join('')}</select>
    <select data-f="session"><option value="">All Sessions</option>
      ${['Asia','London','New York'].map(s=>`<option ${filterState.session===s?'selected':''}>${s}</option>`).join('')}</select>
    <select data-f="emotion"><option value="">All Emotions</option>
      ${emotions.map(e=>`<option ${filterState.emotion===e?'selected':''}>${esc(e)}</option>`).join('')}</select>
    <input type="date" data-f="from" value="${esc(filterState.from)}" title="From date">
    <input type="date" data-f="to" value="${esc(filterState.to)}" title="To date">
    <select data-f="sort">
      <option value="newest" ${filterState.sort==='newest'?'selected':''}>Newest first</option>
      <option value="oldest" ${filterState.sort==='oldest'?'selected':''}>Oldest first</option>
      <option value="best" ${filterState.sort==='best'?'selected':''}>Best RR</option>
      <option value="worst" ${filterState.sort==='worst'?'selected':''}>Worst RR</option>
    </select>`;
  document.querySelectorAll('[data-filters]').forEach(box=>{
    box.innerHTML = html;
    box.querySelectorAll('[data-f]').forEach(el=>{
      el.addEventListener('input', ()=>{
        filterState[el.dataset.f] = el.value;
        // keep the twin filter bar in sync
        document.querySelectorAll(`[data-f="${el.dataset.f}"]`).forEach(other=>{ if(other!==el) other.value = el.value; });
        renderGallery(); renderTrades();
      });
    });
  });
}
function filteredTrades(){
  const q = filterState.search.trim().toLowerCase();
  let list = visibleTrades().filter(t=>{
    if(filterState.pair && t.pair!==filterState.pair) return false;
    if(filterState.result && t.result!==filterState.result) return false;
    if(filterState.direction && t.direction!==filterState.direction) return false;
    if(filterState.session && t.session!==filterState.session) return false;
    if(filterState.emotion && t.emotion!==filterState.emotion) return false;
    if(filterState.from && t.date < filterState.from) return false;
    if(filterState.to && t.date > filterState.to) return false;
    if(q && ![t.pair,t.setup,t.notes,t.emotion,t.source].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  if(filterState.sort==='newest') list.sort((a,b)=>b.date.localeCompare(a.date));
  if(filterState.sort==='oldest') list.sort((a,b)=>a.date.localeCompare(b.date));
  if(filterState.sort==='best')   list.sort((a,b)=>num(b.rr)-num(a.rr));
  if(filterState.sort==='worst')  list.sort((a,b)=>num(a.rr)-num(b.rr));
  return list;
}

/* ---------- Gallery ---------- */
function renderGallery(){
  const list = filteredTrades();
  $('galleryEmpty').hidden = list.length > 0;
  $('galleryGrid').innerHTML = list.map(t=>`
    <article class="glass trade-card" data-open="${esc(t.id)}" tabindex="0">
      <div class="trade-media">
        ${t.image ? `<img src="${esc(t.image)}" alt="${esc(t.pair)} chart">`
                  : `<div class="pair-big">${esc(t.pair)}</div>`}
        <span class="pill result ${resultClass(t.result)}">${esc(t.result)}</span>
        <span class="pill dir">${esc(t.direction)}</span>
      </div>
      <div class="trade-body">
        <div class="row1">
          <span class="pair">${esc(t.pair)}</span>
          <span class="rr ${num(t.rr)>=0?'pos':'neg'}">${fmtR(num(t.rr))}</span>
        </div>
        <div class="meta">${esc(t.date)} · ${esc(t.session)} · ${esc(t.timeframe)} · ${fmtPips(num(t.pips))}</div>
        ${t.notes ? `<p class="notes">${esc(t.notes)}</p>` : ''}
        <div class="tags">
          ${t.emotion?`<span class="tag">${esc(t.emotion)}</span>`:''}
          ${t.setup?`<span class="tag">${esc(t.setup)}</span>`:''}
          ${t.source && t.source!=='Manual'?`<span class="tag">${esc(t.source)}</span>`:''}
        </div>
      </div>
    </article>`).join('');
  bindOpenCards($('galleryGrid'));
}

