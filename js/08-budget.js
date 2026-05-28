/* ════════════════════════════════════════════════════════════════════
   BALANCE
════════════════════════════════════════════════════════════════════ */
function setBalance() {
  toast('Balance is now auto-calculated from Bank Accounts in Settings');
}

/* ════════════════════════════════════════════════════════════════════
   BUDGET VIEW
════════════════════════════════════════════════════════════════════ */
function renderBudget() {
  const ex = monthExp(curMonth);
  el('budgetGrid').innerHTML = Object.entries(C).map(([k,cat])=>{
    const spent=ex.filter(e=>e.category===k).reduce((s,e)=>s+e.amount,0);
    const lim=S.budgets[k]||0;
    const pct=lim>0?Math.min(100,spent/lim*100):0;
    const over=lim>0&&spent>lim;
    const warn2=lim>0&&spent>lim*.75&&!over;
    const col=over?'var(--red)':warn2?'var(--amber)':cat.color;
    return `<div class="budget-card">
      <div class="bc-head">
        <span class="bc-ico">${cat.ico}</span>
        <span class="bc-cat">${cat.label}</span>
        ${over?'<span class="tag tag-red">Over!</span>':warn2?'<span class="tag tag-amber">Near</span>':''}
      </div>
      <div class="bc-prog"><div class="bc-prog-fill" style="width:${pct}%;background:${col}"></div></div>
      <div class="bc-nums">
        <span class="bc-spent">₹${fmt(spent)}</span>
        <span class="bc-limit">/ ₹<input type="number" id="bl_${k}" value="${lim}" min="0"
          style="background:transparent;border:none;border-bottom:1px dashed var(--bdr2);width:60px;
          font-family:var(--font-mono);font-size:.65rem;color:var(--ink3);outline:none;text-align:right;"
          onchange="S.budgets['${k}']=parseFloat(this.value)||0;renderBudget()"/></span>
      </div>
      ${over?`<div class="bc-warn" style="color:var(--red);">Over by ₹${fmt(spent-lim)}</div>`:''}
    </div>`;
  }).join('');
}

function saveBudgets() {
  Object.keys(C).forEach(k=>{
    const inp=document.getElementById('bl_'+k);
    if(inp) S.budgets[k]=parseFloat(inp.value)||0;
  });
  save(); toast('Budgets saved','ok');
}

