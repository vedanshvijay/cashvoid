/* ════════════════════════════════════════════════════════════════════
   LENT MONEY
════════════════════════════════════════════════════════════════════ */
function loanOutstanding(loan) {
  return Math.max(0, (loan.amount || 0) - (loan.repaid || 0));
}

function activeLoans() {
  return (S.lent || []).filter(l => loanOutstanding(l) > 0);
}

function populateLentBanks() {
  const sel = el('lentBank');
  if (!sel) return;
  sel.innerHTML = S.bankAccounts.map(b =>
    `<option value="${b.id}">${esc(b.name)} · ₹${fmt(b.balance)}</option>`
  ).join('');
}

function addLent() {
  const person = el('lentPerson')?.value.trim();
  const amt = parseFloat(el('lentAmt')?.value);
  const lentDate = el('lentDate')?.value || today();
  const dueDate = el('lentDue')?.value;
  const bankId = parseInt(el('lentBank')?.value, 10);
  const note = el('lentNote')?.value.trim();
  const remindBefore = parseInt(el('lentRemind')?.value, 10) || 1;

  if (!person) { toast('Enter who you lent money to', true); return; }
  if (isNaN(amt) || amt <= 0) { toast('Enter valid amount', true); return; }
  if (!dueDate) { toast('Pick a return-by date for reminders', true); return; }
  if (dueDate < lentDate) { toast('Return date cannot be before lent date', true); return; }

  const bank = S.bankAccounts.find(b => b.id === bankId) || S.bankAccounts[0];
  if (!bank) { toast('Add a bank account in Settings first', true); return; }
  if (bank.balance < amt) {
    toast('Not enough balance in ' + bank.name + ' (₹' + fmt(bank.balance) + ')', true);
    return;
  }

  bank.balance -= amt;
  syncBalanceFromBanks();
  S.lent.unshift({
    id: Date.now(),
    person,
    amount: amt,
    repaid: 0,
    lentDate,
    dueDate,
    bankId: bank.id,
    note,
    remindBefore,
    status: 'active',
  });
  save();
  renderLent();
  renderDashboard();
  renderBanks();
  toast('Lent ₹' + fmt(amt) + ' to ' + person + ' · deducted from ' + bank.name, 'ok');

  el('lentPerson').value = '';
  el('lentAmt').value = '';
  el('lentNote').value = '';
  const d = new Date();
  d.setDate(d.getDate() + 7);
  el('lentDue').value = isoDate(d);
}

function markLentRepaid(id) {
  const loan = S.lent.find(l => l.id === id);
  if (!loan) return;
  const out = loanOutstanding(loan);
  if (out <= 0) return;

  const bank = S.bankAccounts.find(b => b.id === loan.bankId) || S.bankAccounts[0];
  if (bank) bank.balance += out;
  loan.repaid = loan.amount;
  loan.status = 'repaid';
  loan.repaidDate = today();
  syncBalanceFromBanks();
  save();
  renderLent();
  renderDashboard();
  renderBanks();
  toast(loan.person + ' marked returned · ₹' + fmt(out) + ' added back', 'ok');
}

function partialLentRepay(id) {
  const loan = S.lent.find(l => l.id === id);
  if (!loan) return;
  const out = loanOutstanding(loan);
  const raw = prompt('How much did ' + loan.person + ' return? (₹)', String(out));
  if (raw === null) return;
  const paid = parseFloat(String(raw).replace(/,/g, ''));
  if (isNaN(paid) || paid <= 0) { toast('Invalid amount', true); return; }
  if (paid > out) { toast('Cannot exceed outstanding ₹' + fmt(out), true); return; }

  const bank = S.bankAccounts.find(b => b.id === loan.bankId) || S.bankAccounts[0];
  if (bank) bank.balance += paid;
  loan.repaid = (loan.repaid || 0) + paid;
  if (loanOutstanding(loan) <= 0) {
    loan.status = 'repaid';
    loan.repaidDate = today();
  }
  syncBalanceFromBanks();
  save();
  renderLent();
  renderDashboard();
  renderBanks();
  toast('₹' + fmt(paid) + ' received from ' + loan.person, 'ok');
}

