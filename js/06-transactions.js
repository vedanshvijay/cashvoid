/* ════════════════════════════════════════════════════════════════════
   TRANSACTIONS VIEW
════════════════════════════════════════════════════════════════════ */
function renderTxView() {
  const srch = el('txSearch')?.value.toLowerCase()||'';
  const y=curMonth.getFullYear(), m=curMonth.getMonth();
  let ex = S.expenses.filter(e=>{ const d=new Date(e.date); return d.getFullYear()===y&&d.getMonth()===m; });
  if (txFilter!=='all') ex=ex.filter(e=>e.category===txFilter);
  if (srch) ex=ex.filter(e=>e.desc.toLowerCase().includes(srch)||e.category.includes(srch)||(e.note||'').toLowerCase().includes(srch));

  el('txMonthLabel').textContent = curMonth.toLocaleDateString('en-IN',{month:'long',year:'numeric'});

  if (!ex.length) {
    el('txList').innerHTML=`<div class="empty"><div class="ei">💸</div><p>No expenses found.<br>Tap + to add one.</p></div>`;
    el('txMonthTotal').textContent='';
    return;
  }

  const groups={};
  ex.forEach(e=>{ (groups[e.date]=groups[e.date]||[]).push(e); });
  const dates=Object.keys(groups).sort((a,b)=>b.localeCompare(a));
  let html=''; let mTot=0;

  dates.forEach(ds=>{
    const day=groups[ds];
    const dt=new Date(ds+'T00:00:00');
    const sum=day.reduce((s,e)=>s+e.amount,0);
    mTot+=sum;
    const lbl=isToday(ds)?'Today':isYest(ds)?'Yesterday':dt.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
    html+=`<div class="day-sep"><span>${lbl}</span><span class="day-sep-amt">₹${fmt(sum)}</span></div>`;
    day.forEach(e=>{
      const cat=C[e.category]||C.other;
      const tag=e.aiTag||(typeof PaisaAI!=='undefined'?PaisaAI.classifyExpense(e):'');
      const tagHtml=tag==='stupidity'?'<span class="tag tag-red" style="margin-left:4px;">stupid tax</span>':tag==='lifestyle'?'<span class="tag tag-amber" style="margin-left:4px;">lifestyle</span>':'';
      html+=`<div class="tx-item">
        <div class="tx-ico">${cat.ico}</div>
        <div class="tx-body">
          <div class="tx-name">${esc(e.desc)}${tagHtml}</div>
          <div class="tx-sub">${cat.label} · ${e.mode} · ${dt.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
          ${e.note?`<div class="tx-note">${esc(e.note)}</div>`:''}
        </div>
        <div class="tx-right"><div class="tx-amt">−₹${fmt(e.amount)}</div></div>
      </div>`;
    });
  });

  el('txList').innerHTML=html;
  el('txMonthTotal').textContent='₹'+fmt(mTot)+' spent';
}

function delTx(id) {
  const e = S.expenses.find(x => x.id === id);
  if (e && e.bankId) {
    const bank = S.bankAccounts.find(b => b.id === e.bankId);
    if (bank) { bank.balance += e.amount; syncBalanceFromBanks(); }
  }
  S.expenses=S.expenses.filter(x=>x.id!==id);
  save(); renderAll(); toast('Removed');
}
function clearAllTx() {
  if (!confirm('Delete ALL expenses? This cannot be undone.')) return;
  S.expenses.forEach(e => {
    if (!e.bankId) return;
    const bank = S.bankAccounts.find(b => b.id === e.bankId);
    if (bank) bank.balance += e.amount;
  });
  syncBalanceFromBanks();
  S.expenses=[]; save(); renderAll(); toast('All cleared');
}
function changeMonth(d) {
  curMonth=new Date(curMonth.getFullYear(),curMonth.getMonth()+d,1);
  renderTxView();
  if (curView==='dashboard') renderDashboard();
  if (curView==='budget') renderBudget();
}
function setFilter(c,el_) {
  txFilter=c;
  document.querySelectorAll('.fc').forEach(x=>x.classList.toggle('on',x.dataset.c===c));
  renderTxView();
}

