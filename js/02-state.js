
/* ════════════════════════════════════════════════════════════════════
   STATE
════════════════════════════════════════════════════════════════════ */
const DEF = {
  balance: 0,
  expenses: [],
  incomeLog: [],
  bankAccounts: [
    { id:1, name:'Primary Bank', balance:0 },
  ],
  incomeSources: [
    { id:1, label:'Incoming Payment 1', icon:'🏢', amount:40000, dayOfMonth:7,  color:'#1a5ce8' },
    { id:2, label:'Incoming Payment 2', icon:'💻', amount:38000, dayOfMonth:10, color:'#1a8c4e' },
  ],
  budgets: { food:8000, transport:3000, shopping:6000, bills:6000, health:3000, entertainment:3000, investment:15000, other:4000 },
  goals: [],
  emis: [],
  recurring: [],
  lent: [],
  darkMode: false,
  savingsGoalPct: 20,
  ai: {
    apiKey: '',
    model: 'gpt-4o-mini',
    grokApiKey: '',
    grokModel: 'grok-4.20-reasoning',
    grokVisionModel: 'grok-4.3',
    city: 'Vadodara',
    proactive: true,
    notifications: true,
    chatHistory: [],
    memory: { weaknesses: [], goals: [], notes: [] },
    battle: { streak: 0, lastCleanDay: '', badges: [], challenges: [] },
    seenNotifs: [],
  },
};
let S = JSON.parse(JSON.stringify(DEF));

function activeDataKey() {
  if (typeof Auth !== 'undefined' && typeof Auth.getActiveDataKey === 'function') {
    return Auth.getActiveDataKey();
  }
  return KEY;
}

function canMigrateLegacyDataToCurrentUser() {
  const migratedForKey = 'cashvoid_legacy_migrated_user_v1';
  const doneFor = localStorage.getItem(migratedForKey);
  const me = (typeof Auth !== 'undefined' && typeof Auth.getCurrentUser === 'function') ? Auth.getCurrentUser() : null;
  if (!me) return false;
  if (doneFor) return doneFor === me.id;
  // Only first admin user should absorb old single-user data.
  const isFirstAdmin = me.role === 'admin';
  if (isFirstAdmin) localStorage.setItem(migratedForKey, me.id);
  return isFirstAdmin;
}

function storageOk() {
  try {
    const t = '__cashvoid_test__';
    localStorage.setItem(t, '1');
    localStorage.removeItem(t);
    return true;
  } catch { return false; }
}

function save() {
  if (typeof KEY === 'undefined') {
    console.error('CashVoid: KEY missing — check js/01-config.js loaded');
    toast('Save failed (config error)', true);
    return false;
  }
  if (!storageOk()) {
    toast('Cannot save — enable cookies / exit private browsing', true);
    return false;
  }
  try {
    localStorage.setItem(activeDataKey(), JSON.stringify(S));
    return true;
  } catch (e) {
    console.error('CashVoid save failed:', e);
    toast('Save failed: ' + (e.message || 'storage full'), true);
    return false;
  }
}

function applyLoadedState(p) {
  S = { ...DEF, ...p };
  S.expenses = Array.isArray(p.expenses) ? p.expenses : [];
  S.incomeLog = Array.isArray(p.incomeLog) ? p.incomeLog : [];
  if (!Array.isArray(p.bankAccounts) || !p.bankAccounts.length) {
    S.bankAccounts = [{ id: 1, name: 'Primary Bank', balance: parseFloat(p.balance) || 0 }];
  } else {
    S.bankAccounts = p.bankAccounts;
  }
  S.goals = Array.isArray(p.goals) ? p.goals : [];
  S.emis = Array.isArray(p.emis) ? p.emis : [];
  S.recurring = Array.isArray(p.recurring) ? p.recurring : [];
  S.lent = Array.isArray(p.lent) ? p.lent : [];
  S.incomeSources = Array.isArray(p.incomeSources) && p.incomeSources.length ? p.incomeSources : DEF.incomeSources;
  S.budgets = { ...DEF.budgets, ...(p.budgets || {}) };
  S.ai = { ...DEF.ai, ...(p.ai || {}) };
  S.ai.memory = { ...DEF.ai.memory, ...(S.ai.memory || {}) };
  S.ai.battle = { ...DEF.ai.battle, ...(S.ai.battle || {}) };
  if (p.savingsGoalPct != null) S.savingsGoalPct = p.savingsGoalPct;
  if (p.darkMode != null) S.darkMode = !!p.darkMode;
  syncBalanceFromBanks();
}

