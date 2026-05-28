/* ════════════════════════════════════════════════════════════════════
   SETTINGS
════════════════════════════════════════════════════════════════════ */
function renderSettings() {
  el('darkToggle').checked = S.darkMode;
  renderBanks();
  renderTxManage();
  renderSrcEdit();
  const g = getSavingsGoalPct();
  ['savingsGoalSlider', 'savingsGoalSliderGoals'].forEach(id => { const e = el(id); if (e) e.value = g; });
  ['savingsGoalInput', 'savingsGoalInputGoals'].forEach(id => { const e = el(id); if (e) e.value = g; });
  ['goalsPctDisplay', 'settingsPctDisplay'].forEach(id => {
    const e = el(id);
    if (e) e.innerHTML = g + '<span>%</span>';
  });
  if (typeof PaisaAI !== 'undefined') PaisaAI.renderSettings();
  renderAdminPanel();
}

function renderBanks() {
  syncBalanceFromBanks();
  const list = el('bankList');
  if (el('bankTotalDisplay')) el('bankTotalDisplay').textContent = '₹' + fmt(totalBankBalance());
  if (!list) return;
  if (!S.bankAccounts.length) {
    list.innerHTML = `<div style="font-size:.72rem;color:var(--ink3);text-align:center;padding:8px;">No bank accounts added yet.</div>`;
    return;
  }
  list.innerHTML = S.bankAccounts.map((a)=>`
    <div class="bank-item">
      <div style="flex:1;min-width:0;">
        <div class="bank-item-name">${esc(a.name || 'Bank Account')}</div>
        <div class="bank-item-sub">Current balance</div>
      </div>
      <input type="number" class="field" value="${a.balance}" min="0" style="width:120px;"
        onchange="updateBankAccount(${a.id}, this.value)"/>
      <button class="btn btn-ghost-red btn-xs" onclick="delBankAccount(${a.id})">Delete</button>
    </div>
  `).join('');
}

function addBankAccount() {
  const name = el('bankName')?.value.trim();
  const bal = parseFloat(el('bankBal')?.value);
  if (!name) { toast('Enter bank/wallet name', true); return; }
  if (isNaN(bal) || bal < 0) { toast('Enter valid balance', true); return; }
  S.bankAccounts.push({ id: Date.now(), name, balance: bal });
  syncBalanceFromBanks();
  save();
  renderSettings();
  renderDashboard();
  toast('Bank account added', 'ok');
  if (el('bankName')) el('bankName').value = '';
  if (el('bankBal')) el('bankBal').value = '';
}

function updateBankAccount(id, val) {
  const a = S.bankAccounts.find(x => x.id === id);
  if (!a) return;
  a.balance = Math.max(0, parseFloat(val) || 0);
  syncBalanceFromBanks();
  save();
  renderDashboard();
  renderBanks();
}

function delBankAccount(id) {
  if (S.bankAccounts.length <= 1) { toast('Keep at least one account', true); return; }
  S.bankAccounts = S.bankAccounts.filter(x => x.id !== id);
  syncBalanceFromBanks();
  save();
  renderSettings();
  renderDashboard();
}

function renderTxManage() {
  const box = el('txManageList');
  if (!box) return;
  const recent = [...S.expenses].sort((a,b)=>b.date.localeCompare(a.date)).slice(0, 25);
  if (!recent.length) {
    box.innerHTML = `<div style="font-size:.72rem;color:var(--ink3);padding:8px;text-align:center;">No transactions available.</div>`;
    return;
  }
  box.innerHTML = recent.map((e)=>{
    const cat = C[e.category] || C.other;
    return `<div class="manage-tx-item">
      <div style="min-width:0;flex:1;">
        <div style="font-size:.74rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${cat.ico} ${esc(e.desc)}</div>
        <div style="font-size:.62rem;color:var(--ink3);font-family:var(--font-mono);">${new Date(e.date+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
      </div>
      <div style="font-family:var(--font-mono);font-size:.72rem;color:var(--ink);">₹${fmt(e.amount)}</div>
      <button class="btn btn-ghost-red btn-xs" onclick="delTx(${e.id})">Delete</button>
    </div>`;
  }).join('');
}

function renderSrcEdit() {
  el('srcEditList').innerHTML = S.incomeSources.map(src=>`
    <div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--bdr);">
      <span style="font-size:1.1rem;">${src.icon}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:.78rem;font-weight:600;color:var(--ink);">${src.label}</div>
        <div style="font-size:.68rem;color:var(--ink3);margin-top:2px;">Payday: day ${src.dayOfMonth} · requires password to edit</div>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <input type="number" class="field" value="${src.amount}" min="0" style="font-size:.72rem;"
            id="srcAmt_${src.id}"/>
          <button class="btn btn-outline btn-xs" onclick="updateSrc(${src.id}, document.getElementById('srcAmt_${src.id}').value)">Save</button>
        </div>
      </div>
      <div style="font-size:.62rem;color:var(--ink3);font-family:var(--font-mono);">${nextPaymentDate(src.dayOfMonth).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
    </div>`).join('');
}

async function updateSrc(id,val) {
  const pwd = prompt('Enter your account password to update salary/income amount:');
  if (!pwd) { toast('Update cancelled', true); return; }
  if (typeof Auth !== 'undefined' && typeof Auth.verifyCurrentPassword === 'function') {
    const ok = await Auth.verifyCurrentPassword(pwd);
    if (!ok) { toast('Wrong password', true); return; }
  }
  const src=S.incomeSources.find(s=>s.id===id);
  const amt = parseFloat(val);
  if (!src || isNaN(amt) || amt < 0) { toast('Enter valid amount', true); return; }
  src.amount=amt;
  save(); toast('Income source updated','ok');
  renderDashboard();
  renderGoals();
  renderSrcEdit();
}

function renderAdminPanel() {
  const sec = el('adminSection');
  const list = el('adminUsersList');
  if (!sec || !list) return;
  const me = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
  if (!me || me.role !== 'admin') {
    sec.style.display = 'none';
    return;
  }
  sec.style.display = 'block';
  const users = (typeof Auth !== 'undefined' && typeof Auth.listUsers === 'function') ? Auth.listUsers() : [];
  if (!users.length) {
    list.innerHTML = '<div class="sr-sub">No users found.</div>';
    return;
  }
  list.innerHTML = users.map((u) => `
    <div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--bdr);">
      <div>
        <div style="font-size:.73rem;color:var(--ink);font-weight:600;">${esc(u.name)}</div>
        <div style="font-size:.63rem;color:var(--ink3);font-family:var(--font-mono);">${esc(u.email)}</div>
      </div>
      <div style="font-size:.62rem;color:var(--ink3);font-family:var(--font-mono);">${u.role}</div>
    </div>
  `).join('');
}

