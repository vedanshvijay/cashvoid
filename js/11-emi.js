/* ════════════════════════════════════════════════════════════════════
   EMI
════════════════════════════════════════════════════════════════════ */
function renderEMI() {
  if (!S.emis.length) {
    el('emiList').innerHTML=`<div class="empty"><div class="ei">🔄</div><p>No EMIs tracked.</p></div>`;
  } else {
    el('emiList').innerHTML=S.emis.map(e=>{
      const start=new Date(e.startDate);
      const now=new Date();
      const paidMonths=Math.max(0,(now.getFullYear()-start.getFullYear())*12+(now.getMonth()-start.getMonth()));
      const remMonths=Math.max(0,e.tenure-paidMonths);
      const pct=e.tenure>0?Math.min(100,paidMonths/e.tenure*100):100;
      const remAmt=remMonths*e.emiAmount;
      return `<div class="emi-card">
        <div class="flex-between">
          <div class="emi-name">${esc(e.name)}</div>
          <button class="tx-del" style="opacity:1" onclick="delEMI(${e.id})">✕</button>
        </div>
        <div class="emi-amt-row">
          <div class="emi-monthly">₹${fmt(e.emiAmount)}</div>
          <div class="emi-sub">/month</div>
        </div>
        <div class="emi-prog"><div class="emi-prog-fill" style="width:${pct}%"></div></div>
        <div class="emi-meta">
          <span>${paidMonths} of ${e.tenure} paid</span>
          <span>${remMonths} months left</span>
        </div>
        <div style="font-size:.65rem;color:var(--ink3);font-family:var(--font-mono);margin-top:4px;">
          ₹${fmt(remAmt)} remaining · Total: ₹${fmt(e.totalAmount||e.emiAmount*e.tenure)}
        </div>
      </div>`;
    }).join('');
  }

  // Recurring
  if (!S.recurring.length) {
    el('recList').innerHTML=`<div class="empty" style="padding:20px;"><div class="ei">🔄</div><p>No recurring expenses.</p></div>`;
  } else {
    el('recList').innerHTML=S.recurring.map(r=>{
      const cat=C[r.category]||C.other;
      return `<div class="rec-item">
        <div class="rec-ico">${cat.ico}</div>
        <div class="rec-body">
          <div class="rec-name">${esc(r.name)}</div>
          <div class="rec-meta">${cat.label} · ${r.mode} · Every ${r.day}${nth(r.day)}</div>
        </div>
        <div class="rec-amt">₹${fmt(r.amount)}</div>
        <label class="toggle-switch">
          <input type="checkbox" ${r.active?'checked':''} onchange="toggleRec(${r.id})"/>
          <div class="toggle-track"></div>
        </label>
        <button class="tx-del" style="opacity:1;margin-left:2px;" onclick="delRec(${r.id})">✕</button>
      </div>`;
    }).join('');
  }
}

function addEMI() {
  const name=el('emiName').value.trim();
  const emiAmt=parseFloat(el('emiAmt').value);
  const total=parseFloat(el('emiTotal').value)||0;
  const start=el('emiStart').value;
  const tenure=parseInt(el('emiTenure').value);
  if (!name) { toast('Enter EMI name',true); return; }
  if (isNaN(emiAmt)||emiAmt<=0) { toast('Enter EMI amount',true); return; }
  if (!start) { toast('Select start date',true); return; }
  if (isNaN(tenure)||tenure<=0) { toast('Enter tenure',true); return; }
  S.emis.push({ id:Date.now(), name, emiAmount:emiAmt, totalAmount:total||emiAmt*tenure, startDate:start, tenure });
  save(); renderEMI(); toast('EMI added: '+name,'ok');
  el('emiName').value=''; el('emiAmt').value=''; el('emiTotal').value='';
  el('emiStart').value=''; el('emiTenure').value='';
}

function delEMI(id) {
  S.emis=S.emis.filter(e=>e.id!==id);
  save(); renderEMI(); toast('EMI removed');
}

function addRecurring() {
  const name=el('recName').value.trim();
  const amt=parseFloat(el('recAmt').value);
  const day=parseInt(el('recDay').value);
  const cat=el('recCat').value;
  const mode=el('recMode').value;
  if (!name) { toast('Enter name',true); return; }
  if (isNaN(amt)||amt<=0) { toast('Enter amount',true); return; }
  if (isNaN(day)||day<1||day>31) { toast('Enter valid day (1-31)',true); return; }
  S.recurring.push({ id:Date.now(), name, amount:amt, day, category:cat, mode, active:true });
  save(); renderEMI(); toast(name+' added to recurring','ok');
  el('recName').value=''; el('recAmt').value=''; el('recDay').value='';
}

function delRec(id) {
  S.recurring=S.recurring.filter(r=>r.id!==id);
  save(); renderEMI(); toast('Removed');
}

function toggleRec(id) {
  const r=S.recurring.find(x=>x.id===id);
  if(r) r.active=!r.active;
  save();
}

function applyRecurring() {
  const active=S.recurring.filter(r=>r.active);
  if (!active.length) { toast('No active recurring expenses',true); return; }
  const month=today().substring(0,7);
  const [yy, mm] = month.split('-').map(Number);
  const daysInMonth = new Date(yy, mm, 0).getDate();
  const bank = primaryBank();
  if (!bank) { toast('Add a bank account in Settings first', true); return; }
  let added=0;
  let skipped=0;
  active.forEach(r=>{
    const day = Math.max(1, Math.min(daysInMonth, parseInt(r.day, 10) || 1));
    const dateStr=month+'-'+String(day).padStart(2,'0');
    const already=S.expenses.find(e=>e.date===dateStr&&e.desc===r.name&&e.amount===r.amount);
    if (!already && bank.balance >= r.amount) {
      bank.balance -= r.amount;
      S.expenses.unshift({
        id:Date.now()+Math.random(),
        desc:r.name,
        amount:r.amount,
        category:r.category,
        date:dateStr,
        mode:r.mode,
        note:'Auto-recurring',
        bankId: bank.id,
      });
      added++;
    } else if (!already) {
      skipped++;
    }
  });
  syncBalanceFromBanks();
  save(); renderAll();
  if (added > 0 && skipped === 0) {
    toast(added+' recurring expenses added','ok');
  } else if (added > 0 && skipped > 0) {
    toast(added+' added, '+skipped+' skipped (insufficient balance)', true);
  } else if (skipped > 0) {
    toast('Recurring skipped: insufficient balance', true);
  } else {
    toast('Already applied this month', false);
  }
}