function load() {
  if (typeof KEY === 'undefined') {
    console.error('CashVoid: KEY missing — check js/01-config.js loaded');
    return false;
  }
  if (!storageOk()) {
    toast('Cannot load saved data — storage blocked in this browser', true);
    return false;
  }
  try {
    const scopedKey = activeDataKey();
    let d = localStorage.getItem(scopedKey);
    if (!d && scopedKey !== KEY) {
      const legacy = localStorage.getItem(KEY);
      if (legacy && canMigrateLegacyDataToCurrentUser()) {
        d = legacy;
        localStorage.setItem(scopedKey, legacy);
      }
    }
    if (d) {
      applyLoadedState(JSON.parse(d));
    }
    if (typeof ChatStore !== 'undefined') ChatStore.load();
    return true;
  } catch (e) {
    console.error('CashVoid load failed:', e);
    toast('Saved data corrupted — starting fresh (export backup if you have one)', true);
    return false;
  }
}

function getSavingsGoalPct() {
  const n = parseFloat(S.savingsGoalPct);
  return isNaN(n) ? 20 : Math.min(80, Math.max(5, n));
}

function getSavingsRate() {
  const income = S.incomeSources.reduce((s, x) => s + x.amount, 0);
  const spent = monthExp(curMonth).reduce((s, e) => s + e.amount, 0);
  return income > 0 ? ((income - spent) / income) * 100 : 0;
}

function totalBankBalance() {
  return (S.bankAccounts || []).reduce((s, a) => s + (parseFloat(a.balance) || 0), 0);
}

function syncBalanceFromBanks() {
  S.balance = totalBankBalance();
}

function primaryBank() {
  return (S.bankAccounts && S.bankAccounts.length) ? S.bankAccounts[0] : null;
}

function nextPaymentDate(dayOfMonth) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const thisMonthDays = new Date(y, m + 1, 0).getDate();
  const clamped = Math.min(Math.max(1, dayOfMonth || 1), thisMonthDays);
  let d = new Date(y, m, clamped);
  if (d < new Date(y, m, now.getDate())) {
    const ny = m === 11 ? y + 1 : y;
    const nm = (m + 1) % 12;
    const nextMonthDays = new Date(ny, nm + 1, 0).getDate();
    d = new Date(ny, nm, Math.min(clamped, nextMonthDays));
  }
  return d;
}

function setSavingsGoalPct(v) {
  const n = Math.min(80, Math.max(5, parseFloat(v) || 20));
  S.savingsGoalPct = n;
  save();
  ['savingsGoalSlider', 'savingsGoalSliderGoals'].forEach(id => { const e = el(id); if (e) e.value = n; });
  ['savingsGoalInput', 'savingsGoalInputGoals'].forEach(id => { const e = el(id); if (e) e.value = n; });
  ['goalsPctDisplay', 'settingsPctDisplay'].forEach(id => {
    const e = el(id);
    if (e) e.innerHTML = n + '<span>%</span>';
  });
  if (typeof PaisaAI !== 'undefined') {
    PaisaAI.updateDashboardWidgets();
    PaisaAI.updateGoalBar();
  }
  renderDashboard();
  if (curView === 'goals') renderGoals();
}
