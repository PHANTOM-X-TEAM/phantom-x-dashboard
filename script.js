/* PHANTOM X client. Only the public Supabase key belongs here. */
(() => {
  'use strict';
  const SUPABASE_URL = 'https://zvlkuqpqcjobpaqbkmwi.supabase.co';
  const SUPABASE_PUBLIC_KEY = 'sb_publishable_ESKUd3-IoXlHz9KmDUyWOg_ua79sNwp';
  const pageNames = { overview: 'Overview', dashboard: 'Dashboard', getkey: 'Get Key', support: 'Support' };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  let supabaseClient = null;
  let authMode = 'signin';
  let currentUser = null;

  function showPage(page) {
    if (!pageNames[page]) return;
    $$('.page').forEach(el => el.classList.toggle('active', el.id === page));
    $$('.nav').forEach(el => el.classList.toggle('active', el.dataset.page === page));
    const crumb = $('#crumbTitle'); if (crumb) crumb.textContent = pageNames[page];
    closeMenu(); window.scrollTo({ top: 0, behavior: 'smooth' });
    if (page === 'getkey') refreshKey();
  }
  function closeMenu() { $('#sidebar')?.classList.remove('open'); $('#scrim')?.classList.remove('show'); }
  function openMenu() { $('#sidebar')?.classList.add('open'); $('#scrim')?.classList.add('show'); }
  function hideModal() { $('#modal')?.classList.remove('show'); }
  function setAuthMessage(message, isError = false) {
    const el = $('#authMessage'); if (!el) return;
    el.textContent = message; el.classList.toggle('error', isError);
  }
  function setKeyMessage(message, isError = false) {
    const el = $('#keyStatus'); if (!el) return;
    el.textContent = message; el.classList.toggle('error', isError);
  }
  function showLogin(mode = 'signin') {
    authMode = mode;
    const modal = $('#modal'), text = $('#modalText'); if (!modal || !text) return;
    $('#modalSymbol').textContent = 'PX';
    $('#modalLabel').textContent = 'ACCOUNT ACCESS';
    $('#modalTitle').textContent = mode === 'signup' ? 'Create your PHANTOM X account' : 'Sign in to PHANTOM X';
    text.innerHTML = `
      <form class="auth-form" id="emailForm">
        <label for="authEmail">EMAIL / USERNAME</label>
        <input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required>
        <label for="authPassword">PASSWORD</label>
        <input id="authPassword" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="8" placeholder="At least 8 characters" required>
        <button class="primary full auth-submit" id="emailSubmit" type="submit">${mode === 'signup' ? 'CREATE ACCOUNT' : 'SIGN IN'}</button>
      </form>
      <div class="auth-switch">${mode === 'signup' ? 'Already have an account?' : 'New to PHANTOM X?'} <button id="authSwitch" type="button">${mode === 'signup' ? 'Sign in' : 'Create account'}</button></div>
      ${mode === 'signin' ? '<div class="auth-switch"><button id="forgotPassword" type="button">Forgot password?</button></div>' : '<p class="auth-terms">Use a valid email. Password must be at least 8 characters.</p>'}
      <div class="auth-message" id="authMessage" role="status"></div>`;
    const okay = $('#modalOkay'); if (okay) okay.style.display = 'none';
    modal.classList.add('show');
    $('#emailForm')?.addEventListener('submit', submitEmailAuth);
    $('#authSwitch')?.addEventListener('click', () => showLogin(authMode === 'signup' ? 'signin' : 'signup'));
    $('#forgotPassword')?.addEventListener('click', sendPasswordReset);
  }
  async function submitEmailAuth(event) {
    event.preventDefault();
    if (!supabaseClient) return setAuthMessage('Login service did not load. Refresh the page and try again.', true);
    const email = $('#authEmail')?.value.trim(), password = $('#authPassword')?.value;
    const button = $('#emailSubmit'); if (!email || !password) return;
    button.disabled = true; setAuthMessage(authMode === 'signup' ? 'Creating account…' : 'Signing in…');
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabaseClient.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) { setAuthMessage('Account created. You are signed in.'); hideModal(); await syncUser(data.user); }
        else setAuthMessage('Account created. Check your email to confirm it, then sign in.');
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setAuthMessage('Signed in successfully.'); hideModal(); await syncUser(data.user);
      }
    } catch (error) { setAuthMessage(error.message || 'Authentication failed.', true); }
    finally { if (button) button.disabled = false; }
  }
  async function sendPasswordReset() {
    const email = $('#authEmail')?.value.trim();
    if (!email) return setAuthMessage('Enter your account email first.', true);
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    setAuthMessage(error ? error.message : 'Password setup link sent. Open your email to create a password.', !!error);
  }
  function showSetPassword() {
    const modal = $('#modal'), text = $('#modalText'); if (!modal || !text) return;
    $('#modalSymbol').textContent = 'PX'; $('#modalLabel').textContent = 'SECURE ACCOUNT SETUP'; $('#modalTitle').textContent = 'Create your password';
    text.innerHTML = `<form class="auth-form" id="newPasswordForm"><label for="newPassword">NEW PASSWORD</label><input id="newPassword" type="password" minlength="8" autocomplete="new-password" required placeholder="At least 8 characters"><label for="confirmPassword">CONFIRM PASSWORD</label><input id="confirmPassword" type="password" minlength="8" autocomplete="new-password" required placeholder="Enter password again"><button class="primary full" id="savePasswordBtn" type="submit">SAVE PASSWORD</button></form><div class="auth-message" id="authMessage" role="status"></div>`;
    const okay = $('#modalOkay'); if (okay) okay.style.display = 'none'; modal.classList.add('show');
    $('#newPasswordForm')?.addEventListener('submit', async e => { e.preventDefault(); const password = $('#newPassword').value, confirm = $('#confirmPassword').value, btn = $('#savePasswordBtn'); if (password !== confirm) return setAuthMessage('Passwords do not match.', true); btn.disabled = true; setAuthMessage('Saving password…'); const { error } = await supabaseClient.auth.updateUser({ password }); if (error) setAuthMessage(error.message, true); else { setAuthMessage('Password saved. You can now sign in with email and password.'); setTimeout(() => { hideModal(); showLogin('signin'); }, 900); } btn.disabled = false; });
  }
  function updateProfile(user) {
    currentUser = user || null;
    const name = user ? (user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'User') : 'Guest User';
    const guest = $('.guest');
    if (guest) { const b = $('b', guest), small = $('small', guest), icon = $('span', guest); if (b) b.textContent = name; if (small) small.textContent = user ? 'Signed in' : 'Not signed in'; if (icon) icon.textContent = user ? name[0].toUpperCase() : 'G'; guest.dataset.modal = user ? 'logout' : 'login'; }
    const welcome = $('#dashboard .welcome');
    if (welcome) { const h = $('h3', welcome), p = $('p', welcome), btn = $('button', welcome); if (h) h.textContent = name; if (p) p.textContent = user ? 'Your PHANTOM X account is connected.' : 'Sign in to connect your PHANTOM X account.'; if (btn) { btn.textContent = user ? '↪ SIGN OUT' : '↗ SIGN IN'; btn.dataset.modal = user ? 'logout' : 'login'; } }
    const profile = $('#dashboard .profile');
    if (profile) { const b = $('b', profile), small = $('small', profile), avatar = $('.big-avatar', profile); if (b) b.textContent = name; if (small) small.textContent = user ? 'Authenticated account' : 'Not authenticated'; if (avatar) avatar.textContent = user ? name[0].toUpperCase() : 'G'; }
    const info = $$('#dashboard .info b');
    if (info.length >= 3) { info[0].textContent = user?.id || 'Not available'; info[1].textContent = user?.email || 'Not connected'; info[2].textContent = user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'; }
    const tag = $('#dashboard .panel-head .tag'); if (tag) { tag.textContent = user ? 'SIGNED IN' : 'GUEST MODE'; tag.classList.toggle('amber', !user); }
    $$('[data-modal="login"]').forEach(el => { if (el.classList.contains('guest')) return; el.textContent = user ? 'SIGN OUT' : '↗ Sign in'; el.dataset.modal = user ? 'logout' : 'login'; });
    if (user) refreshKey(); else renderKey(null);
  }
  async function syncUser(user) { updateProfile(user); }
  async function logout() {
    const buttons = $$('[data-modal="logout"]'); buttons.forEach(b => b.disabled = true);
    try { const { error } = await supabaseClient.auth.signOut({ scope: 'local' }); if (error) throw error; hideModal(); updateProfile(null); setKeyMessage('You have been signed out.'); }
    catch (error) { alert(error.message || 'Could not sign out.'); }
    finally { buttons.forEach(b => b.disabled = false); }
  }
  async function invokeLicenseManager(action, extra = {}) {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Please sign in again.');
    const { data, error } = await supabaseClient.functions.invoke('license-manager', { body: { action, ...extra }, headers: { Authorization: `Bearer ${token}` } });
    if (error) {
      let message = error.message || 'License request failed';
      try { const response = error.context; if (response instanceof Response) { const raw = await response.clone().text(); const parsed = JSON.parse(raw); message = parsed.message || parsed.error || message; } } catch (_) {}
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  function renderKey(key) {
    const panel = $('#keyResult'); if (!panel) return;
    if (!key) {
      panel.innerHTML = `<div class="key-orbit">⌑</div><h2>Your key starts here<span>.</span></h2><p>${currentUser ? 'Your account is ready. Complete the secure verification step to receive a key.' : 'Sign in with your email and password to request your access key.'}</p><button class="primary" id="startKeyBtn">⌑ &nbsp; GET KEY <b>→</b></button><small>One active regular key per account</small>`;
      $('#startKeyBtn')?.addEventListener('click', startKeyFlow); return;
    }
    panel.innerHTML = `<div class="key-live-label">● ${key.status === 'activated' ? 'ACTIVATED KEY' : 'YOUR KEY'}</div><h2>Your access key<span>.</span></h2><div class="key-value" id="keyValue"></div><div class="key-meta"><span>STATUS</span><b>${key.status || 'unused'}</b></div>${key.expires_at ? `<div class="key-meta"><span>EXPIRES</span><b>${new Date(key.expires_at).toLocaleString()}</b></div>` : '<div class="key-meta"><span>VALIDITY</span><b>Starts on first app activation</b></div>'}<button class="primary" id="copyKeyBtn">COPY KEY</button>`;
    $('#keyValue').textContent = key.key_value;
    $('#copyKeyBtn')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(key.key_value); setKeyMessage('Key copied.'); } catch (_) { setKeyMessage('Copy unavailable. Select the key and copy it manually.', true); } });
  }
  async function refreshKey() {
    if (!currentUser || !supabaseClient) { renderKey(null); return; }
    setKeyMessage('Checking your account…');
    try {
      const data = await invokeLicenseManager('get_active_key');
      renderKey(data?.key || null); setKeyMessage(data?.key ? 'Your account key is ready.' : 'No active key found.');
    } catch (error) { renderKey(null); setKeyMessage(error.message || 'Could not load key information.', true); }
  }
  async function startKeyFlow() {
    if (!currentUser) { showLogin('signin'); return; }
    const button = $('#startKeyBtn'); if (button) button.disabled = true;
    setKeyMessage('Starting secure verification…');
    try {
      const data = await invokeLicenseManager('start_key');
      if (data?.key) { renderKey(data.key); setKeyMessage('Key loaded.'); }
      else if (data?.shortUrl && /^https:\/\//i.test(data.shortUrl)) location.assign(data.shortUrl);
      else setKeyMessage(data?.message || 'Secure link verification is not connected yet. No key was issued.', true);
    } catch (error) { setKeyMessage(error.message || 'Could not start key request.', true); }
    finally { if (button) button.disabled = false; }
  }
  function showNotice() {
    $('#modalSymbol').textContent = 'i'; $('#modalLabel').textContent = 'PHANTOM X'; $('#modalTitle').textContent = 'Notifications';
    $('#modalText').textContent = 'There are no new notifications right now.'; const okay = $('#modalOkay'); if (okay) okay.style.display = ''; $('#modal')?.classList.add('show');
  }
  function init() {
    // Navigation and modal events are initialized independently of Supabase.
    $$('[data-page]').forEach(el => el.addEventListener('click', () => showPage(el.dataset.page)));
    $$('[data-go]').forEach(el => el.addEventListener('click', () => showPage(el.dataset.go)));
    $('#openMenu')?.addEventListener('click', openMenu); $('#closeMenu')?.addEventListener('click', closeMenu); $('#scrim')?.addEventListener('click', closeMenu);
    $('#modalX')?.addEventListener('click', hideModal); $('#modalOkay')?.addEventListener('click', hideModal);
    $('#modal')?.addEventListener('click', e => { if (e.target.id === 'modal') hideModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { hideModal(); closeMenu(); } });
    $$('[data-modal]').forEach(el => el.addEventListener('click', () => { const type = el.dataset.modal; if (type === 'login') showLogin('signin'); else if (type === 'logout') logout(); else if (type === 'notice' || type === 'key') showNotice(); }));
    $$('.faq-item button').forEach(btn => btn.addEventListener('click', () => { const item = btn.closest('.faq-item'), wasOpen = item.classList.contains('open'); $$('.faq-item').forEach(x => x.classList.remove('open')); if (!wasOpen) item.classList.add('open'); }));
    $('#startKeyBtn')?.addEventListener('click', startKeyFlow);
    if (!window.supabase?.createClient) { console.error('Supabase JS did not load'); return; }
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
    supabaseClient.auth.onAuthStateChange((event, session) => { updateProfile(session?.user || null); if (event === 'PASSWORD_RECOVERY') showSetPassword(); });
    supabaseClient.auth.getSession().then(({ data, error }) => { if (error) throw error; updateProfile(data.session?.user || null); }).catch(error => console.error('Auth initialization failed:', error));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
