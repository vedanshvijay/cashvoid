/* ════════════════════════════════════════════════════════════════════
   UTILS
════════════════════════════════════════════════════════════════════ */
function renderAll() {
  if (curView==='dashboard')    { initCharts(); renderDashboard(); }
  if (curView==='transactions') renderTxView();
  if (curView==='budget')       renderBudget();
  if (curView==='income')       renderIncome();
  if (curView==='goals')        renderGoals();
  if (curView==='emi')          renderEMI();
  if (curView==='lent')         renderLent();
  if (curView==='settings')     renderSettings();
  if (curView==='ai')           PaisaAI.renderView();
  if (typeof PaisaAI !== 'undefined') PaisaAI.checkNotifications();
  checkLoanReminders(true);
}

function monthExp(ref) {
  const y=(ref||curMonth).getFullYear(), m=(ref||curMonth).getMonth();
  return S.expenses.filter(e=>{ const d=new Date(e.date); return d.getFullYear()===y&&d.getMonth()===m; });
}
function sameMonth(ds,ref) {
  const d=new Date(ds); const r=ref||curMonth;
  return d.getFullYear()===r.getFullYear()&&d.getMonth()===r.getMonth();
}
function today() { return new Date().toISOString().split('T')[0]; }
function isoDate(d) { return d.toISOString().split('T')[0]; }
function isToday(ds) { return ds===today(); }
function isYest(ds) { const d=new Date(); d.setDate(d.getDate()-1); return ds===isoDate(d); }
function fmt(n) { return Math.round(n).toLocaleString('en-IN'); }
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function el(id) { return document.getElementById(id); }
function nth(n) { const s=['th','st','nd','rd']; const v=n%100; return s[(v-20)%10]||s[v]||s[0]; }
function parseDate(s) {
  if (!s) return null;
  const m1=s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if(m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
  const m2=s.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/); if(m2) return `${m2[3]}-${m2[2]}-${m2[1]}`;
  return null;
}
function dlFile(content,type,name) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name; a.click();
}
function toast(msg,type=false) {
  const t=el('toast');
  t.textContent=msg;
  t.className='toast show'+(type==='ok'?' ok':type?' err':'');
  setTimeout(()=>t.classList.remove('show'),2800);
}

