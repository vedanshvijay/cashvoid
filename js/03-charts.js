
/* ════════════════════════════════════════════════════════════════════
   CHARTS
════════════════════════════════════════════════════════════════════ */
let chartDaily, chartCat, chartMOM, chartMode;
let chartsReady = false;

function initCharts() {
  if (chartsReady) return;
  chartsReady = true;
  const isDark = document.documentElement.dataset.theme === 'dark';
  const gridCol = isDark ? '#2c2c2a' : '#f0efe9';
  const txtCol  = isDark ? '#666660' : '#9a9a92';

  Chart.defaults.color = txtCol;
  Chart.defaults.font.family = "'IBM Plex Mono', monospace";
  Chart.defaults.font.size = 10;

  chartDaily = new Chart(document.getElementById('cDaily'), {
    type:'bar',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:'#1a1a18', borderRadius:5, borderSkipped:false }] },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label:c=>'₹'+fmt(c.raw) } } },
      scales:{
        x:{ grid:{display:false}, border:{display:false} },
        y:{ grid:{color:gridCol}, border:{display:false}, ticks:{ callback:v=>v>=1000?(v/1000).toFixed(0)+'k':v } }
      }
    }
  });

  chartCat = new Chart(document.getElementById('cCat'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:[], borderColor: isDark?'#1f1f1d':'#fff', borderWidth:2 }] },
    options:{
      responsive:true, maintainAspectRatio:false, cutout:'65%',
      plugins:{
        legend:{ position:'bottom', labels:{ padding:7, boxWidth:7, font:{size:9} } },
        tooltip:{ callbacks:{ label:c=>c.label+': ₹'+fmt(c.raw) } }
      }
    }
  });

  chartMOM = new Chart(document.getElementById('cMOM'), {
    type:'bar',
    data:{ labels:[], datasets:[{ label:'Expenses', data:[], backgroundColor:'#1a5ce8', borderRadius:4 }] },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label:c=>'₹'+fmt(c.raw) } } },
      scales:{
        x:{ grid:{display:false}, border:{display:false} },
        y:{ grid:{color:gridCol}, border:{display:false}, ticks:{ callback:v=>v>=1000?(v/1000).toFixed(0)+'k':v } }
      }
    }
  });

  chartMode = new Chart(document.getElementById('cMode'), {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:['#1a5ce8','#e07b39','#7c5cfc','#1a8c4e','#0f8c8c'], borderColor: isDark?'#1f1f1d':'#fff', borderWidth:2 }] },
    options:{
      responsive:true, maintainAspectRatio:false, cutout:'65%',
      plugins:{
        legend:{ position:'bottom', labels:{ padding:7, boxWidth:7, font:{size:9} } },
        tooltip:{ callbacks:{ label:c=>c.label+': ₹'+fmt(c.raw) } }
      }
    }
  });
}

function updateCharts() {
  if (!chartsReady) return;

  // Daily bar
  const dLabs=[], dVals=[];
  for (let i=13;i>=0;i--) {
    const d=new Date(); d.setDate(d.getDate()-i);
    const ds=isoDate(d);
    dLabs.push(d.toLocaleDateString('en-IN',{day:'numeric',month:'short'}));
    dVals.push(S.expenses.filter(e=>e.date===ds).reduce((s,e)=>s+e.amount,0));
  }
  chartDaily.data.labels = dLabs;
  chartDaily.data.datasets[0].data = dVals;
  chartDaily.update('none');

  // Category donut
  const ex = monthExp(curMonth);
  const ct={}; ex.forEach(e=>{ ct[e.category]=(ct[e.category]||0)+e.amount; });
  const sorted = Object.entries(ct).sort((a,b)=>b[1]-a[1]);
  chartCat.data.labels = sorted.map(([k])=>C[k]?.label||k);
  chartCat.data.datasets[0].data = sorted.map(([,v])=>v);
  chartCat.data.datasets[0].backgroundColor = sorted.map(([k])=>C[k]?.color||'#888');
  chartCat.update('none');

  // MOM
  const momLabs=[], momVals=[];
  for (let i=5;i>=0;i--) {
    const d=new Date(); d.setMonth(d.getMonth()-i);
    momLabs.push(d.toLocaleDateString('en-IN',{month:'short',year:'2-digit'}));
    momVals.push(monthExp(d).reduce((s,e)=>s+e.amount,0));
  }
  chartMOM.data.labels = momLabs;
  chartMOM.data.datasets[0].data = momVals;
  chartMOM.update('none');

  // Payment mode donut
  const mc={}; S.expenses.filter(e=>sameMonth(e.date,curMonth)).forEach(e=>{ mc[e.mode]=(mc[e.mode]||0)+e.amount; });
  const mSorted = Object.entries(mc).sort((a,b)=>b[1]-a[1]);
  chartMode.data.labels = mSorted.map(([k])=>k);
  chartMode.data.datasets[0].data = mSorted.map(([,v])=>v);
  chartMode.update('none');
}
