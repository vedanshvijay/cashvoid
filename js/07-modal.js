/* ════════════════════════════════════════════════════════════════════
   MODAL / QUICK ADD
════════════════════════════════════════════════════════════════════ */
function buildCatQuick() {
  el('catQuick').innerHTML = Object.entries(C).map(([k,v])=>
    `<div class="cq-btn ${k===selectedCat?'sel':''}" onclick="selectCat('${k}',this)">
      <span class="cq-ico">${v.ico}</span><span>${v.label}</span>
    </div>`).join('');
}
function selectCat(k,elem) {
  selectedCat=k;
  document.querySelectorAll('.cq-btn').forEach(x=>x.classList.remove('sel'));
  elem.classList.add('sel');
}
function openAddModal() {
  el('mDate').value=today();
  el('mDesc').value='';
  el('mAmt').value='';
  el('mNote').value='';
  buildCatQuick();
  el('addModal').classList.remove('hidden');
  setTimeout(()=>el('mAmt').focus(),300);
}
function closeModal() { el('addModal').classList.add('hidden'); }
function modalOverlayClick(e) { if(e.target===el('addModal')) closeModal(); }

function submitModal() {
  const desc=el('mDesc').value.trim();
  const amt=parseFloat(el('mAmt').value);
  const date=el('mDate').value;
  const mode=el('mMode').value;
  const note=el('mNote').value.trim();
  if (!desc) { toast('Enter description',true); return; }
  if (isNaN(amt)||amt<=0) { toast('Enter valid amount',true); return; }
  if (!date) { toast('Select a date',true); return; }

  const bank = primaryBank();
  if (!bank) { toast('Add a bank account in Settings first', true); return; }
  if (bank.balance < amt) {
    toast('Not enough balance in ' + bank.name + ' (₹' + fmt(bank.balance) + ' available)', true);
    return;
  }
  bank.balance -= amt;
  syncBalanceFromBanks();

  const aiTag = typeof PaisaAI !== 'undefined' ? PaisaAI.classifyExpense({ desc, amount: amt, category: selectedCat }) : null;
  S.expenses.unshift({ id:Date.now(), desc, amount:amt, category:selectedCat, date, mode, note, aiTag, bankId: bank.id });
  save(); renderAll();
  if (typeof PaisaAI !== 'undefined') PaisaAI.onExpenseAdded({ desc, amount: amt, category: selectedCat, aiTag });
  toast('Added ₹'+fmt(amt)+' — deducted from '+bank.name,'ok');
  closeModal();
}

