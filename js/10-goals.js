/* ════════════════════════════════════════════════════════════════════
   GOALS
════════════════════════════════════════════════════════════════════ */
function renderGoals() {
  const g = getSavingsGoalPct();
  const rate = getSavingsRate();
  if (el('savingsGoalSliderGoals')) el('savingsGoalSliderGoals').value = g;
  if (el('savingsGoalInputGoals')) el('savingsGoalInputGoals').value = g;
  if (el('goalsPctDisplay')) el('goalsPctDisplay').innerHTML = g + '<span>%</span>';
  const st = el('goalsSavingsStatus');
  if (st) {
    const on = rate >= g;
    st.className = 'gtc-status ' + (on ? 'on-track' : 'behind');
    st.innerHTML = on
      ? 'This month you\'re at <strong>' + rate.toFixed(1) + '%</strong> saved — on track for your <strong>' + g + '%</strong> goal.'
      : 'This month <strong>' + rate.toFixed(1) + '%</strong> saved — you wanted <strong>' + g + '%</strong>. Step it up.';
  }
  if (!S.goals.length) {
    el('goalsGrid').innerHTML=`<div class="empty" style="grid-column:1/-1;"><div class="ei">🏆</div><p>No goals yet.<br>Add your first savings goal above.</p></div>`;
    return;
  }
  el('goalsGrid').innerHTML=S.goals.map(g=>{
    const pct=g.target>0?Math.min(100,g.saved/g.target*100):0;
    const remain=Math.max(0,g.target-g.saved);
    return `<div class="goal-card">
      <div class="goal-emoji">${g.emoji||'🎯'}</div>
      <div class="goal-name">${esc(g.name)}</div>
      <div class="goal-target">Target: ₹${fmt(g.target)}</div>
      <div class="goal-prog"><div class="goal-fill" style="width:${pct}%"></div></div>
      <div class="goal-meta">
        <span>₹${fmt(g.saved)} saved</span>
        <span>${pct.toFixed(0)}%</span>
      </div>
      <div style="font-size:.65rem;color:var(--ink3);font-family:var(--font-mono);margin-top:4px;">₹${fmt(remain)} remaining</div>
      <div class="goal-actions">
        <button class="btn btn-green btn-sm" onclick="openGoalModal(${g.id},'${esc(g.name)}')">+ Add</button>
        <button class="btn btn-ghost-red btn-sm" onclick="delGoal(${g.id})">Remove</button>
      </div>
    </div>`;
  }).join('');
}

function addGoal() {
  const name=el('gName').value.trim();
  const target=parseFloat(el('gTarget').value);
  const emoji=el('gEmoji').value.trim()||'🎯';
  if (!name) { toast('Enter goal name',true); return; }
  if (isNaN(target)||target<=0) { toast('Enter valid target',true); return; }
  S.goals.push({ id:Date.now(), name, target, saved:0, emoji });
  save(); renderGoals(); toast('Goal created: '+name,'ok');
  el('gName').value=''; el('gTarget').value=''; el('gEmoji').value='';
}

function delGoal(id) {
  if (!confirm('Delete this goal?')) return;
  S.goals=S.goals.filter(g=>g.id!==id);
  save(); renderGoals(); toast('Goal removed');
}

function openGoalModal(id,name) {
  el('goalModalTitle').textContent='Add to "'+name+'"';
  el('goalModalId').value=id;
  el('goalContrib').value='';
  el('goalModal').classList.remove('hidden');
  setTimeout(()=>el('goalContrib').focus(),300);
}
function closeGoalModal() { el('goalModal').classList.add('hidden'); }
function goalModalOverlay(e) { if(e.target===el('goalModal')) closeGoalModal(); }

function contributeGoal() {
  const id=parseInt(el('goalModalId').value);
  const amt=parseFloat(el('goalContrib').value);
  if (isNaN(amt)||amt<=0) { toast('Enter valid amount',true); return; }
  const g=S.goals.find(x=>x.id===id);
  if (!g) return;
  g.saved+=amt;
  save(); closeGoalModal(); renderGoals();
  toast('₹'+fmt(amt)+' added to goal!','ok');
}