function deleteLent(id) {
  const loan = S.lent.find(l => l.id === id);
  if (!loan) return;
  if (!confirm('Remove this loan record' + (loanOutstanding(loan) > 0 ? ' and restore ₹' + fmt(loanOutstanding(loan)) + ' to your account?' : '?'))) return;

  const out = loanOutstanding(loan);
  if (out > 0) {
    const bank = S.bankAccounts.find(b => b.id === loan.bankId) || S.bankAccounts[0];
    if (bank) bank.balance += out;
    syncBalanceFromBanks();
  }
  S.lent = S.lent.filter(l => l.id !== id);
  save();
  renderLent();
  renderDashboard();
  renderBanks();
  toast('Loan record removed');
}

function loanDueStatus(loan) {
  const out = loanOutstanding(loan);
  if (out <= 0) return 'repaid';
  const due = loan.dueDate;
  const td = today();
  if (due < td) return 'overdue';
  const remindStart = new Date(due + 'T12:00:00');
  remindStart.setDate(remindStart.getDate() - (loan.remindBefore || 1));
  const rs = isoDate(remindStart);
  if (td >= rs && td <= due) return 'due-soon';
  return 'active';
}

function getLoanReminders() {
  const notes = [];
  activeLoans().forEach(loan => {
    const out = loanOutstanding(loan);
    const st = loanDueStatus(loan);
    const dueFmt = new Date(loan.dueDate + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    if (st === 'overdue') {
      notes.push({ loan, msg: loan.person + ' owes ₹' + fmt(out) + ' — overdue since ' + dueFmt, urgent: true });
    } else if (st === 'due-soon') {
      notes.push({ loan, msg: loan.person + ' owes ₹' + fmt(out) + ' — due ' + dueFmt, urgent: loan.dueDate === today() });
    }
  });
  return notes;
}

function updateLentNavBadge() {
  const reminders = getLoanReminders();
  const badge = el('lentNavBadge');
  if (badge) {
    if (reminders.length) {
      badge.style.display = '';
      badge.textContent = reminders.length > 9 ? '9+' : String(reminders.length);
    } else {
      badge.style.display = 'none';
    }
  }
}

function renderLentDashboardAlert() {
  const box = el('dashLentAlert');
  if (!box) return;
  const reminders = getLoanReminders();
  if (!reminders.length) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = `
    <div class="card-label" style="margin-bottom:8px;">🤝 Money you lent</div>
    ${reminders.slice(0, 3).map(r => `
      <div class="lent-remind ${r.urgent ? 'urgent' : ''}" style="margin-bottom:6px;">${esc(r.msg)}</div>
    `).join('')}
    <button class="btn btn-outline btn-sm btn-full" style="margin-top:8px;" onclick="goto('lent', document.querySelector('.sl[data-v=lent]'))">Open Lent panel</button>
  `;
  updateLentNavBadge();
}

function requestLoanNotifPermission() {
  if (!('Notification' in window)) {
    toast('Browser notifications not supported', true);
    return;
  }
  Notification.requestPermission().then(p => {
    toast(p === 'granted' ? 'Reminders enabled' : 'Notifications blocked', p === 'granted' ? 'ok' : true);
  });
}

function fireLoanNotifications() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reminders = getLoanReminders();
  reminders.forEach(r => {
    const rawKey = 'cashvoid_loan_remind_' + r.loan.id + '_' + today();
    const key = (typeof Auth !== 'undefined' && typeof Auth.getScopedKey === 'function')
      ? Auth.getScopedKey(rawKey)
      : rawKey;
    if (localStorage.getItem(key)) return;
    try {
      new Notification('CashVoid · Lent money', { body: r.msg, tag: 'loan-' + r.loan.id });
      localStorage.setItem(key, '1');
    } catch (_) {}
  });
}

function checkLoanReminders(silent) {
  const reminders = getLoanReminders();
  updateLentNavBadge();
  renderLentDashboardAlert();
  if (!silent && reminders.length) {
    const top = reminders[0];
    toast(top.msg, top.urgent ? true : false);
  }
  fireLoanNotifications();
}

