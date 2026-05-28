
/* ════════════════════════════════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════════════════════════════════ */
function renderDashboard() {
  syncBalanceFromBanks();
  const ex = monthExp(curMonth);
  const spent = ex.reduce((s,e)=>s+e.amount,0);
  const todaySpent = S.expenses.filter(e=>e.date===today()).reduce((s,e)=>s+e.amount,0);
  const remain = S.balance;
  const monthStartCash = remain + spent;
  const pct = monthStartCash > 0 ? Math.min(100, spent / monthStartCash * 100) : (spent > 0 ? 100 : 0);

  const balEl = el('heroBalNum');
  balEl.textContent = fmt(Math.abs(S.balance));
  if (balEl.parentElement) balEl.parentElement.classList.toggle('overdrawn', S.balance < 0);

  el('mToday').textContent  = '₹'+fmt(todaySpent);
  el('mMonth').textContent  = '₹'+fmt(spent);
  const remEl = el('mRemain');
  remEl.textContent = (remain < 0 ? '−₹' : '₹') + fmt(Math.abs(remain));
  remEl.className = 'mc-v ' + (remain < 0 ? 'red' : remain < 5000 ? 'amber' : 'green');
  el('heroProgPct').textContent = pct.toFixed(1)+'%';
  const pf = el('heroProgFill');
  pf.style.width = pct+'%';
  pf.className = 'prog-fill'+(pct>90?' danger':pct>70?' warn':'');

  const sbBal = el('sbBalSub');
  if (sbBal) sbBal.textContent = '₹' + fmt(S.balance) + ' balance';

  const dashSpend = el('dashMonthSpend');
  if (dashSpend) dashSpend.textContent = '₹' + fmt(spent);
  const dashSpendSub = el('dashSpendSub');
  if (dashSpendSub) {
    const daysInMonth = new Date(curMonth.getFullYear(), curMonth.getMonth() + 1, 0).getDate();
    const now = new Date();
    const isCurrentMonth = now.getFullYear() === curMonth.getFullYear() && now.getMonth() === curMonth.getMonth();
    const dayNum = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
    dashSpendSub.textContent = ex.length
      ? ex.length + ' transaction' + (ex.length === 1 ? '' : 's') + ' · day ' + dayNum + ' of ' + daysInMonth
      : 'no expenses this month yet';
  }

  const goalPct = getSavingsGoalPct();
  el('sbRate').textContent = '₹' + fmt(spent);
  el('sbRateSub').textContent = 'spent this month';
  el('sbRate').style.color = 'var(--ink)';

  // budget health
  const budgCats = Object.entries(S.budgets);
  const over = budgCats.filter(([k,lim])=>{ const s=ex.filter(e=>e.category===k).reduce((x,e)=>x+e.amount,0); return s>lim; });
  const warn = budgCats.filter(([k,lim])=>{ const s=ex.filter(e=>e.category===k).reduce((x,e)=>x+e.amount,0); return s>lim*.75 && s<=lim; });
  let healthHtml = '';
  if (over.length) healthHtml += `<span class="tag tag-red">${over.length} over limit</span> `;
  if (warn.length) healthHtml += `<span class="tag tag-amber">${warn.length} near limit</span> `;
  if (!over.length && !warn.length) healthHtml = '<span class="tag tag-green">All on track ✓</span>';
  el('dashBudgetHealth').innerHTML = healthHtml;

  // Stats
  if (!ex.length) {
    ['dsTx','dsHigh','dsAvg','dsTop'].forEach(id=>{ el(id).textContent = id==='dsTx'?'0':'—'; });
  } else {
    const days = new Set(ex.map(e=>e.date)).size;
    const high = Math.max(...ex.map(e=>e.amount));
    const ct={}; ex.forEach(e=>{ ct[e.category]=(ct[e.category]||0)+e.amount; });
    const top = Object.entries(ct).sort((a,b)=>b[1]-a[1])[0];
    el('dsTx').textContent  = ex.length;
    el('dsHigh').textContent= '₹'+fmt(high);
    el('dsAvg').textContent = '₹'+fmt(spent/Math.max(1,days));
    el('dsTop').textContent = top ? C[top[0]]?.ico+' '+C[top[0]]?.label : '—';
  }

  // Category breakdown
  const grand = ex.reduce((s,e)=>s+e.amount,0);
  const ct2={}; ex.forEach(e=>{ ct2[e.category]=(ct2[e.category]||0)+e.amount; });
  const sorted2 = Object.entries(ct2).sort((a,b)=>b[1]-a[1]);
  if (!sorted2.length) {
    el('catList').innerHTML='<div style="color:var(--ink3);font-size:.75rem;text-align:center;padding:12px;">No data this month</div>';
  } else {
    el('catList').innerHTML = sorted2.map(([k,v])=>{
      const cat=C[k]||C.other;
      const pct2=grand>0?(v/grand*100):0;
      return `<div class="cat-row">
        <div class="cat-dot" style="background:${cat.color}"></div>
        <div class="cat-name">${cat.label}</div>
        <div class="cat-track"><div class="cat-fill" style="width:${pct2}%;background:${cat.color}"></div></div>
        <div class="cat-pct">${pct2.toFixed(0)}%</div>
        <div class="cat-amt">₹${fmt(v)}</div>
      </div>`;
    }).join('');
  }

  // Heatmap
  renderHeatmap();

  // Date
  el('dashDate').textContent = new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});

  updateCharts();
  renderLentDashboardAlert();
  if (typeof PaisaAI !== 'undefined') PaisaAI.updateDashboardWidgets();
}

function renderHeatmap() {
  const max = (() => {
    let m=0;
    for(let i=89;i>=0;i--) {
      const d=new Date(); d.setDate(d.getDate()-i);
      const v=S.expenses.filter(e=>e.date===isoDate(d)).reduce((s,e)=>s+e.amount,0);
      if(v>m) m=v;
    }
    return m||1;
  })();
  let html='';
  for(let i=89;i>=0;i--) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const ds=isoDate(d);
    const v=S.expenses.filter(e=>e.date===ds).reduce((s,e)=>s+e.amount,0);
    const tier = v===0?0 : v<max*.25?1 : v<max*.5?2 : v<max*.75?3 : 4;
    const label=d.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
    html+=`<div class="hm-cell hm-${tier}" title="${label}: ₹${fmt(v)}"></div>`;
  }
  el('heatmap').innerHTML=html;
}

