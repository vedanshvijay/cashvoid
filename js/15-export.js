/* ════════════════════════════════════════════════════════════════════
   EXPORT / IMPORT
════════════════════════════════════════════════════════════════════ */
function exportCSV() {
  const rows=['Date,Description,Amount,Category,Mode,Notes'];
  S.expenses.forEach(e=>{ rows.push(`"${e.date}","${e.desc}",${e.amount},"${e.category}","${e.mode}","${e.note||''}"`); });
  const who = (typeof Auth !== 'undefined' && Auth.getCurrentUser()) ? Auth.getCurrentUser().name : 'user';
  const safeWho = String(who).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'user';
  dlFile(rows.join('\n'),'text/csv','paisa_expenses_' + safeWho + '.csv');
  toast('CSV exported','ok');
}

function exportJSON() {
  const who = (typeof Auth !== 'undefined' && Auth.getCurrentUser()) ? Auth.getCurrentUser().name : 'user';
  const safeWho = String(who).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'user';
  dlFile(JSON.stringify(S,null,2),'application/json','paisa_backup_' + safeWho + '.json');
  toast('Backup downloaded','ok');
}

function importJSON(ev) {
  const f=ev.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=e=>{
    try {
      const d=JSON.parse(e.target.result);
      if (!d.expenses) throw new Error('Invalid backup');
      S={...DEF,...d};
      save(); applyTheme(); renderAll(); goto('dashboard');
      toast('Backup restored! ','ok');
    } catch(err) { toast('Invalid backup file',true); }
    ev.target.value='';
  };
  r.readAsText(f);
}

function importCSV(ev) {
  const f=ev.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=e=>{
    const lines=e.target.result.split('\n').filter(l=>l.trim());
    let n=0;
    lines.slice(1).forEach(line=>{
      const cols=line.split(',').map(c=>c.replace(/"/g,'').trim());
      if (cols.length<3) return;
      const date=parseDate(cols[0]);
      const desc=cols[1]||'Imported';
      const amt=parseFloat(cols[2]);
      if (!date||isNaN(amt)||amt<=0) return;
      const cat=C[cols[3]?.toLowerCase()]?cols[3].toLowerCase():'other';
      const mode=cols[4]||'UPI';
      const note=cols[5]||'';
      S.expenses.push({ id:Date.now()+Math.random(), desc, amount:amt, category:cat, date, mode, note });
      n++;
    });
    S.expenses.sort((a,b)=>b.date.localeCompare(a.date));
    save(); renderAll(); toast('Imported '+n+' transactions','ok');
    ev.target.value='';
  };
  r.readAsText(f);
}

function dlSample() {
  const csv=`Date,Description,Amount,Category,Mode,Notes\n2026-05-27,Lunch Zomato,180,food,UPI,\n2026-05-27,Auto Rickshaw,60,transport,Cash,\n2026-05-26,Groceries,450,shopping,Paytm,Monthly grocery\n2026-05-26,Electricity Bill,800,bills,Net Banking,\n2026-05-25,Medicine,200,health,Card,`;
  dlFile(csv,'text/csv','paisa_sample.csv');
}

function nukeAll() {
  if (!confirm('Delete ALL data — expenses, goals, income, EMIs? This is permanent.')) return;
  S=JSON.parse(JSON.stringify(DEF)); save(); renderAll(); goto('dashboard');
  toast('All data cleared');
}

