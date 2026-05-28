/* ════════════════════════════════════════════════════════════════════
   AUTH (SIGN IN / SIGN UP)
════════════════════════════════════════════════════════════════════ */
(function () {
  let currentUser = null;

  function usersKey() { return typeof AUTH_USERS_KEY === 'string' ? AUTH_USERS_KEY : 'cashvoid_users_v1'; }
  function sessionKey() { return typeof AUTH_SESSION_KEY === 'string' ? AUTH_SESSION_KEY : 'cashvoid_session_v1'; }
  function appDataKey() { return typeof KEY === 'string' ? KEY : 'paisa_v2'; }
  function escSafe(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function loadUsers() {
    try {
      return JSON.parse(localStorage.getItem(usersKey()) || '[]');
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(usersKey(), JSON.stringify(users));
  }

  function updateUser(userId, updater) {
    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx < 0) return null;
    const next = updater({ ...users[idx] });
    if (!next) return null;
    users[idx] = next;
    saveUsers(users);
    return next;
  }

  function userByEmail(email) {
    return loadUsers().find((u) => String(u.email).toLowerCase() === String(email).toLowerCase()) || null;
  }

  function userById(id) {
    return loadUsers().find((u) => u.id === id) || null;
  }

  function genId() {
    return 'u_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  async function hashPassword(password) {
    if (window.crypto?.subtle && window.TextEncoder) {
      const data = new TextEncoder().encode(password);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    try { return btoa(password); } catch { return String(password); }
  }

  function showAuth(msg, error) {
    const auth = document.getElementById('authScreen');
    const app = document.querySelector('.app-shell');
    if (auth) auth.style.display = 'flex';
    if (app) app.style.display = 'none';
    setAuthMessage(msg || '', !!error);
  }

  function showApp() {
    const auth = document.getElementById('authScreen');
    const app = document.querySelector('.app-shell');
    if (auth) auth.style.display = 'none';
    if (app) app.style.display = 'flex';
  }

  function setAuthMessage(msg, isError) {
    const box = document.getElementById('authMessage');
    if (!box) return;
    const clean = (msg || '').trim();
    box.textContent = clean;
    if (!clean) {
      box.className = 'auth-msg hidden';
      return;
    }
    box.className = 'auth-msg ' + (isError ? 'err' : 'ok');
  }

  function switchAuth(mode) {
    const inBox = document.getElementById('authSignIn');
    const upBox = document.getElementById('authSignUp');
    if (!inBox || !upBox) return;
    inBox.style.display = mode === 'signin' ? 'block' : 'none';
    upBox.style.display = mode === 'signup' ? 'block' : 'none';
    setAuthMessage('', false);
  }

  function applyUserLabels() {
    const user = currentUser;
    if (!user) return;
    const name = user.name || 'User';
    const first = name.trim().charAt(0).toUpperCase() || 'U';
    const uName = document.getElementById('uName');
    const uAva = document.getElementById('uAva');
    const dashName = document.getElementById('dashGreetingName');
    const aboutName = document.getElementById('aboutUserName');
    if (uName) uName.textContent = name;
    if (uAva) uAva.textContent = first;
    if (dashName) dashName.textContent = name;
    if (aboutName) aboutName.textContent = name;
    document.title = 'CashVoid — ' + escSafe(name);
  }

  async function signUp(ev) {
    ev.preventDefault();
    const name = document.getElementById('authUpName')?.value.trim() || '';
    const email = document.getElementById('authUpEmail')?.value.trim().toLowerCase() || '';
    const password = document.getElementById('authUpPass')?.value || '';
    const confirm = document.getElementById('authUpPass2')?.value || '';

    if (name.length < 2) { setAuthMessage('Name must be at least 2 letters.', true); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setAuthMessage('Enter a valid email.', true); return; }
    if (password.length < 6) { setAuthMessage('Password must be at least 6 characters.', true); return; }
    if (password !== confirm) { setAuthMessage('Passwords do not match.', true); return; }
    if (userByEmail(email)) { setAuthMessage('Email already registered. Please sign in.', true); return; }

    const users = loadUsers();
    const role = users.length === 0 ? 'admin' : 'member';
    const passwordHash = await hashPassword(password);
    const user = {
      id: genId(),
      name,
      email,
      passwordHash,
      role,
      onboarded: false,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    localStorage.setItem(sessionKey(), user.id);
    location.reload();
  }

  async function signIn(ev) {
    ev.preventDefault();
    const email = document.getElementById('authInEmail')?.value.trim().toLowerCase() || '';
    const password = document.getElementById('authInPass')?.value || '';
    const user = userByEmail(email);
    if (!user) { setAuthMessage('No account found for this email.', true); return; }
    const passwordHash = await hashPassword(password);
    if (user.passwordHash !== passwordHash) { setAuthMessage('Wrong password.', true); return; }
    localStorage.setItem(sessionKey(), user.id);
    location.reload();
  }

  function signOut() {
    localStorage.removeItem(sessionKey());
    location.reload();
  }

  function initSession() {
    const sid = localStorage.getItem(sessionKey());
    currentUser = sid ? userById(sid) : null;
    if (!currentUser) {
      showAuth('Sign in to continue', false);
      switchAuth('signin');
      return false;
    }
    showApp();
    applyUserLabels();
    return true;
  }

  async function verifyCurrentPassword(password) {
    if (!currentUser || !password) return false;
    const hash = await hashPassword(password);
    return hash === currentUser.passwordHash;
  }

  function getCurrentUser() { return currentUser; }
  function getActiveDataKey() { return currentUser ? appDataKey() + '__' + currentUser.id : appDataKey(); }
  function getScopedKey(base) { return currentUser ? String(base) + '__' + currentUser.id : String(base); }
  function listUsers() {
    return loadUsers().map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role || 'member',
      createdAt: u.createdAt || '',
    }));
  }

  function isOnboardingPending() {
    return !!(currentUser && currentUser.onboarded === false);
  }

  function markOnboardingDone() {
    if (!currentUser) return;
    const updated = updateUser(currentUser.id, (u) => ({ ...u, onboarded: true }));
    if (updated) currentUser = updated;
  }

  function initUI() {
    document.getElementById('authGoSignUp')?.addEventListener('click', () => switchAuth('signup'));
    document.getElementById('authGoSignIn')?.addEventListener('click', () => switchAuth('signin'));
    document.getElementById('authSignInForm')?.addEventListener('submit', signIn);
    document.getElementById('authSignUpForm')?.addEventListener('submit', signUp);
    document.getElementById('logoutBtn')?.addEventListener('click', signOut);
  }

  window.Auth = {
    initUI,
    initSession,
    signOut,
    getCurrentUser,
    verifyCurrentPassword,
    getActiveDataKey,
    getScopedKey,
    listUsers,
    isOnboardingPending,
    markOnboardingDone,
  };
})();
