/* ════════════════════════════════════════════════════════════════════
   CHAT XML STORE — separate from main finance JSON
════════════════════════════════════════════════════════════════════ */
const CHAT_XML_KEY = 'cashvoid_chat.xml';

function chatXmlScopedKey() {
  if (typeof Auth !== 'undefined' && typeof Auth.getScopedKey === 'function') {
    return Auth.getScopedKey(CHAT_XML_KEY);
  }
  return CHAT_XML_KEY;
}

const ChatStore = {
  messages: [],

  escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  toXml(msgs) {
    const items = msgs.map(m =>
      `  <message role="${this.escXml(m.role)}" time="${this.escXml(m.time || '')}">${this.escXml(m.text)}</message>`
    ).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<cashvoid-chat app="CashVoid" updated="${new Date().toISOString()}">\n${items}\n</cashvoid-chat>`;
  },

  fromXml(xml) {
    try {
      const doc = new DOMParser().parseFromString(xml, 'text/xml');
      if (doc.querySelector('parsererror')) return [];
      return [...doc.querySelectorAll('message')].map(n => ({
        role: n.getAttribute('role') === 'user' ? 'user' : 'assistant',
        text: n.textContent || '',
        time: n.getAttribute('time') || '',
      }));
    } catch { return []; }
  },

  load() {
    const xml = localStorage.getItem(chatXmlScopedKey());
    if (xml) {
      this.messages = this.fromXml(xml);
      return;
    }
    if (S.ai?.chatHistory?.length) {
      this.messages = S.ai.chatHistory.map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        text: m.text || '',
        time: new Date().toISOString(),
      }));
      this.persist();
    }
  },

  persist() {
    if (this.messages.length) {
      localStorage.setItem(chatXmlScopedKey(), this.toXml(this.messages));
    } else {
      localStorage.removeItem(chatXmlScopedKey());
    }
    if (S.ai) S.ai.chatHistory = [];
  },

  add(role, text) {
    this.messages.push({ role, text, time: new Date().toISOString() });
    if (this.messages.length > 80) this.messages = this.messages.slice(-80);
    this.persist();
  },

  clear() {
    this.messages = [];
    localStorage.removeItem(chatXmlScopedKey());
    if (S.ai) S.ai.chatHistory = [];
    save();
  },

  getHistory() { return this.messages; },

  exportFile() {
    dlFile(this.toXml(this.messages), 'application/xml', 'cashvoid_chat.xml');
    toast('Chat exported as XML', 'ok');
  },

  importFromFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const msgs = this.fromXml(r.result);
        if (!msgs.length) { reject(new Error('empty')); return; }
        this.messages = msgs.slice(-80);
        this.persist();
        resolve(msgs.length);
      };
      r.onerror = () => reject(new Error('read'));
      r.readAsText(file);
    });
  },
};
