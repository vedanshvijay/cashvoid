/* ════════════════════════════════════════════════════════════════════
   INCOME VIEW
════════════════════════════════════════════════════════════════════ */
function renderIncome() {
  el('incomeSources').innerHTML = S.incomeSources.map(src=>`
    <div class="src-card">
      <div style="font-size:1.5rem;margin-bottom:5px;">${src.icon}</div>
      <div style="font-size:.7rem;color:var(--ink2);font-weight:600;">${esc(src.label)}</div>
      <div class="src-meta">Next on ${nextPaymentDate(src.dayOfMonth).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</div>
      <div class="src-badge" style="color:${src.color};border-color:${src.color}40;background:${src.color}10;">Scheduled</div>
    </div>`).join('');

  const log = [...S.incomeLog].sort((a,b)=>b.date.localeCompare(a.date));
  const logTotalEl = el('incLogTotal');
  if (logTotalEl) logTotalEl.textContent = log.length ? log.length + ' entries' : '—';

  if (!log.length) {
    el('incomeLog').innerHTML=`<div class="empty"><div class="ei">💰</div><p>No income logged yet.<br>Record when you receive payment.</p></div>`;
    return;
  }
  el('incomeLog').innerHTML = log.map(e=>{
    const srcObj=S.incomeSources.find(s=>s.label.toLowerCase()===e.source)||{icon:'💰',color:'var(--green)'};
    return `<div class="inc-log-item">
      <div class="inc-log-ico">${srcObj.icon||'💰'}</div>
      <div class="inc-log-body">
        <div class="inc-log-name">${esc(e.label||e.source)}</div>
        <div class="inc-log-sub">${e.source} · ${new Date(e.date+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}${e.note?' · '+esc(e.note):''}</div>
      </div>
      <div class="inc-log-amt" style="font-size:.7rem;color:var(--ink3);">Received</div>
      <button class="tx-del" style="opacity:1" onclick="delIncome(${e.id})" title="Delete">✕</button>
    </div>`;
  }).join('');
}

function logIncome() {
  const src=el('iSrc').value;
  const amt=parseFloat(el('iAmt').value);
  const date=el('iDate').value;
  const note=el('iNote').value.trim();
  if (isNaN(amt)||amt<=0) { toast('Enter valid amount',true); return; }
  if (!date) { toast('Select a date',true); return; }
  const srcLabels={ payment1:'Incoming Payment 1', payment2:'Incoming Payment 2', other:'Other Payment' };
  S.incomeLog.unshift({ id:Date.now(), source:src, label:srcLabels[src]||src, amount:amt, date, note });
  save(); renderIncome(); toast('Income of ₹'+fmt(amt)+' logged','ok');
  el('iAmt').value=''; el('iNote').value='';
}

function delIncome(id) {
  S.incomeLog=S.incomeLog.filter(e=>e.id!==id);
  save(); renderIncome(); toast('Removed');
}