function renderLent() {
  populateLentBanks();
  if (el('lentDate') && !el('lentDate').value) el('lentDate').value = today();
  if (el('lentDue') && !el('lentDue').value) {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    el('lentDue').value = isoDate(d);
  }

  const active = activeLoans();
  const outTotal = active.reduce((s, l) => s + loanOutstanding(l), 0);
  const dueSoon = active.filter(l => loanDueStatus(l) === 'due-soon' || loanDueStatus(l) === 'overdue').length;

  if (el('lentOutTotal')) el('lentOutTotal').textContent = '₹' + fmt(outTotal);
  if (el('lentActiveCount')) el('lentActiveCount').textContent = active.length;
  if (el('lentDueCount')) el('lentDueCount').textContent = dueSoon;

  const list = el('lentList');
  if (!list) return;

  const sorted = [...(S.lent || [])].sort((a, b) => {
    const sa = loanDueStatus(a) === 'overdue' ? 0 : loanDueStatus(a) === 'due-soon' ? 1 : 2;
    const sb = loanDueStatus(b) === 'overdue' ? 0 : loanDueStatus(b) === 'due-soon' ? 1 : 2;
    if (sa !== sb) return sa - sb;
    return (a.dueDate || '').localeCompare(b.dueDate || '');
  });

  if (!sorted.length) {
    list.innerHTML = `<div class="empty"><div class="ei">🤝</div><p>No loans tracked yet.<br>Lend money above — balance updates automatically.</p></div>`;
    checkLoanReminders(true);
    return;
  }

  list.innerHTML = sorted.map(loan => {
    const out = loanOutstanding(loan);
    const st = loanDueStatus(loan);
    const bank = S.bankAccounts.find(b => b.id === loan.bankId);
    const lentFmt = new Date(loan.lentDate + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const dueFmt = new Date(loan.dueDate + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const repaid = out <= 0;
    let remindTxt = '';
    if (!repaid) {
      if (st === 'overdue') remindTxt = '⚠️ Overdue — ask for ₹' + fmt(out) + ' now';
      else if (loan.dueDate === today()) remindTxt = '🔔 Due today — ₹' + fmt(out);
      else if (st === 'due-soon') remindTxt = '⏳ Due ' + dueFmt + ' · ₹' + fmt(out) + ' outstanding';
      else remindTxt = 'Return by ' + dueFmt;
    }

    return `<div class="lent-card ${st} ${repaid ? 'repaid' : ''}">
      <div class="lent-head">
        <div>
          <div class="lent-person">${esc(loan.person)}</div>
          <div class="lent-meta">Lent ${lentFmt} · ${bank ? esc(bank.name) : 'Account'}</div>
        </div>
        <div class="lent-amt">${repaid ? '✓ ' : ''}₹${fmt(loan.amount)}</div>
      </div>
      ${loan.note ? `<div style="font-size:.72rem;color:var(--ink2);margin-bottom:8px;">${esc(loan.note)}</div>` : ''}
      ${!repaid ? `<div class="lent-remind ${st === 'overdue' || loan.dueDate === today() ? 'urgent' : ''}">${remindTxt}</div>
        ${loan.repaid > 0 ? `<div class="lent-meta" style="margin-top:6px;">Repaid ₹${fmt(loan.repaid)} · ₹${fmt(out)} left</div>` : ''}` : `<div class="lent-meta" style="margin-top:6px;color:var(--green);">Fully returned</div>`}
      <div class="lent-actions">
        ${!repaid ? `
          <button class="btn btn-green btn-sm" onclick="markLentRepaid(${loan.id})">Mark returned</button>
          <button class="btn btn-outline btn-sm" onclick="partialLentRepay(${loan.id})">Partial return</button>
        ` : ''}
        <button class="btn btn-ghost-red btn-sm" onclick="deleteLent(${loan.id})">Remove</button>
      </div>
    </div>`;
  }).join('');

  checkLoanReminders(true);
}

