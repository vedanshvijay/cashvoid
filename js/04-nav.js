
/* ════════════════════════════════════════════════════════════════════
   NAVIGATION
════════════════════════════════════════════════════════════════════ */
let curView = 'dashboard';
let curMonth = new Date();
let txFilter = 'all';
let selectedCat = 'food';

function goto(v, el) {
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));
  document.getElementById('view-'+v).classList.add('active');
  document.querySelectorAll('.sl').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.sl[data-v="'+v+'"]').forEach(x=>x.classList.add('active'));
  curView = v;
  if (v==='dashboard') { initCharts(); renderDashboard(); }
  if (v==='transactions') renderTxView();
  if (v==='budget') renderBudget();
  if (v==='income') renderIncome();
  if (v==='goals') renderGoals();
  if (v==='emi') renderEMI();
  if (v==='lent') renderLent();
  if (v==='ai') PaisaAI.renderView();
  if (v==='settings') renderSettings();
  return false;
}
