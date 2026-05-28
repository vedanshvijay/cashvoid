/* ════════════════════════════════════════════════════════════════════
   FIRST-TIME ONBOARDING TOUR
════════════════════════════════════════════════════════════════════ */
const Onboarding = {
  steps: [
    {
      view: 'dashboard',
      target: '#view-dashboard .card-hero',
      title: 'Track your real balance',
      body: 'This card shows total bank balance, today spend, and month spend progress.',
    },
    {
      view: 'transactions',
      target: '#view-transactions .view-header',
      title: 'Review every expense',
      body: 'Transactions helps you search, filter, and clean up wrong entries quickly.',
    },
    {
      view: 'budget',
      target: '#view-budget .budget-grid',
      title: 'Set spending limits',
      body: 'Budget view lets you control category-wise limits before overspending happens.',
    },
    {
      view: 'income',
      target: '#view-income .income-sources',
      title: 'Manage income sources',
      body: 'Keep your salary/payment sources updated and log received payments here.',
    },
    {
      view: 'goals',
      target: '#view-goals .goal-target-card',
      title: 'Stay focused on goals',
      body: 'Set savings goal percentage and track whether this month is on-track.',
    },
    {
      view: 'emi',
      target: '#view-emi .view-header',
      title: 'Control EMIs and recurring',
      body: 'Track EMI commitments so monthly cash flow stays predictable.',
    },
    {
      view: 'lent',
      target: '#view-lent .view-header',
      title: 'Do not forget lent money',
      body: 'Lent view keeps due dates and reminders so money comes back on time.',
    },
    {
      view: 'ai',
      target: '#view-ai .view-header',
      title: 'Use AI coach daily',
      body: 'AI coach highlights waste patterns and gives clear action steps.',
    },
    {
      view: 'settings',
      target: '#view-settings .settings-grid',
      title: 'Customize your workspace',
      body: 'Settings controls banks, exports, dark mode, and your secure account options.',
    },
    {
      view: 'dashboard',
      target: '.fab',
      title: 'Fastest way to add expense',
      body: 'Tap this + button any time to add an expense in seconds.',
    },
  ],
  idx: 0,
  active: false,

  startIfNeeded() {
    if (typeof Auth === 'undefined' || typeof Auth.isOnboardingPending !== 'function') return;
    if (!Auth.isOnboardingPending()) return;
    this.start();
  },

  start() {
    if (this.active) return;
    this.active = true;
    this.idx = 0;
    this.ensureShell();
    this.showStep();
  },

  end(skip) {
    this.active = false;
    const root = el('onboardingRoot');
    if (root) root.remove();
    if (typeof Auth !== 'undefined' && typeof Auth.markOnboardingDone === 'function') {
      Auth.markOnboardingDone();
    }
    if (skip) toast('Tour skipped. You can still explore from sidebar.', true);
    else toast('Tour complete. You are all set!', 'ok');
    goto('dashboard', document.querySelector('.sl[data-v="dashboard"]'));
  },

  ensureShell() {
    if (el('onboardingRoot')) return;
    const root = document.createElement('div');
    root.id = 'onboardingRoot';
    root.innerHTML = `
      <div class="ob-overlay"></div>
      <div class="ob-hole"></div>
      <div class="ob-bubble">
        <div class="ob-kicker">Welcome tour</div>
        <div class="ob-title" id="obTitle"></div>
        <div class="ob-body" id="obBody"></div>
        <div class="ob-foot">
          <button class="btn btn-outline btn-xs" id="obSkipBtn" type="button">Skip</button>
          <div class="ob-step" id="obStepNum"></div>
          <button class="btn btn-ink btn-xs" id="obNextBtn" type="button">Next</button>
        </div>
      </div>
    `;
    document.body.appendChild(root);
    el('obSkipBtn').addEventListener('click', () => this.end(true));
    el('obNextBtn').addEventListener('click', () => this.next());
  },

  next() {
    this.idx += 1;
    if (this.idx >= this.steps.length) {
      this.end(false);
      return;
    }
    this.showStep();
  },

  showStep() {
    const step = this.steps[this.idx];
    if (!step) { this.end(false); return; }
    if (step.view && curView !== step.view) {
      goto(step.view, document.querySelector('.sl[data-v="' + step.view + '"]'));
    }

    setTimeout(() => {
      const target = document.querySelector(step.target);
      if (!target) {
        this.next();
        return;
      }
      const r = target.getBoundingClientRect();
      const hole = el('onboardingRoot').querySelector('.ob-hole');
      const bubble = el('onboardingRoot').querySelector('.ob-bubble');
      const pad = 8;

      hole.style.left = Math.max(6, r.left - pad) + 'px';
      hole.style.top = Math.max(6, r.top - pad) + 'px';
      hole.style.width = Math.max(44, r.width + pad * 2) + 'px';
      hole.style.height = Math.max(44, r.height + pad * 2) + 'px';

      el('obTitle').textContent = step.title;
      el('obBody').textContent = step.body;
      el('obStepNum').textContent = (this.idx + 1) + ' / ' + this.steps.length;
      el('obNextBtn').textContent = this.idx === this.steps.length - 1 ? 'Finish' : 'Next';

      const bubbleW = 320;
      const margin = 16;
      const topPreferred = r.bottom + 16;
      const top = (topPreferred + 170 < window.innerHeight) ? topPreferred : Math.max(margin, r.top - 190);
      let left = r.left;
      if (left + bubbleW + margin > window.innerWidth) left = window.innerWidth - bubbleW - margin;
      if (left < margin) left = margin;
      bubble.style.left = left + 'px';
      bubble.style.top = top + 'px';

      target.classList.add('ob-target-pop');
      setTimeout(() => target.classList.remove('ob-target-pop'), 520);
    }, 140);
  },
};
