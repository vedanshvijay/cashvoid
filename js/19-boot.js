
/* ════════════════════════════════════════════════════════════════════
   BOOT
════════════════════════════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  if (typeof Auth !== 'undefined' && typeof Auth.initUI === 'function') Auth.initUI();
  if (typeof Auth !== 'undefined' && typeof Auth.initSession === 'function' && !Auth.initSession()) return;
  if (!load()) console.warn('CashVoid: started with default data (nothing loaded from localStorage)');
  applyTheme();
  el('iDate').value=today();
  el('emiStart').value=today();
  initCharts();
  renderDashboard();
  checkLoanReminders(false);
  PaisaAI.init();
  PaisaAI.onAppOpen();
  // check recurring on load
  const recBaseKey = 'paisa_rec_' + today().substring(0,7);
  const appliedKey = (typeof Auth !== 'undefined' && typeof Auth.getScopedKey === 'function')
    ? Auth.getScopedKey(recBaseKey)
    : recBaseKey;
  const applied=localStorage.getItem(appliedKey);
  if (!applied && S.recurring.some(r=>r.active)) {
    // silent auto-apply
    const month=today().substring(0,7);
    const [yy, mm] = month.split('-').map(Number);
    const daysInMonth = new Date(yy, mm, 0).getDate();
    const bank = primaryBank();
    S.recurring.filter(r=>r.active).forEach(r=>{
      const day = Math.max(1, Math.min(daysInMonth, parseInt(r.day, 10) || 1));
      const dateStr=month+'-'+String(day).padStart(2,'0');
      const already=S.expenses.find(e=>e.date===dateStr&&e.desc===r.name&&e.amount===r.amount);
      if (!already && bank && bank.balance >= r.amount) {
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
      }
    });
    syncBalanceFromBanks();
    save();
    localStorage.setItem(appliedKey,'1');
  }
  if (typeof Onboarding !== 'undefined' && typeof Onboarding.startIfNeeded === 'function') {
    setTimeout(() => Onboarding.startIfNeeded(), 280);
  }
});
