
/* ════════════════════════════════════════════════════════════════════
   PAISA AI — Coach, Roast, Predictions, ChatGPT
════════════════════════════════════════════════════════════════════ */
const VADODARA_COSTS = { rent:12000, food:8000, transport:3000, utilities:2500, entertainment:3500, misc:5000 };
const STUPID_KEYWORDS = ['swiggy','zomato','blinkit','zepto','instamart','dominos','pizza','binge','impulse','amazon prime','netflix','spotify','pub','club','shein','myntra sale'];
const DELIVERY_KEYWORDS = ['swiggy','zomato','blinkit','zepto','instamart','dunzo','food delivery'];
const PaisaAI = {
  panelOpen: false,
  loading: false,
  voiceRec: null,
  lastReceipt: null,
  lastApiError: null,
  lastApiProvider: null,

  ensureAi() {
    if (!S.ai) S.ai = JSON.parse(JSON.stringify(DEF.ai));
  },

  saveApiKey(v) { this.ensureAi(); S.ai.apiKey = (v || '').trim(); save(); },
  saveGrokApiKey(v) { this.ensureAi(); S.ai.grokApiKey = (v || '').trim(); save(); },
  saveModel(v) { this.ensureAi(); S.ai.model = (v || 'gpt-4o-mini').trim(); save(); },
  saveGrokModel(v) { this.ensureAi(); S.ai.grokModel = (v || 'grok-4.20-reasoning').trim(); save(); },
  saveGrokVisionModel(v) { this.ensureAi(); S.ai.grokVisionModel = (v || 'grok-4.3').trim(); save(); },
  saveCity(v) { this.ensureAi(); S.ai.city = (v || 'Vadodara').trim(); save(); },

  hasAnyAiKey() {
    this.ensureAi();
    return !!(S.ai.apiKey || S.ai.grokApiKey);
  },

  aiProviders() {
    this.ensureAi();
    const list = [];
    if (S.ai.apiKey) list.push('openai');
    if (S.ai.grokApiKey) list.push('grok');
    return list;
  },

  shouldFallbackOpenAI(errMsg) {
    const t = this.apiErrorHelp(errMsg).type;
    return t === 'quota' || t === 'rate' || t === 'auth' || t === 'other';
  },

  formatXaiError(data, res) {
    if (!data) return 'HTTP ' + (res?.status || '?');
    if (typeof data === 'string') return data;
    const e = data.error;
    if (typeof e === 'string') return e;
    if (e && typeof e === 'object' && e.message) return e.message;
    if (data.message) return data.message;
    if (data.detail) {
      if (typeof data.detail === 'string') return data.detail;
      if (Array.isArray(data.detail)) {
        return data.detail.map(d => d.msg || d.message || d.type || JSON.stringify(d)).join('; ');
      }
    }
    if (data.code && typeof data.error === 'string') return data.code + ': ' + data.error;
    try { return JSON.stringify(data).slice(0, 280); } catch (_) { return 'HTTP ' + (res?.status || '?'); }
  },

  extractGrokResponsesText(data) {
    if (!data) return '';
    if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text.trim();
    const parts = [];
    (data.output || []).forEach(item => {
      if (item.type === 'message' && Array.isArray(item.content)) {
        item.content.forEach(c => {
          if (c && c.type === 'output_text' && c.text) parts.push(c.text);
          else if (typeof c === 'string') parts.push(c);
        });
      } else if (typeof item.content === 'string') {
        parts.push(item.content);
      }
    });
    return parts.join('\n').trim();
  },

  grokMessagesToInput(messages) {
    return messages.map(m => {
      if (Array.isArray(m.content)) {
        return {
          role: m.role,
          content: m.content.map(part => {
            if (part.type === 'image_url') {
              return {
                type: 'input_image',
                image_url: part.image_url?.url || part.image_url,
                detail: part.image_url?.detail || 'high',
              };
            }
            if (part.type === 'text') return { type: 'input_text', text: part.text };
            return part;
          }),
        };
      }
      return { role: m.role, content: m.content };
    });
  },

  async requestGrokResponses(body) {
    const key = S.ai.grokApiKey;
    const model = body.model || S.ai.grokModel || 'grok-4.20-reasoning';
    const messages = body.messages || [];
    const systemParts = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const convo = messages.filter(m => m.role !== 'system');

    const payload = { model, store: false };
    if (systemParts) payload.instructions = systemParts;

    if (convo.length === 1 && typeof convo[0].content === 'string') {
      payload.input = convo[0].content;
    } else if (convo.length === 2 && convo.every(m => typeof m.content === 'string')) {
      payload.input = this.grokMessagesToInput(convo);
    } else {
      payload.input = this.grokMessagesToInput(convo);
    }

    const res = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(this.formatXaiError(data, res));
    }
    const text = this.extractGrokResponsesText(data);
    if (!text) throw new Error('Grok returned empty text. Try model grok-4.20-reasoning or grok-4.3 in Settings.');
    return { text, data };
  },

  async requestGrokVision(b64, prompt) {
    const key = S.ai.grokApiKey;
    const model = S.ai.grokVisionModel || 'grok-4.3';
    const payload = {
      model,
      store: false,
      input: [{
        role: 'user',
        content: [
          { type: 'input_image', image_url: b64, detail: 'high' },
          { type: 'input_text', text: prompt },
        ],
      }],
    };
    const res = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(this.formatXaiError(data, res));
    }
    const text = this.extractGrokResponsesText(data);
    if (!text) throw new Error('Grok vision returned empty. Use model grok-4.3 for receipts.');
    return { text, data };
  },

  async requestGrokChatCompletions(body) {
    const key = S.ai.grokApiKey;
    const res = await fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(this.formatXaiError(data, res));
    }
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    if (!text) throw new Error('Grok chat returned empty text');
    return { text, data };
  },

  async requestChat(provider, body) {
    if (provider === 'grok') {
      const hasVision = (body.messages || []).some(m => Array.isArray(m.content) && m.content.some(p => p.type === 'image_url'));
      if (hasVision) {
        const vm = (body.messages || []).find(m => Array.isArray(m.content));
        const textPart = vm?.content?.find(p => p.type === 'text');
        const imgPart = vm?.content?.find(p => p.type === 'image_url');
        const b64 = imgPart?.image_url?.url || imgPart?.image_url;
        if (b64) return await this.requestGrokVision(b64, textPart?.text || 'Describe this image.');
      }
      try {
        return await this.requestGrokChatCompletions(body);
      } catch (e1) {
        try {
          return await this.requestGrokResponses(body);
        } catch (e2) {
          throw new Error(e2.message || e1.message || 'Grok failed');
        }
      }
    }
    const key = S.ai.apiKey;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      const err = data.error || data;
      throw new Error(err.message || err.error || ('OpenAI HTTP ' + res.status));
    }
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    return { text, data };
  },
  saveProactive(v) { this.ensureAi(); S.ai.proactive = !!v; save(); },
  saveNotifs(v) { this.ensureAi(); S.ai.notifications = !!v; save(); },

  getIncome() { return S.incomeSources.reduce((s, x) => s + x.amount, 0); },

  spendingIsBad() {
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const rate = getSavingsRate();
    const goal = getSavingsGoalPct();
    const todaySpent = this.todayExpenses().reduce((s, e) => s + e.amount, 0);
    const dailyLimit = income > 0 ? (income * (1 - goal / 100)) / 30 : 500;
    return spent > income * 0.85 || rate < goal - 5 || todaySpent > dailyLimit * 1.2;
  },

  todayExpenses() {
    return S.expenses.filter(e => e.date === today());
  },

  weekExpenses() {
    const start = new Date(); start.setDate(start.getDate() - 6);
    const ds = isoDate(start);
    return S.expenses.filter(e => e.date >= ds);
  },

  classifyExpense({ desc, amount, category }) {
    const d = (desc || '').toLowerCase();
    if (category === 'investment') return 'investment';
    if (category === 'bills' || category === 'health') return 'essential';
    if (DELIVERY_KEYWORDS.some(k => d.includes(k))) return 'stupidity';
    if (STUPID_KEYWORDS.some(k => d.includes(k))) return amount > 500 ? 'stupidity' : 'lifestyle';
    if (['food', 'entertainment', 'shopping'].includes(category) && amount > 1500) return 'lifestyle';
    if (amount < 200 && category === 'transport') return 'essential';
    if (category === 'transport' || category === 'bills') return 'essential';
    if (amount > 3000 && category === 'shopping') return 'lifestyle';
    return 'essential';
  },

  tagLabel(t) {
    return { essential:'Essential', investment:'Investment', lifestyle:'Lifestyle', time_waste:'Time Waste', stupidity:'Pure Stupidity' }[t] || t;
  },

  computeScore() {
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const todaySpent = this.todayExpenses().reduce((s, e) => s + e.amount, 0);
    const stupid = ex.filter(e => e.aiTag === 'stupidity' || this.classifyExpense(e) === 'stupidity');
    const stupidAmt = stupid.reduce((s, e) => s + e.amount, 0);
    const subWaste = (S.recurring || []).filter(r => r.active).reduce((s, r) => s + r.amount, 0);

    let discipline = income > 0 ? Math.max(0, 100 - (spent / income) * 120) : 50;
    const goalPct = getSavingsGoalPct();
    const actualRate = income > 0 ? ((income - spent) / income) * 100 : 0;
    let savings = goalPct > 0 ? Math.max(0, Math.min(100, (actualRate / goalPct) * 100)) : 40;
    let useless = Math.max(0, 100 - (stupidAmt / Math.max(1, spent)) * 400);
    let subs = Math.max(0, 100 - (subWaste / Math.max(1, income)) * 200);
    let budgetCtrl = 100;
    Object.entries(S.budgets).forEach(([k, lim]) => {
      const catSpent = ex.filter(e => e.category === k).reduce((s, e) => s + e.amount, 0);
      if (lim > 0 && catSpent > lim) budgetCtrl -= 15;
      else if (lim > 0 && catSpent > lim * 0.85) budgetCtrl -= 8;
    });
    budgetCtrl = Math.max(0, budgetCtrl);

    const dailyBudget = income > 0 ? (income * (1 - getSavingsGoalPct() / 100)) / 30 : 500;
    let todayScore = todaySpent <= dailyBudget ? 90 : Math.max(20, 90 - ((todaySpent - dailyBudget) / dailyBudget) * 40);

    const overall = Math.round((discipline * 0.2 + savings * 0.2 + useless * 0.2 + subs * 0.1 + budgetCtrl * 0.2 + todayScore * 0.1));
    return {
      overall: Math.min(100, Math.max(0, overall)),
      bars: [
        { l: 'Discipline', v: Math.round(discipline) },
        { l: 'Savings', v: Math.round(savings) },
        { l: 'No Waste', v: Math.round(useless) },
        { l: 'Subscriptions', v: Math.round(subs) },
        { l: 'Budget Ctrl', v: Math.round(budgetCtrl) },
      ],
      todaySpent,
      dailyBudget,
      withinBudget: todaySpent <= dailyBudget,
    };
  },

  predictMonth() {
    const ex = monthExp(curMonth);
    const now = new Date();
    const day = now.getDate();
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const projected = day > 0 ? (spent / day) * dim : spent;
    const income = this.getIncome();
    const brokeDay = projected > income && spent > 0
      ? Math.ceil((income / (spent / day)))
      : null;
    const ct = {};
    ex.forEach(e => { ct[e.category] = (ct[e.category] || 0) + e.amount; });
    const dangerous = Object.entries(ct).sort((a, b) => b[1] - a[1])[0];
    return { projected, spent, income, brokeDay, dangerous, dim, day };
  },

  futureYou(months = 12) {
    const pred = this.predictMonth();
    const monthlyWaste = S.expenses
      .filter(e => e.aiTag === 'stupidity' || this.classifyExpense(e) === 'stupidity')
      .reduce((s, e) => s + e.amount, 0);
    const waste = monthlyWaste > 0 ? monthlyWaste : pred.projected * 0.15;
    return Math.round(waste * months);
  },

  detectHabits() {
    const habits = [];
    const ex = S.expenses.slice(0, 200);
    const lateNight = ex.filter(e => {
      const d = (e.desc || '').toLowerCase();
      return DELIVERY_KEYWORDS.some(k => d.includes(k)) && (e.amount > 300);
    });
    if (lateNight.length >= 3) habits.push('Delivery addiction — ' + lateNight.length + ' food-order style spends recently.');

    const weekend = {}, weekday = {};
    ex.forEach(e => {
      const dow = new Date(e.date + 'T12:00:00').getDay();
      const bucket = (dow === 0 || dow === 6) ? weekend : weekday;
      bucket[e.date] = (bucket[e.date] || 0) + e.amount;
    });
    const wkAvg = Object.values(weekend).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(weekend).length);
    const wdAvg = Object.values(weekday).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(weekday).length);
    if (wkAvg > wdAvg * 1.4) habits.push('Weekend overspending — weekends average ₹' + fmt(wkAvg) + '/day vs ₹' + fmt(wdAvg) + ' weekdays.');

    const subs = (S.recurring || []).filter(r => r.active);
    if (subs.length >= 4) habits.push('Subscription stack — ' + subs.length + ' recurring charges totalling ₹' + fmt(subs.reduce((s, r) => s + r.amount, 0)) + '/mo.');

    const primaryPay = S.incomeSources[0];
    if (primaryPay) {
      const surge = ex.filter(e => {
        const d = parseInt(e.date.split('-')[2], 10);
        return d >= primaryPay.dayOfMonth && d <= primaryPay.dayOfMonth + 3;
      });
      const surgeAmt = surge.reduce((s, e) => s + e.amount, 0);
      const rest = ex.filter(e => !surge.includes(e)).reduce((s, e) => s + e.amount, 0);
      if (surgeAmt > rest * 0.35 && surge.length >= 3) habits.push('Salary-day overconfidence — you splurge right after payday.');
    }

    const stressWords = ['medicine', 'stress', 'therapy', 'coffee', 'cafe'];
    const stressSpend = ex.filter(e => stressWords.some(w => (e.desc || '').toLowerCase().includes(w)));
    if (stressSpend.length >= 2) habits.push('Possible emotional spending — stress-related purchases detected.');

    return habits;
  },

  buildContext() {
    const score = this.computeScore();
    const pred = this.predictMonth();
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const habits = this.detectHabits();
    const byCat = {};
    ex.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    const recent = S.expenses.slice(0, 15).map(e => ({
      date: e.date, desc: e.desc, amount: e.amount, category: e.category,
      aiTag: e.aiTag || this.classifyExpense(e),
    }));
    return {
      user: 'Vedansh',
      city: S.ai?.city || 'Vadodara',
      income,
      balance: S.balance,
      todaySpent: score.todaySpent,
      dailyBudget: score.dailyBudget,
      withinBudgetToday: score.withinBudget,
      monthSpent: spent,
      monthNet: income - spent,
      financialScore: score.overall,
      scoreBreakdown: score.bars,
      predictedMonthSpend: Math.round(pred.projected),
      brokeByDay: pred.brokeDay,
      dangerousCategory: pred.dangerous ? (C[pred.dangerous[0]]?.label + ' ₹' + fmt(pred.dangerous[1])) : null,
      futureYouLoss12mo: this.futureYou(12),
      budgets: S.budgets,
      budgetOver: Object.entries(S.budgets).filter(([k, lim]) => {
        const s = ex.filter(e => e.category === k).reduce((a, e) => a + e.amount, 0);
        return lim > 0 && s > lim;
      }).map(([k]) => k),
      goals: S.goals.map(g => ({ name: g.name, saved: g.saved, target: g.target })),
      emis: S.emis.map(e => ({ name: e.name, emi: e.emiAmount })),
      recurring: (S.recurring || []).filter(r => r.active),
      habits,
      recentTransactions: recent,
      vadodaraBenchmark: VADODARA_COSTS,
      memory: S.ai?.memory || {},
      battleStreak: S.ai?.battle?.streak || 0,
      lentOutstanding: activeLoans().reduce((s, l) => s + loanOutstanding(l), 0),
      lentDue: getLoanReminders().map(r => r.msg),
      savingsGoalPct: getSavingsGoalPct(),
      actualSavingsRate: Math.round(getSavingsRate() * 10) / 10,
      onTrackForSavingsGoal: getSavingsRate() >= getSavingsGoalPct(),
      shouldRoast: this.spendingIsBad(),
    };
  },

  personalityPrompt() {
    const ctx = this.buildContext();
    const roast = ctx.shouldRoast;
    return `You are CashVoid AI — a sharp, human personal finance assistant for ${ctx.user} in ${ctx.city || 'Vadodara'}.

Use the LIVE DATA JSON. Always cite real ₹ amounts from their transactions.

TONE (automatic — no modes):
${roast ? `- They are overspending, behind their ${ctx.savingsGoalPct}% savings goal (currently ${ctx.actualSavingsRate}%), or burning cash today. Be brutally honest: roast wasteful spends (delivery apps, impulse buys, budget breaches). Dry wit, like a smart friend — never cringe slang or try-hard memes.
- After roasting, give ONE concrete fix.` : `- They're on track. Keep it brief and warm. Still offer one useful tip.`}

For investments, SIP, budgeting, taxes: stay professional and accurate.
Use ₹ and Indian formatting. Sound like a real person, not a corporate chatbot. Keep answers concise unless they ask for detail.`;
  },

  apiErrorHelp(msg) {
    const m = String(msg || '').toLowerCase();
    if (/quota|billing|insufficient|exceeded your current/.test(m)) {
      return {
        type: 'quota',
        userMsg:
          '**OpenAI credits used up**\n\n'
          + 'Your API key is fine — the account has **no quota / billing balance** left.\n\n'
          + 'Fix: open **platform.openai.com** → Billing → add payment or top up.\n\n'
          + '**You can still use CashVoid:**\n'
          + '• Type: *Add expense ₹500 for Swiggy*\n'
          + '• Or **Transactions** → add expense manually',
      };
    }
    if (/invalid.*api|incorrect api|authentication|unauthorized|invalid_api_key/.test(m)) {
      return { type: 'auth', userMsg: '**Invalid API key** — check Settings → AI Coach and paste a fresh key from OpenAI.' };
    }
    if (/rate limit|too many requests/.test(m)) {
      return { type: 'rate', userMsg: '**Too many requests** — wait a minute and try again.' };
    }
    return { type: 'other', userMsg: '**API error:** ' + (msg || 'Something went wrong.') };
  },

  promptManualReceipt() {
    const amt = prompt('Enter receipt total (₹):');
    if (amt == null || amt === '') return;
    const desc = prompt('Merchant / what was it for?') || 'Receipt expense';
    const n = parseFloat(String(amt).replace(/,/g, ''));
    if (isNaN(n) || n <= 0) {
      toast('Enter a valid amount', true);
      return;
    }
    const added = this.addExpenseFromReceipt({ desc: desc.trim(), amount: n, category: 'other', date: today() });
    if (added) {
      this.addBotMsg('**Logged manually:** ' + added.desc + ' — **₹' + fmt(added.amount) + '**. See **Transactions**.');
      toast('Expense added', 'ok');
    }
  },

  async callOpenAI(userText, extraSystem) {
    this.ensureAi();
    if (!this.hasAnyAiKey()) return null;
    const ctx = this.buildContext();
    const messages = [
      { role: 'system', content: this.personalityPrompt() + '\n\nLIVE DATA:\n' + JSON.stringify(ctx, null, 0) + (extraSystem ? '\n' + extraSystem : '') },
      ...ChatStore.getHistory().slice(-12).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
      { role: 'user', content: userText },
    ];
    const providers = this.aiProviders();
    let lastErr = null;

    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      try {
        const body = {
          model: provider === 'grok' ? (S.ai.grokModel || 'grok-4.20-reasoning') : (S.ai.model || 'gpt-4o-mini'),
          messages,
          max_tokens: 700,
          temperature: 0.85,
        };
        const { text } = await this.requestChat(provider, body);
        this.lastApiError = null;
        this.lastApiProvider = provider;
        if (provider === 'grok' && providers[0] === 'openai' && i > 0) {
          return text + '\n\n_(Answered via Grok — OpenAI unavailable.)_';
        }
        return text || null;
      } catch (err) {
        lastErr = err.message;
        const canRetry = i < providers.length - 1 && this.shouldFallbackOpenAI(lastErr);
        if (!canRetry) break;
      }
    }
    const help = this.apiErrorHelp(lastErr);
    this.lastApiError = help.type;
    return null;
  },

  async scanReceiptVision(b64) {
    const prompt = 'Read this receipt image (India, INR). Return ONLY valid JSON with keys: desc (merchant name), amount (number, total paid), date (YYYY-MM-DD), category (one of: food, transport, shopping, bills, health, entertainment, investment, other), verdict (one short honest sentence). Use the final total including tax.';
    const providers = this.aiProviders();
    let lastErr = null;
    let usedFallback = false;

    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      try {
        let text;
        if (provider === 'grok') {
          const r = await this.requestGrokVision(b64, prompt);
          text = r.text;
        } else {
          const visionMsg = {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: b64, detail: 'high' } },
            ],
          };
          const body = {
            model: S.ai.model || 'gpt-4o-mini',
            max_tokens: 600,
            response_format: { type: 'json_object' },
            messages: [visionMsg],
          };
          const r = await this.requestChat('openai', body);
          text = r.text;
        }
        this.lastApiProvider = provider;
        usedFallback = provider === 'grok' && providers[0] === 'openai' && i > 0;
        return { raw: text, usedFallback };
      } catch (err) {
        lastErr = err.message;
        if (i < providers.length - 1 && this.shouldFallbackOpenAI(lastErr)) continue;
        break;
      }
    }
    throw new Error(lastErr || 'Vision scan failed');
  },

  /** Parse ₹ price from text; ignores model numbers like "17" in "iPhone 17 Pro". */
  parseAffordAmount(text) {
    const raw = String(text || '');
    const t = raw.toLowerCase();

    const expand = (str, suffix) => {
      let n = parseFloat(String(str).replace(/,/g, ''));
      if (isNaN(n)) return 0;
      const s = (suffix || '').toLowerCase();
      if (s === 'k' || s === 'thousand') return Math.round(n * 1000);
      if (s === 'lakh' || s === 'lac' || s === 'l') return Math.round(n * 100000);
      return n;
    };

    let m = t.match(/(?:worth|priced?\s*at|cost(?:s)?|for|at|around|about)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k|lakh|lac|l|thousand)?/i);
    if (m) {
      const v = expand(m[1], m[2]);
      if (v >= 100) return v;
    }

    const curRe = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*(k|lakh|lac|l|thousand)?/gi;
    let best = 0;
    while ((m = curRe.exec(raw)) !== null) {
      best = Math.max(best, expand(m[1], m[2]));
    }
    if (best >= 100) return best;

    m = t.match(/([\d.]+)\s*(?:lakh|lac|l)\b/);
    if (m) return Math.round(parseFloat(m[1]) * 100000);

    m = t.match(/([\d.]+)\s*k\b/);
    if (m) return Math.round(parseFloat(m[1]) * 1000);

    const modelNums = new Set();
    const modelRe = /(?:iphone|ipho[eo]n|ipad|galaxy|pixel|oneplus|iqoo|vivo|oppo|redmi|mi|macbook|airpods|playstation|ps|xbox|watch|series)\s*#?\s*(\d{1,2})(?:\s*(?:pro|max|plus|ultra|mini|por))?/gi;
    while ((m = modelRe.exec(t)) !== null) modelNums.add(parseInt(m[1], 10));

    const candidates = [];
    const numRe = /\b(\d{1,2}(?:,\d{2}){1,2}|\d{4,})(?:\.\d+)?\b/g;
    while ((m = numRe.exec(raw)) !== null) {
      const n = parseFloat(m[1].replace(/,/g, ''));
      if (n >= 500 && !modelNums.has(n)) candidates.push(n);
    }
    if (candidates.length) return Math.max(...candidates);

    return 0;
  },

  localReply(text) {
    const ctx = this.buildContext();
    const t = text.toLowerCase().trim();
    const score = ctx.financialScore;
    const lines = [];

    if (/^(hi|hello|hey|yo|sup|namaste|hii|helo)[!.?\s]*$/i.test(t)) {
      const rate = ctx.actualSavingsRate;
      lines.push('Hey Vedansh — what do you want to check?');
      lines.push('Score **' + score + '/100** · Savings **' + rate.toFixed(0) + '%** (goal **' + ctx.savingsGoalPct + '%**).');
      lines.push('Try: *today\'s spend* · *save more* · *can I afford ₹X for …* · or *Add expense ₹500 for …*');
      return lines.join('\n\n');
    }

    if (/today|spent today|how much/.test(t)) {
      lines.push('Today you\'ve burned **₹' + fmt(ctx.todaySpent) + '**.');
      lines.push(ctx.withinBudgetToday
        ? 'You\'re within today\'s Vadodara budget (~₹' + fmt(Math.round(ctx.dailyBudget)) + '). Rare W.'
        : 'You\'re **₹' + fmt(Math.round(ctx.todaySpent - ctx.dailyBudget)) + ' over** today\'s budget. Your UPI is working overtime.');
    }
    if (/broke|afford|can i buy/.test(t)) {
      const amt = this.parseAffordAmount(text);
      if (amt >= 100) lines.push(this.canIAfford(amt, text));
      else lines.push(
        'I need the **price in ₹**, not the model number.\n\n'
        + 'Example: *Can I afford **₹1,14,000** for iPhone 17 Pro?*\n\n'
        + '("17" in iPhone 17 is the model year — not ₹17.)'
      );
    }
    if (/score|discipline|on track|goal/.test(t)) {
      lines.push('Financial score: **' + score + '/100**.');
      const rate = ctx.actualSavingsRate;
      const goal = ctx.savingsGoalPct;
      lines.push('Savings: **' + rate + '%** · Your goal: **' + goal + '%**' + (ctx.onTrackForSavingsGoal ? ' — on track.' : ' — behind. Fix it.'));
    }
    if (/waste|stupid|impulse/.test(t)) {
      const w = S.expenses.filter(e => (e.aiTag || this.classifyExpense(e)) === 'stupidity').slice(0, 5);
      if (!w.length) lines.push('No obvious stupid spends logged. Either you\'re clean or you\'re hiding transactions.');
      else lines.push('Recent stupidity tax: ' + w.map(e => e.desc + ' ₹' + fmt(e.amount)).join('; '));
    }
    if (/predict|month|run out/.test(t)) {
      lines.push('Projected month spend: **₹' + fmt(ctx.predictedMonthSpend) + '** on ₹' + fmt(ctx.income) + ' income.');
      if (ctx.brokeByDay) lines.push('At this pace you\'re cooked by day **' + ctx.brokeByDay + '** of the month.');
    }
    if (/why.*savings|savings drop/.test(t)) {
      lines.push('Month net: **₹' + fmt(ctx.monthNet) + '** (income − expenses). Check categories over budget: ' + (ctx.budgetOver.join(', ') || 'none flagged'));
    }
    if (/save more|how.*save|saving tips|increase savings/.test(t)) {
      const goal = ctx.savingsGoalPct;
      const targetSave = Math.round(ctx.income * goal / 100);
      lines.push('**How to save more** (goal: **' + goal + '%** = ₹' + fmt(targetSave) + '/mo):\n');
      lines.push('1. **Log every expense** — Swiggy, UPI, cash. Invisible spends kill savings.');
      lines.push('2. **Cap food delivery** — aim under ₹' + fmt(Math.round(ctx.income * 0.08)) + '/mo (you\'re in Vadodara, not a hotel).');
      lines.push('3. **Pause subscriptions** — audit Recurring in the app; cancel 1–2 you forgot.');
      lines.push('4. **Big purchases rule** — nothing over ₹' + fmt(Math.round(ctx.income * 0.15)) + ' without 48h cooldown.');
      lines.push('5. **Auto-transfer on payday** — move **' + goal + '%** to savings the day income hits.');
      if (ctx.monthSpent === 0) lines.push('\nYou\'ve logged **₹0** this month — add expenses so I can give sharper advice.');
    }
    if (!lines.length && this.lastReceipt?.amount) {
      lines.push('Receipt ready: **' + this.lastReceipt.desc + '** — **₹' + fmt(this.lastReceipt.amount) + '**.');
      lines.push('Say **add this expense** to log it, or it may already be in **Transactions**.');
    }
    if (!lines.length) {
      if (this._apiFailedThisSend && this.lastApiError === 'quota' && !S.ai.grokApiKey) {
        lines.push('**OpenAI credits used up.** Add a **Grok API key** in Settings for auto-fallback.');
      } else if (this._apiFailedThisSend && this.lastApiError === 'quota' && S.ai.grokApiKey) {
        lines.push('OpenAI unavailable — **Grok** will answer this type of question.');
      } else if (!this.hasAnyAiKey()) {
        lines.push('Add **OpenAI** and/or **Grok** API keys in **Settings** for deeper chat + receipt scan.');
      }
      lines.push('Try: *today\'s spend* · *am I on track* · *save more* · *weekly roast* · *can I afford ₹X for …*');
    }
    return lines.join('\n\n');
  },

  canAnswerLocally(text) {
    const t = text.toLowerCase().trim();
    if (/^(hi|hello|hey|yo|sup|namaste|hii|helo)[!.?\s]*$/i.test(t)) return true;
    if (/today|spent today|how much/.test(t)) return true;
    if (/broke|afford|can i buy/.test(t)) return true;
    if (/score|discipline|on track|goal/.test(t)) return true;
    if (/waste|stupid|impulse/.test(t)) return true;
    if (/predict|month|run out/.test(t)) return true;
    if (/why.*savings|savings drop/.test(t)) return true;
    if (/save more|how.*save|saving tips|increase savings/.test(t)) return true;
    if (/reality check|weekly roast|weekly summary/.test(t)) return true;
    return false;
  },

  canIAfford(amount, label) {
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const remaining = income - spent;
    const after = remaining - amount;
    const pct = income > 0 ? (amount / income) * 100 : 0;
    const gadget = /iphone|ipad|macbook|laptop|phone|pro max|galaxy|pixel|oneplus|watch|airpods/i.test(label || '');
    let verdict = '';
    if (after < 0 || amount > remaining) {
      verdict = '**No.** ₹' + fmt(amount) + ' exceeds what you have left this month (~₹' + fmt(Math.max(0, remaining)) + ').';
    } else if (pct > 50 || (gadget && pct > 25)) {
      verdict = '**No.** ₹' + fmt(amount) + ' is **' + pct.toFixed(0) + '%** of monthly income — that\'s not "affordable", that\'s a lifestyle tax.';
    } else if (pct > 15) verdict = '**Risky.** That\'s ' + pct.toFixed(0) + '% of monthly income. Sleep on it.';
    else if (pct > 8 || (gadget && amount > 25000)) verdict = '**Maybe** — only if essential. Gadget dopamine doesn\'t count.';
    else verdict = '**Affordable** — won\'t wreck you, but still ask if you need it or just want dopamine.';
    return verdict + '\n\nPurchase: **₹' + fmt(amount) + '**\nAfter buying: ~**₹' + fmt(Math.max(0, after)) + '** left this month.\nSavings impact: −₹' + fmt(amount) + (S.goals[0] ? ' (pushes "' + S.goals[0].name + '" further)' : '') + '.';
  },

  canIBuyPrompt() {
    const amt = prompt('Price ₹ — what are you trying to buy?');
    if (!amt) return;
    const desc = prompt('What is it? (e.g. sneakers, iPhone)') || 'item';
    const n = parseFloat(String(amt).replace(/,/g, ''));
    if (isNaN(n)) { toast('Enter valid amount', true); return; }
    this.askQuick('Can I afford ₹' + fmt(n) + ' on ' + desc + '? Give honest verdict.');
  },

  runRealityCheck(speak) {
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const bench = Object.values(VADODARA_COSTS).reduce((a, b) => a + b, 0);
    const delivery = ex.filter(e => DELIVERY_KEYWORDS.some(k => (e.desc || '').toLowerCase().includes(k)));
    const delAmt = delivery.reduce((s, e) => s + e.amount, 0);
    let msg = '**Vadodara Reality Check**\n\n';
    msg += 'Income: ₹' + fmt(income) + ' · Spent: ₹' + fmt(spent) + ' · Benchmark living cost: ~₹' + fmt(bench) + '/mo\n';
    if (spent > income) msg += '\n🚨 Expenses **exceed income**. Your bank account is fighting for its life.\n';
    else if (spent > income * 0.85) msg += '\n⚠️ You\'re spending **' + ((spent / income) * 100).toFixed(0) + '%** of income. Savings are an endangered species.\n';
    else msg += '\n✓ Spending ratio is survivable. Don\'t celebrate early.\n';
    if (delAmt > 0) msg += '\nFood delivery alone: **₹' + fmt(delAmt) + '** (' + delivery.length + ' orders). Your kitchen called. It misses you.';
    const html = msg.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    const rc = el('aiRealityCheck');
    if (rc) { rc.innerHTML = html; rc.className = 'insight-body'; }
    if (speak) { this.openPanel(); this.addBotMsg(msg); }
    return msg;
  },

  weeklyRoast(speak) {
    const start = new Date(); start.setDate(start.getDate() - 7);
    const ds = isoDate(start);
    const week = S.expenses.filter(e => e.date >= ds);
    if (!week.length) {
      const m = 'No expenses this week. Either monk mode or you forgot to log.';
      if (el('aiWeeklyRoast')) el('aiWeeklyRoast').textContent = m;
      if (speak) this.addBotMsg(m);
      return m;
    }
    const best = week.filter(e => e.category === 'investment' || e.aiTag === 'essential').sort((a, b) => b.amount - a.amount)[0];
    const worst = week.filter(e => (e.aiTag || this.classifyExpense(e)) === 'stupidity').sort((a, b) => b.amount - a.amount)[0]
      || week.sort((a, b) => b.amount - a.amount)[0];
    const waste = week.filter(e => (e.aiTag || this.classifyExpense(e)) === 'stupidity').reduce((s, e) => s + e.amount, 0);
    const score = this.computeScore().overall;
    let msg = '**Weekly Roast Report**\n\n';
    msg += '🏆 Best decision: ' + (best ? best.desc + ' ₹' + fmt(best.amount) : 'Logging expenses. Bare minimum.') + '\n';
    msg += '💀 Worst purchase: ' + (worst ? worst.desc + ' ₹' + fmt(worst.amount) : 'None logged') + '\n';
    msg += '🗑️ Stupidity tax: ₹' + fmt(waste) + '\n';
    msg += '📊 Discipline score: **' + score + '/100**\n';
    msg += '\n**Fix:** Cut one recurring delivery habit this week. −₹' + fmt(Math.min(2000, waste || 500)) + ' guaranteed vibe improvement.';
    if (el('aiWeeklyRoast')) {
      const wr = el('aiWeeklyRoast');
      wr.innerHTML = msg.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
      wr.className = 'insight-body';
    }
    if (speak) { this.openPanel(); this.addBotMsg(msg); }
    return msg;
  },

  buildBudgetAI() {
    const income = this.getIncome();
    const savePct = getSavingsGoalPct() / 100;
    const pool = income * (1 - savePct);
    const weights = { food: 0.22, transport: 0.1, shopping: 0.14, bills: 0.18, health: 0.08, entertainment: 0.12, other: 0.16 };
    const tw = Object.values(weights).reduce((a, b) => a + b, 0);
    Object.entries(weights).forEach(([k, w]) => { S.budgets[k] = Math.round(pool * w / tw); });
    S.budgets.investment = Math.round(income * savePct);
    save();
    renderBudget();
    const msg = 'Built budget from ₹' + fmt(income) + ' income — **' + getSavingsGoalPct() + '%** to savings/investments per your goal. Check Budget tab.';
    this.openPanel();
    this.addBotMsg(msg);
    toast('AI budget applied', 'ok');
  },

  investmentTips() {
    const income = this.getIncome();
    const ex = monthExp(curMonth);
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const left = Math.max(0, income - spent);
    const msg = '**Investment snapshot** (₹' + fmt(left) + ' left this month)\n\n'
      + '• Emergency fund target: **₹' + fmt(income * 6) + '** (6 months)\n'
      + '• SIP suggestion: **₹' + fmt(Math.round(income * 0.15)) + '**/mo index fund\n'
      + '• Safe parking: liquid fund / FD ladder until emergency fund is full\n'
      + '• Cut ₹' + fmt(Math.round(spent * 0.1)) + ' from food delivery → auto-invest that difference';
    this.openPanel();
    this.addBotMsg(msg);
  },

  checkNotifications() {
    if (!S.ai?.notifications) return;
    const notes = [];
    const ex = monthExp(curMonth);
    Object.entries(S.budgets).forEach(([k, lim]) => {
      const s = ex.filter(e => e.category === k).reduce((a, e) => a + e.amount, 0);
      if (lim > 0 && s > lim) notes.push('You crossed **' + (C[k]?.label || k) + '** budget (₹' + fmt(s) + '/₹' + fmt(lim) + ').');
    });
    const del = ex.filter(e => DELIVERY_KEYWORDS.some(w => (e.desc || '').toLowerCase().includes(w)));
    if (del.length >= 5) notes.push('**' + del.length + '** delivery orders this month. Your Swiggy rider knows your address.');
    const income = this.getIncome();
    const spent = ex.reduce((s, e) => s + e.amount, 0);
    const rate = income > 0 ? ((income - spent) / income) * 100 : 0;
    const goal = getSavingsGoalPct();
    if (rate < goal && spent > 0) notes.push('Savings **' + rate.toFixed(0) + '%** — below your **' + goal + '%** goal.');

    const badge = el('aiNavBadge');
    if (notes.length) {
      if (badge) badge.style.display = '';
      el('aiFab')?.classList.add('has-alert');
    } else {
      if (badge) badge.style.display = 'none';
      el('aiFab')?.classList.remove('has-alert');
    }
    const box = el('aiNotifs');
    if (box) box.innerHTML = notes.length ? notes.join('<br><br>') : 'All quiet. For now.';

    notes.slice(0, 2).forEach(n => {
      const id = n.substring(0, 40);
      if (!(S.ai.seenNotifs || []).includes(id)) {
        S.ai.seenNotifs = (S.ai.seenNotifs || []).slice(-20);
        S.ai.seenNotifs.push(id);
        save();
      }
    });
  },

  initBattle() {
    this.ensureAi();
    if (!S.ai.battle.challenges?.length) {
      S.ai.battle.challenges = [
        { id: 'noswiggy', name: 'No Swiggy 7 days', days: 7, progress: 0, active: true },
        { id: 'nodelivery', name: 'Zero delivery week', days: 7, progress: 0, active: false },
        { id: 'save5k', name: 'Save ₹5,000 this month', days: 30, progress: 0, active: true },
      ];
    }
    const BADGES = [
      { id: 'first_streak', name: '3-Day Clean', need: 3 },
      { id: 'week_streak', name: 'Week Warrior', need: 7 },
      { id: 'no_stupid', name: 'Zero Stupid Week', need: 0 },
    ];
    const stupidWeek = S.expenses.filter(e => e.date >= isoDate(new Date(Date.now() - 7 * 86400000)) && (e.aiTag || this.classifyExpense(e)) === 'stupidity');
    if (S.ai.battle.streak >= 3 && !S.ai.battle.badges.includes('first_streak')) S.ai.battle.badges.push('first_streak');
    if (S.ai.battle.streak >= 7 && !S.ai.battle.badges.includes('week_streak')) S.ai.battle.badges.push('week_streak');
    if (!stupidWeek.length && !S.ai.battle.badges.includes('no_stupid')) S.ai.battle.badges.push('no_stupid');
    save();
    return BADGES;
  },

  renderBattle() {
    this.initBattle();
    const html = S.ai.battle.challenges.map(c => `
      <div class="ai-tool-card" style="cursor:default">
        <h4>${esc(c.name)}</h4>
        <p>${c.active ? 'Active · ' + c.days + ' day challenge' : 'Inactive'}</p>
        <button class="btn btn-outline btn-xs" style="margin-top:6px" onclick="PaisaAI.toggleChallenge('${c.id}')">${c.active ? 'Pause' : 'Start'}</button>
      </div>`).join('');
    const bhtml = (S.ai.battle.badges || []).map(b => `<span class="ai-badge earned">${esc(b.replace(/_/g, ' '))}</span>`).join('') || '<span style="font-size:.7rem;color:var(--ink3)">No badges yet. Stop ordering biryani at midnight.</span>';
    const pane = el('aiBattleContent');
    if (pane) pane.innerHTML = '<div style="font-size:.72rem;margin-bottom:10px;">🔥 Streak: <strong>' + (S.ai.battle.streak || 0) + '</strong> days</div>' + html + '<div style="margin-top:12px;font-size:.65rem;color:var(--ink3);">BADGES</div>' + bhtml;
    const ch = el('aiChallenges');
    if (ch) ch.innerHTML = html;
    const bg = el('aiBadges');
    if (bg) bg.innerHTML = bhtml;
    const st = el('aiStreak');
    if (st) st.textContent = S.ai.battle.streak || 0;
    const bc = el('aiBadgeCount');
    if (bc) bc.textContent = (S.ai.battle.badges || []).length;
  },

  toggleChallenge(id) {
    const c = S.ai.battle.challenges.find(x => x.id === id);
    if (c) { c.active = !c.active; save(); this.renderBattle(); }
  },

  onExpenseAdded(exp) {
    const tag = exp.aiTag || this.classifyExpense(exp);
    if (tag === 'stupidity') {
      const roasts = [
        '₹' + fmt(exp.amount) + ' on **' + exp.desc + '**? Classified: Pure Stupidity™.',
        'Another one for the "why am I broke" pile: ' + exp.desc + '.',
        'Your future self just filed a complaint about this ₹' + fmt(exp.amount) + ' purchase.',
      ];
      setTimeout(() => {
        if (this.panelOpen || S.ai.proactive) this.addBotMsg(roasts[Math.floor(Math.random() * roasts.length)]);
      }, 400);
    }
    this.updateStreak(tag);
    this.checkNotifications();
    this.updateDashboardWidgets();
  },

  updateStreak(tag) {
    this.ensureAi();
    const td = today();
    if (tag !== 'stupidity') {
      if (S.ai.battle.lastCleanDay !== td) {
        const y = new Date(); y.setDate(y.getDate() - 1);
        if (S.ai.battle.lastCleanDay === isoDate(y)) S.ai.battle.streak = (S.ai.battle.streak || 0) + 1;
        else S.ai.battle.streak = 1;
        S.ai.battle.lastCleanDay = td;
        save();
      }
    } else {
      S.ai.battle.streak = 0;
      save();
    }
  },

  renderScoreBars(containerId, bars) {
    const box = el(containerId);
    if (!box) return;
    box.innerHTML = bars.map(b => `
      <div class="ai-sbar-row">
        <span class="ai-sbar-l">${b.l}</span>
        <div class="ai-sbar-t"><div class="ai-sbar-f" style="width:${b.v}%;background:${b.v > 70 ? '#4ade94' : b.v > 40 ? '#fbbf24' : '#ff7070'}"></div></div>
        <span class="ai-sbar-v">${b.v}</span>
      </div>`).join('');
  },

  updateGoalBar() {
    const bar = el('aiPanelGoalBar');
    if (!bar) return;
    const rate = getSavingsRate();
    const goal = getSavingsGoalPct();
    const on = rate >= goal;
    bar.textContent = 'Savings: ' + rate.toFixed(1) + '% · Goal ' + goal + '%' + (on ? ' ✓' : ' — push harder');
  },

  updateDashboardWidgets() {
    const sc = this.computeScore();
    const pred = this.predictMonth();
    this.updateGoalBar();
    const dn = el('dashScoreNum');
    if (dn) dn.textContent = sc.overall + '/100';
    const dv = el('dashScoreVerdict');
    if (dv) {
      const onGoal = getSavingsRate() >= getSavingsGoalPct();
      dv.textContent = onGoal
        ? 'On track for your ' + getSavingsGoalPct() + '% savings goal.'
        : 'Behind your ' + getSavingsGoalPct() + '% savings goal — open chat.';
    }
    if (el('dashScoreToday')) el('dashScoreToday').textContent = '₹' + fmt(sc.todaySpent);
    if (el('dashScorePred')) el('dashScorePred').textContent = '₹' + fmt(Math.round(pred.projected));
    this.renderScoreBars('dashScoreBars', sc.bars);
  },

  renderView() {
    const sc = this.computeScore();
    const pred = this.predictMonth();
    if (el('aiViewScore')) el('aiViewScore').textContent = sc.overall + '/100';
    if (el('aiViewVerdict')) el('aiViewVerdict').textContent = sc.withinBudget
      ? 'Today: ₹' + fmt(sc.todaySpent) + ' — within daily budget'
      : 'Today: ₹' + fmt(sc.todaySpent) + ' — ₹' + fmt(Math.round(sc.todaySpent - sc.dailyBudget)) + ' over daily limit';
    this.renderScoreBars('aiViewScoreBars', sc.bars);
    this.runRealityCheck(false);
    if (el('aiFutureYou')) {
      el('aiFutureYou').className = 'insight-body';
      el('aiFutureYou').innerHTML = 'If you keep wasting like this for <strong>12 months</strong>, you could lose <strong>₹' + fmt(this.futureYou(12)) + '</strong> that could\'ve gone into investments or your goals.';
    }
    if (el('aiPredictions')) {
      el('aiPredictions').className = 'insight-body';
      el('aiPredictions').innerHTML = 'Projected month: <strong>₹' + fmt(Math.round(pred.projected)) + '</strong><br>'
        + (pred.brokeDay ? 'Running out of budget pace by day <strong>' + pred.brokeDay + '</strong><br>' : '')
        + (pred.dangerous ? 'Watch <strong>' + (C[pred.dangerous[0]]?.label || pred.dangerous[0]) + '</strong> — ₹' + fmt(pred.dangerous[1]) + ' so far' : '');
    }
    const habits = this.detectHabits();
    if (el('aiHabits')) {
      el('aiHabits').className = 'insight-body';
      el('aiHabits').innerHTML = habits.length ? habits.map(h => '• ' + esc(h)).join('<br>') : 'No bad patterns detected yet. Keep logging.';
    }
    this.checkNotifications();
    this.renderBattle();
  },

  renderSettings() {
    this.ensureAi();
    if (el('aiApiKey')) el('aiApiKey').value = S.ai.apiKey || '';
    if (el('aiGrokApiKey')) el('aiGrokApiKey').value = S.ai.grokApiKey || '';
    if (el('aiModel')) el('aiModel').value = S.ai.model || 'gpt-4o-mini';
    if (el('aiGrokModel')) el('aiGrokModel').value = S.ai.grokModel || 'grok-4.20-reasoning';
    if (el('aiGrokVisionModel')) el('aiGrokVisionModel').value = S.ai.grokVisionModel || 'grok-4.3';
    if (el('aiCity')) el('aiCity').value = S.ai.city || 'Vadodara';
    if (el('aiProactive')) el('aiProactive').checked = S.ai.proactive !== false;
    if (el('aiNotifToggle')) el('aiNotifToggle').checked = S.ai.notifications !== false;
  },

  renderQuickChips() {
    const chips = ['Today\'s spend', 'Am I on track?', 'Reality check', 'Can I afford ₹5k?', 'Weekly summary'];
    const box = el('aiQuickChips');
    if (box) box.innerHTML = chips.map(c => `<button type="button" class="ai-qchip" onclick="PaisaAI.askQuick(${JSON.stringify(c)})">${esc(c)}</button>`).join('');
  },

  renderChat() {
    const box = el('aiMsgs');
    if (!box) return;
    const hist = ChatStore.getHistory();
    const sub = el('aiPanelSub');
    if (sub) sub.textContent = hist.length
      ? hist.length + ' messages'
      : 'Your money, no filter';
    if (!hist.length) {
      box.innerHTML = '<div class="ai-msg bot" style="animation-delay:0s">Hey — I see every rupee you log. Ask me anything about your money.</div>';
      return;
    }
    box.innerHTML = hist.map((m, i) => {
      const isUser = m.role === 'user';
      const inner = isUser ? esc(m.text) : esc(m.text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
      return `<div class="ai-msg ${isUser ? 'user' : 'bot'}" style="animation-delay:${Math.min(i * 0.04, 0.3)}s">${inner}</div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  },

  showTyping() {
    const box = el('aiMsgs');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'ai-typing';
    t.id = 'aiTyping';
    t.innerHTML = '<span></span><span></span><span></span>';
    box.appendChild(t);
    box.scrollTop = box.scrollHeight;
  },

  hideTyping() {
    el('aiTyping')?.remove();
  },

  addBotMsg(text) {
    ChatStore.add('assistant', text);
    this.renderChat();
  },

  addUserMsg(text) {
    ChatStore.add('user', text);
    this.renderChat();
  },

  clearChat() {
    if (!confirm('Delete all chat messages? This removes cashvoid_chat.xml from your browser. Your expenses and settings stay safe.')) return;
    ChatStore.clear();
    this.renderChat();
    toast('Chat cleared', 'ok');
  },

  async importChatXml(ev) {
    const f = ev.target.files?.[0];
    if (!f) return;
    try {
      const n = await ChatStore.importFromFile(f);
      this.renderChat();
      toast('Imported ' + n + ' messages', 'ok');
    } catch {
      toast('Invalid or empty XML file', true);
    }
    ev.target.value = '';
  },

  async askQuick(q) {
    this.openPanel();
    el('aiInput').value = q;
    await this.send();
  },

  normalizeReceipt(j) {
    if (!j || typeof j !== 'object') return null;
    const desc = String(j.desc || j.merchant || j.store || j.name || '').trim();
    let amount = j.amount ?? j.total ?? j.grandTotal ?? j.grand_total;
    if (typeof amount === 'string') amount = parseFloat(amount.replace(/[₹,\s]/g, ''));
    amount = parseFloat(amount);
    if (!desc || !amount || isNaN(amount) || amount <= 0) return null;
    let date = j.date || j.transactionDate || today();
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const d = new Date(date);
      if (!isNaN(d.getTime())) date = isoDate(d);
      else date = today();
    }
    const cats = Object.keys(C);
    let category = String(j.category || 'other').toLowerCase();
    if (!cats.includes(category)) category = 'other';
    return { desc, amount, date, category, verdict: j.verdict || '' };
  },

  parseReceiptJson(raw) {
    if (!raw) return null;
    const text = String(raw).trim();
    try {
      const direct = this.normalizeReceipt(JSON.parse(text.replace(/```json\s*|```/gi, '').trim()));
      if (direct) return direct;
    } catch (_) {}
    const block = text.match(/\{[\s\S]*\}/);
    if (block) {
      try {
        const parsed = this.normalizeReceipt(JSON.parse(block[0]));
        if (parsed) return parsed;
      } catch (_) {}
    }
    const amtM = text.match(/"(?:amount|total|grandTotal)"\s*:\s*"?([\d,]+(?:\.\d+)?)"?/i)
      || text.match(/(?:total|amount|grand total)[":\s]+₹?\s*([\d,]+(?:\.\d+)?)/i);
    const descM = text.match(/"(?:desc|merchant|store|name)"\s*:\s*"([^"]+)"/i);
    if (amtM && descM) {
      return this.normalizeReceipt({
        desc: descM[1],
        amount: amtM[1],
        date: today(),
        category: 'other',
      });
    }
    return null;
  },

  addExpenseFromReceipt(rec) {
    const r = this.normalizeReceipt(rec);
    this.lastAddExpenseError = '';
    if (!r) return false;
    const bank = primaryBank();
    if (!bank) {
      this.lastAddExpenseError = 'Add a bank account in Settings first.';
      return false;
    }
    if (bank.balance < r.amount) {
      this.lastAddExpenseError = 'Not enough balance in ' + bank.name + ' (₹' + fmt(bank.balance) + ' available).';
      return false;
    }
    bank.balance -= r.amount;
    syncBalanceFromBanks();
    const aiTag = this.classifyExpense({ desc: r.desc, amount: r.amount, category: r.category });
    S.expenses.unshift({
      id: Date.now(),
      desc: r.desc,
      amount: r.amount,
      category: r.category,
      date: r.date,
      mode: 'UPI',
      note: 'Receipt scan',
      aiTag,
      bankId: bank.id,
    });
    save();
    renderAll();
    this.onExpenseAdded({ desc: r.desc, amount: r.amount, category: r.category, aiTag });
    return r;
  },

  tryManualExpense(text) {
    const m = text.match(/(?:add|log)\s+(?:expens\w*|enese)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(?:for|on|at|[-–—])?\s*(.+)/i);
    if (!m) return null;
    const added = this.addExpenseFromReceipt({
      desc: m[2].trim(),
      amount: m[1],
      category: 'other',
      date: today(),
    });
    if (!added) return this.lastAddExpenseError ? this.lastAddExpenseError : null;
    return '**Expense added:** ' + added.desc + ' — **₹' + fmt(added.amount) + '**. See **Transactions**.';
  },

  tryConfirmReceipt(text) {
    const t = text.toLowerCase();
    if (!this.lastReceipt) return null;
    const wantsAdd = /add|log|save|record|confirm|yes|enter|enese|expens/.test(t)
      && (/receipt|expens|enese|this|it|scan|upload/.test(t) || t.length < 40);
    if (!wantsAdd) return null;
    const added = this.addExpenseFromReceipt(this.lastReceipt);
    if (!added) {
      if (this.lastAddExpenseError) return this.lastAddExpenseError;
      return 'I still need a valid **amount** and **description** from the receipt. Upload again or type: *Add expense ₹500 for groceries*.';
    }
    this.lastReceipt = null;
    return '**Expense added:** ' + added.desc + ' — **₹' + fmt(added.amount) + '** (' + (C[added.category]?.label || added.category) + ', ' + added.date + '). Check **Transactions**.';
  },

  async send() {
    const inp = el('aiInput');
    const text = (inp?.value || '').trim();
    if (!text || this.loading) return;
    inp.value = '';
    this.addUserMsg(text);
    this.loading = true;
    this.showTyping();

    this._apiFailedThisSend = false;
    let reply = this.tryManualExpense(text);
    if (!reply) reply = this.tryConfirmReceipt(text);
    if (!reply && this.canAnswerLocally(text)) {
      this.lastApiError = null;
      reply = this.localReply(text);
    }
    if (!reply && this.hasAnyAiKey()) {
      reply = await this.callOpenAI(text);
      if (!reply) this._apiFailedThisSend = true;
    }
    if (!reply) reply = this.localReply(text);

    this.hideTyping();
    this.addBotMsg(reply);
    this.loading = false;

    if (/remember|weakness|habit/i.test(text)) {
      S.ai.memory.notes = (S.ai.memory.notes || []).slice(-10);
      S.ai.memory.notes.push({ t: Date.now(), note: text });
      save();
    }
  },

  async scanReceipt(ev) {
    const f = ev.target.files?.[0];
    if (!f) return;
    this.openPanel();
    this.addUserMsg('[Uploaded receipt: ' + f.name + ']');
    this.loading = true;
    this.showTyping();

    if (!this.hasAnyAiKey()) {
      this.hideTyping();
      this.loading = false;
      this.addBotMsg(
        '**Receipt scan needs an API key** in Settings → AI Coach.\n\n'
        + 'Add **OpenAI** and/or **Grok (fallback)**. Or type: *Add expense ₹500 for Swiggy*'
      );
      ev.target.value = '';
      return;
    }

    let b64;
    try {
      b64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(f);
      });
    } catch {
      this.hideTyping();
      this.loading = false;
      this.addBotMsg('Could not read that image file.');
      ev.target.value = '';
      return;
    }

    try {
      const { raw, usedFallback } = await this.scanReceiptVision(b64);
      const parsed = this.parseReceiptJson(raw);
      this.lastReceipt = parsed;

      if (parsed) {
        const added = this.addExpenseFromReceipt(parsed);
        this.hideTyping();
        this.loading = false;
        let msg =
          '**Receipt logged automatically**\n\n'
          + '• **' + added.desc + '** — ₹' + fmt(added.amount) + '\n'
          + '• Category: ' + (C[added.category]?.label || added.category) + ' · Date: ' + added.date + '\n'
          + (parsed.verdict ? '\n' + parsed.verdict : '');
        if (usedFallback) msg += '\n\n_(Scanned via Grok — OpenAI unavailable.)_';
        this.addBotMsg(msg);
        toast('Receipt added: ₹' + fmt(added.amount), 'ok');
      } else {
        this.hideTyping();
        this.loading = false;
        this.addBotMsg(
          'I read the receipt but could not parse the total.\n\n'
          + 'Raw scan:\n' + esc(raw).substring(0, 400) + '\n\n'
          + 'Reply **add this expense** or type: *Add expense ₹___ for ___*'
        );
      }
    } catch (e) {
      this.hideTyping();
      this.loading = false;
      const help = this.apiErrorHelp(e.message);
      this.lastApiError = help.type;
      this.addBotMsg(help.userMsg);
      if (help.type === 'quota' || help.type === 'auth' || help.type === 'rate') {
        setTimeout(() => this.promptManualReceipt(), 300);
      }
    }
    ev.target.value = '';
  },

  toggleVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Voice not supported in this browser', true); return; }
    const btn = el('aiVoiceBtn');
    if (this.voiceRec) {
      this.voiceRec.stop();
      return;
    }
    this.voiceRec = new SR();
    this.voiceRec.lang = 'en-IN';
    this.voiceRec.onresult = (e) => {
      const t = e.results[0][0].transcript;
      el('aiInput').value = (el('aiInput').value + ' ' + t).trim();
      btn?.classList.remove('recording');
      this.voiceRec = null;
    };
    this.voiceRec.onend = () => { btn?.classList.remove('recording'); this.voiceRec = null; };
    this.voiceRec.onerror = () => { btn?.classList.remove('recording'); this.voiceRec = null; };
    btn?.classList.add('recording');
    this.voiceRec.start();
    this.openPanel();
  },

  openPanel() {
    this.panelOpen = true;
    el('aiPanel')?.classList.add('open');
    el('aiOverlay')?.classList.add('on');
    el('aiFab')?.classList.add('panel-open');
    this.renderChat();
    this.renderQuickChips();
    this.updateDashboardWidgets();
  },

  closePanel() {
    this.panelOpen = false;
    el('aiPanel')?.classList.remove('open');
    el('aiOverlay')?.classList.remove('on');
    el('aiFab')?.classList.remove('panel-open');
  },

  togglePanel() {
    if (this.panelOpen) this.closePanel();
    else this.openPanel();
  },

  onAppOpen() {
    this.ensureAi();
    this.updateDashboardWidgets();
    this.checkNotifications();
    this.initBattle();
    if (!S.ai.proactive) return;
    if (sessionStorage.getItem('paisa_ai_greeted')) return;
    sessionStorage.setItem('paisa_ai_greeted', '1');
    setTimeout(() => {
      this.openPanel();
      const sc = this.computeScore();
      const todaySpent = this.todayExpenses().reduce((s, e) => s + e.amount, 0);
      const rate = getSavingsRate();
      const goal = getSavingsGoalPct();
      let greet = 'Hey Vedansh. Score **' + sc.overall + '/100** · Today **₹' + fmt(todaySpent) + '**. ';
      greet += rate >= goal
        ? 'Savings **' + rate.toFixed(1) + '%** — hitting your **' + goal + '%** goal.'
        : 'Savings **' + rate.toFixed(1) + '%** — your goal is **' + goal + '%**. We need to talk.';
      if (this.spendingIsBad()) greet += '\n\nYeah… your spending this month is rough. Ask me anything.';
      this.addBotMsg(greet);
    }, 1200);
  },

  init() {
    this.ensureAi();
    ChatStore.load();
    this.renderQuickChips();
    this.updateDashboardWidgets();
    S.expenses.forEach(e => { if (!e.aiTag) e.aiTag = this.classifyExpense(e); });
    save();
  },
};
