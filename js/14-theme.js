/* ════════════════════════════════════════════════════════════════════
   DARK MODE
════════════════════════════════════════════════════════════════════ */
function toggleDark() {
  S.darkMode = !S.darkMode;
  applyTheme();
  save();
}

function applyTheme() {
  document.documentElement.dataset.theme = S.darkMode ? 'dark' : 'light';
  el('darkBtn').textContent = S.darkMode ? '☀️' : '🌙';
  const toggle=el('darkToggle');
  if(toggle) toggle.checked=S.darkMode;
  // re-init charts if needed
  if (chartsReady) {
    chartsReady=false;
    ['cDaily','cCat','cMOM','cMode'].forEach(id=>{
      const canvas=document.getElementById(id);
      if(canvas) { const chart=Chart.getChart(canvas); if(chart) chart.destroy(); }
    });
    initCharts();
    updateCharts();
  }
}

