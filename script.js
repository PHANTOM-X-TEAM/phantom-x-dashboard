/* PHANTOM X client: public keys only. All privileged actions stay in license-manager. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://zvlkuqpqcjobpaqbkmwi.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ESKUd3-IoXlHz9KmDUyWOg_ua79sNwp';
  const FUNCTION_NAME = 'license-manager';
  const pageNames = { overview: 'Overview', dashboard: 'Dashboard', getkey: 'Get Key', support: 'Support', admin: 'Admin Panel' };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const modal = $('#modal');
  const sidebar = $('#sidebar');
  const scrim = $('#scrim');
  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  let currentUser = null;
  let currentKey = null;
  let isAdmin = false;
  let activityLabel = '—';
  let returnAttemptToken = null;
  let returnInProgress = false;

  function setText(selector, value) { const el = typeof selector === 'string' ? $(selector) : selector; if (el) el.textContent = value ?? ''; }
  function setStatus(selector, message, error = false) {
    const el = $(selector);
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('error', !!error);
    el.classList.toggle('success', !error && !!message);
  }
  function setButtonBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = label || 'PLEASE WAIT…';
    } else {
      button.disabled = false;
      if (button.dataset.originalText) button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }
  // Shared full-screen loading state for actions that require a server response.
  let loadingDepth = 0;
  let loadingOverlay = null;
  function ensureLoadingOverlay() {
    if (loadingOverlay) return loadingOverlay;
    loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'pxLoadingOverlay';
    loadingOverlay.className = 'px-loading-overlay';
    loadingOverlay.setAttribute('role', 'status');
    loadingOverlay.setAttribute('aria-live', 'polite');
    loadingOverlay.setAttribute('aria-hidden', 'true');
    loadingOverlay.innerHTML = '<div class="px-loading-card"><div class="px-spinner"></div><b id="pxLoadingTitle">PLEASE WAIT</b><span id="pxLoadingText">Connecting securely…</span></div>';
    document.body.appendChild(loadingOverlay);
    return loadingOverlay;
  }
  function showLoading(title = 'PLEASE WAIT', message = 'Connecting securely…') {
    const overlay = ensureLoadingOverlay();
    loadingDepth += 1;
    const titleEl = $('#pxLoadingTitle', overlay);
    const messageEl = $('#pxLoadingText', overlay);
    if (titleEl) titleEl.textContent = title;
    if (messageEl) messageEl.textContent = message;
    overlay.classList.add('visible');
    overlay.setAttribute('aria-hidden', 'false');
  }
  function updateLoading(title, message) {
    if (!loadingOverlay) return;
    if (title) $('#pxLoadingTitle', loadingOverlay).textContent = title;
    if (message) $('#pxLoadingText', loadingOverlay).textContent = message;
  }
  function hideLoading(force = false) {
    if (!loadingOverlay) return;
    loadingDepth = force ? 0 : Math.max(0, loadingDepth - 1);
    if (loadingDepth === 0) {
      loadingOverlay.classList.remove('visible');
      loadingOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function closeMenu() { sidebar?.classList.remove('open'); scrim?.classList.remove('show'); }
  function openMenu() { sidebar?.classList.add('open'); scrim?.classList.add('show'); }
  function go(page) {
    if (!pageNames[page]) return;
    if (page === 'admin' && !isAdmin) return;
    $$('.page').forEach(el => el.classList.toggle('active', el.id === page));
    $$('.nav').forEach(el => el.classList.toggle('active', el.dataset.page === page));
    setText('#crumbTitle', pageNames[page]);
    closeMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (page === 'getkey') refreshKey();
    if (page === 'admin' && isAdmin) loadPaidKeys();
  }
  $$('[data-page]').forEach(button => button.addEventListener('click', () => go(button.dataset.page)));
  $$('[data-go]').forEach(button => button.addEventListener('click', () => go(button.dataset.go)));
  $('#openMenu')?.addEventListener('click', openMenu);
  $('#closeMenu')?.addEventListener('click', closeMenu);
  scrim?.addEventListener('click', closeMenu);

  function hideModal() { modal?.classList.remove('show'); }
  function askWebsiteConfirm({ title = 'Confirm action', message = 'Continue?', confirmText = 'CONFIRM', danger = true } = {}) {
    return new Promise(resolve => {
      let layer = $('#pxConfirmDialog');
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'pxConfirmDialog';
        layer.className = 'px-confirm-backdrop';
        layer.innerHTML = '<section class="px-confirm-card" role="dialog" aria-modal="true" aria-labelledby="pxConfirmTitle"><div class="px-confirm-mark">!</div><div class="eyebrow">PHANTOM X SECURITY</div><h3 id="pxConfirmTitle"></h3><p id="pxConfirmMessage"></p><div class="px-confirm-actions"><button type="button" class="secondary" id="pxConfirmCancel">CANCEL</button><button type="button" class="primary" id="pxConfirmAccept">CONFIRM</button></div></section>';
        document.body.appendChild(layer);
      }
      $('#pxConfirmTitle', layer).textContent = title;
      $('#pxConfirmMessage', layer).textContent = message;
      const accept = $('#pxConfirmAccept', layer);
      accept.textContent = confirmText;
      accept.classList.toggle('danger-action', !!danger);
      layer.classList.add('show');
      const finish = value => { layer.classList.remove('show'); cleanup(); resolve(value); };
      const yes = () => finish(true), no = () => finish(false);
      const outside = event => { if (event.target === layer) no(); };
      const keydown = event => { if (event.key === 'Escape') no(); };
      function cleanup() {
        accept.removeEventListener('click', yes);
        $('#pxConfirmCancel', layer).removeEventListener('click', no);
        layer.removeEventListener('click', outside);
        document.removeEventListener('keydown', keydown);
      }
      accept.addEventListener('click', yes);
      $('#pxConfirmCancel', layer).addEventListener('click', no);
      layer.addEventListener('click', outside);
      document.addEventListener('keydown', keydown);
    });
  }
  function showLogin(mode = 'signin') {
    const signup = mode === 'signup';
    setText('#modalSymbol', 'PX');
    setText('#modalLabel', 'EMAIL ACCOUNT ACCESS');
    setText('#modalTitle', signup ? 'Create your account' : 'Sign in to PHANTOM X');
    const body = $('#modalText');
    if (!body) return;
    body.innerHTML = `
      <form class="auth-form" id="emailForm">
        <label for="authEmail">EMAIL ADDRESS</label>
        <input id="authEmail" name="email" type="email" autocomplete="email" placeholder="you@example.com" required maxlength="254">
        <label for="authPassword">PASSWORD</label>
        <input id="authPassword" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" placeholder="At least 8 characters" required>
        <button class="primary full" id="emailSubmit" type="submit">${signup ? 'CREATE ACCOUNT' : 'SIGN IN'}</button>
      </form>
      <div class="auth-switch">${signup ? 'Already have an account?' : 'New to PHANTOM X?'} <button id="authSwitch" type="button">${signup ? 'Sign in' : 'Create account'}</button></div>
      <div class="auth-message" id="authMessage" role="status" aria-live="polite"></div>
      <p class="auth-terms">Email and password authentication only.</p>`;
    const okay = $('#modalOkay');
    if (okay) okay.hidden = true;
    modal?.classList.add('show');
    $('#authSwitch')?.addEventListener('click', () => showLogin(signup ? 'signin' : 'signup'));
    $('#emailForm')?.addEventListener('submit', event => { event.preventDefault(); emailAuth(signup); });
  }
  function authMessage(message, error = false) {
    const el = $('#authMessage');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('error', error);
  }
  async function emailAuth(signup) {
    const email = $('#authEmail')?.value.trim().toLowerCase();
    const password = $('#authPassword')?.value || '';
    const button = $('#emailSubmit');
    if (!email || password.length < 8) return authMessage('Enter a valid email and password (minimum 8 characters).', true);
    setButtonBusy(button, true, signup ? 'CREATING ACCOUNT…' : 'SIGNING IN…');
    showLoading(signup ? 'CREATING ACCOUNT' : 'SIGNING IN', 'Authenticating your PHANTOM X account…');
    authMessage(signup ? 'Creating your account…' : 'Signing in…');
    try {
      if (signup) {
        const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
        if (error) throw error;
        if (data.session) {
          authMessage('Account created successfully.');
          hideModal();
          await applyUser(data.user);
        } else {
          authMessage('Account created. Check your email for the confirmation link, then sign in.');
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        authMessage('Signed in successfully.');
        hideModal();
        await applyUser(data.user);
      }
    } catch (error) {
      authMessage(error?.message || 'Authentication failed.', true);
    } finally {
      setButtonBusy(button, false);
      hideLoading();
    }
  }

  async function getSession() {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    return data.session;
  }
  async function callLicenseManager(action, payload = {}) {
    const session = await getSession();
    if (!session?.access_token) throw new Error('Please sign in again to continue.');
    const { data, error } = await supabaseClient.functions.invoke(FUNCTION_NAME, {
      body: { action, ...payload },
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    if (error) {
      let message = error.message || 'License service request failed.';
      try {
        const response = error.context;
        if (response instanceof Response) {
          const raw = await response.clone().text();
          try { const parsed = JSON.parse(raw); message = parsed.error || parsed.message || message; }
          catch { if (raw) message = raw; }
        }
      } catch (_) {}
      throw new Error(message);
    }
    if (data?.success === false) throw new Error(data.error || 'Request failed.');
    return data || {};
  }
  function avatarInto(element, user, name) {
    if (!element) return;
    const avatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || user?.user_metadata?.photo_url;
    element.classList.remove('auth-avatar');
    element.replaceChildren(document.createTextNode((name?.[0] || 'U').toUpperCase()));
    if (avatar) {
      const img = document.createElement('img');
      img.src = avatar;
      img.alt = 'Account profile';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { element.classList.remove('auth-avatar'); element.replaceChildren(document.createTextNode((name?.[0] || 'U').toUpperCase())); };
      element.replaceChildren(img);
      element.classList.add('auth-avatar');
    }
  }
  function updateAccountUI(user) {
    currentUser = user || null;
    const name = user ? (user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'User') : 'Guest User';
    const email = user?.email || 'Not connected';
    const guest = $('.guest');
    if (guest) {
      const avatar = $('span', guest);
      avatarInto(avatar, user, name);
      setText($('.guest b'), name);
      setText($('.guest small'), user ? 'Signed in' : 'Not signed in');
      guest.dataset.modal = user ? 'logout' : 'login';
    }
    const topButton = $('.signin');
    if (topButton) { topButton.textContent = user ? '↪  Sign out' : '↗  Sign in'; topButton.dataset.modal = user ? 'logout' : 'login'; }
    const welcomeName = $('#welcomeName'); setText('#welcomeName', name);
    setText('#welcomeText', user ? 'Your PHANTOM X account is connected.' : 'Sign in to connect your PHANTOM X account.');
    avatarInto($('#welcomeAvatar'), user, name);
    const welcomeButton = $('#welcomeAuthButton');
    if (welcomeButton) { welcomeButton.textContent = user ? '↪  SIGN OUT' : '↗  SIGN IN'; welcomeButton.dataset.modal = user ? 'logout' : 'login'; }
    setText('#profileName', name);
    setText('#profileSub', user ? 'Authenticated account' : 'Not authenticated');
    avatarInto($('#profileAvatar'), user, name);
    setText('#profileId', user?.id || 'Not available');
    setText('#profileEmail', email);
    setText('#profileSince', user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—');
    const tag = $('#profileTag');
    if (tag) { tag.textContent = user ? 'SIGNED IN' : 'GUEST MODE'; tag.classList.toggle('amber', !user); }
    setText('#overviewAccount', name);
    setText('#overviewAccountDetail', user ? email : 'Sign in to view profile');
    setText('#overviewActivity', user ? activityLabel : '—');
    setText('#overviewActivityDetail', user ? 'Current account session' : 'No active session');
    $$('[data-modal="login"]').forEach(el => { if (!el.classList.contains('guest') && !el.classList.contains('signin') && el.id !== 'welcomeAuthButton') { el.textContent = '↗  SIGN IN'; el.dataset.modal = 'login'; } });
    if (!user) {
      isAdmin = false;
      $('#adminNav')?.setAttribute('hidden', '');
      setText('#overviewLicense', '— — —');
      setText('#overviewLicenseDetail', 'No license connected');
      setText('#licenseTag', 'NOT CONNECTED');
      setText('#licenseOverviewTitle', 'No license found');
      setText('#licenseOverviewText', 'Sign in and request a key to see its details here.');
      renderKey(null);
      setText('#healthDatabase', 'Sign in to check');
      setText('#healthVerification', 'Not checked');
      setText('#sidebarSystemState', 'Awaiting sign-in');
      setText('#sidebarSystemDetail', 'Backend check requires account');
    }
  }
  async function applyUser(user) {
    updateAccountUI(user);
    if (!user) return;
    activityLabel = 'Signed in';
    setText('#overviewActivity', activityLabel);
    await refreshKey();
    await checkAdminAccess();
  }
  async function logout() {
    const buttons = $$('[data-modal="logout"]');
    buttons.forEach(button => { button.disabled = true; });
    showLoading('SIGNING OUT', 'Securely ending your PHANTOM X session…');
    try {
      const { error } = await supabaseClient.auth.signOut({ scope: 'local' });
      if (error) throw error;
      currentKey = null;
      isAdmin = false;
      hideModal();
      updateAccountUI(null);
      go('overview');
      setStatus('#keyStatus', 'You have been signed out.');
    } catch (error) {
      alert(error?.message || 'Could not sign out.');
    } finally {
      buttons.forEach(button => { button.disabled = false; });
      hideLoading();
    }
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-modal]');
    if (!button) return;
    const action = button.dataset.modal;
    if (action === 'login') showLogin('signin');
    else if (action === 'logout') logout();
    else if (action === 'notice') { setText('#modalLabel', 'PHANTOM X'); setText('#modalTitle', 'Platform notifications'); $('#modalText').innerHTML = '<p>No new notifications.</p>'; $('#modalOkay').hidden = false; modal?.classList.add('show'); }
    else if (action === 'key') { go('getkey'); }
  });
  $('#modalX')?.addEventListener('click', hideModal);
  $('#modalOkay')?.addEventListener('click', hideModal);
  modal?.addEventListener('click', event => { if (event.target === modal) hideModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { hideModal(); closeMenu(); } });

  function renderKey(key) {
    currentKey = key || null;
    const panel = $('#keyResult');
    if (!panel) return;
    if (!key) {
      panel.innerHTML = '<div class="key-orbit">⌑</div><h2>Your key starts here<span>.</span></h2><p>Sign in and start your secure 15-minute verification to receive a 24-hour license key.</p><button class="primary" id="startKeyBtn">⌑ &nbsp; GET KEY <b>→</b></button><small>⬡ &nbsp; Each verification link is unique and expires after 15 minutes.</small><div class="key-status" id="keyStatus" role="status"></div>';
      const overview = $('#licenseOverview');
      if (overview) overview.innerHTML = '<span>⌑</span><b id="licenseOverviewTitle">No license found</b><p id="licenseOverviewText">Your license details will appear here after you request a key.</p><button class="primary compact" data-go="getkey">⌑ &nbsp; GET A KEY</button>';
      setText('#overviewLicense', '— — —');
      setText('#overviewLicenseDetail', 'No license connected');
      setText('#licenseTag', 'NOT CONNECTED');
      $('#licenseTag')?.classList.remove('license-live');
      $('#startKeyBtn')?.addEventListener('click', startKeyFlow);
      return;
    }
    const keyValue = typeof key === 'string' ? key : key.key_value;
    const status = key.status || 'unused';
    const expiry = key.expires_at || key.expiresAt;
    panel.innerHTML = `<div class="key-live-label">● ${status === 'activated' ? 'ACTIVATED LICENSE' : 'LICENSE READY'}</div><h2>Your access key<span>.</span></h2><div class="key-value" id="keyValue"></div><div class="key-meta"><span>STATUS</span><b id="keyStateText"></b></div><div class="key-meta"><span>EXPIRES</span><b id="keyExpiryText"></b></div><button class="primary" id="copyKeyBtn">COPY KEY</button><small>${status === 'activated' ? 'Your license validity is running.' : 'Validity starts on first activation in the PHANTOM X app.'}</small><div class="key-status" id="keyStatus" role="status"></div>`;
    setText('#keyValue', keyValue);
    setText('#keyStateText', status.toUpperCase());
    setText('#keyExpiryText', expiry ? new Date(expiry).toLocaleString() : 'Starts on first activation');
    $('#copyKeyBtn')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(keyValue); setStatus('#keyStatus', 'License key copied.'); }
      catch (_) { setStatus('#keyStatus', 'Copy is unavailable. Select the key and copy it manually.', true); }
    });
    setText('#overviewLicense', status.toUpperCase());
    setText('#overviewLicenseDetail', expiry ? `Expires ${new Date(expiry).toLocaleString()}` : 'Validity starts on first activation');
    setText('#licenseTag', status.toUpperCase());
    $('#licenseTag')?.classList.toggle('license-live', status === 'activated' || status === 'unused');
    const overview = $('#licenseOverview');
    if (overview) {
      overview.replaceChildren();
      const emblem = document.createElement('span'); emblem.textContent = '⌑';
      const title = document.createElement('b'); title.textContent = status === 'activated' ? 'License activated' : 'License ready';
      const detail = document.createElement('p'); detail.textContent = expiry ? `Expires ${new Date(expiry).toLocaleString()}` : 'Your 24-hour validity starts when the key is first activated in the app.';
      const keyLabel = document.createElement('small'); keyLabel.className = 'license-key-label'; keyLabel.textContent = 'YOUR LICENSE KEY';
      const keyCode = document.createElement('code'); keyCode.className = 'license-overview-key'; keyCode.textContent = keyValue || 'Key unavailable';
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary license-copy-button'; copy.textContent = 'COPY LICENSE KEY';
      copy.disabled = !keyValue;
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(keyValue); copy.textContent = 'COPIED ✓'; }
        catch (_) { copy.textContent = 'SELECT KEY TO COPY'; }
      });
      overview.append(emblem, title, detail, keyLabel, keyCode, copy);
    }
  }
  async function refreshKey() {
    if (!currentUser) { renderKey(null); return; }
    showLoading('CHECKING LICENSE', 'Retrieving your current license status…');
    setStatus('#keyStatus', 'Checking your license…');
    try {
      const data = await callLicenseManager('get_active_key');
      renderKey(data.key || null);
      setText('#healthDatabase', 'Connected');
      $('#healthDatabase')?.classList.add('green-text');
      $('#healthDatabase')?.classList.remove('wait');
      setText('#healthNote', 'Authenticated database request succeeded.');
      setText('#sidebarSystemState', 'Backend connected');
      setText('#sidebarSystemDetail', 'License database reachable');
      setText('#overviewSystem', 'Connected');
      setText('#overviewSystemDetail', 'Authenticated backend request succeeded');
      setStatus('#keyStatus', data.key ? 'Your license is ready.' : 'No license yet. You can request one now.');
    } catch (error) {
      setStatus('#keyStatus', error.message || 'Could not load license.', true);
      setText('#healthDatabase', 'Unavailable');
      setText('#sidebarSystemState', 'Connection issue');
      setText('#sidebarSystemDetail', error.message || 'Backend request failed');
      setText('#overviewSystem', 'Check required');
      setText('#overviewSystemDetail', 'Backend request failed');
    } finally {
      hideLoading();
    }
  }
  async function startKeyFlow() {
    if (!currentUser) { showLogin('signin'); return; }
    const button = $('#startKeyBtn');
    setButtonBusy(button, true, 'PREPARING LINK…');
    showLoading('PREPARING YOUR KEY', 'Creating your unique 15-minute verification link…');
    setStatus('#keyStatus', 'Creating your unique 15-minute verification link…');
    try {
      const data = await callLicenseManager('start_key');
      if (data.key) {
        const keyObj = typeof data.key === 'string' ? { key_value: data.key, expires_at: data.expiresAt, status: 'unused' } : data.key;
        renderKey(keyObj);
        setStatus('#keyStatus', 'Your existing license is ready.');
        activityLabel = 'License loaded';
        hideLoading();
        return;
      }
      if (data.shortUrl && /^https:\/\//i.test(data.shortUrl)) {
        setText('#healthVerification', 'Connected');
      $('#healthVerification')?.classList.add('green-text');
      $('#healthVerification')?.classList.remove('wait');
        setText('#healthNote', 'Verification redirect created successfully.');
        setStatus('#keyStatus', 'Verification link created. Redirecting…');
        updateLoading('REDIRECTING TO VERIFICATION', 'Keep this page open while GPLinks loads…');
        activityLabel = 'Verification started';
        window.location.assign(data.shortUrl);
        return;
      }
      throw new Error(data.error || 'The verification service did not return a valid link.');
    } catch (error) {
      setStatus('#keyStatus', error.message || 'Could not start verification.', true);
      setButtonBusy(button, false);
      hideLoading();
    }
  }
  async function completeGpReturn() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('gp_return');
    if (!token || returnInProgress || returnAttemptToken === token) return;
    go('getkey');
    if (!currentUser) {
      setStatus('#keyStatus', 'Verification returned. Sign in with the same account to redeem this link.', true);
      return;
    }
    returnInProgress = true;
    returnAttemptToken = token;
    showLoading('VERIFYING YOUR RETURN', 'Checking your one-time token and preparing your license key…');
    setStatus('#keyStatus', 'Checking your one-time verification token…');
    try {
      const data = await callLicenseManager('return_key', { token });
      if (!data.key) throw new Error(data.error || 'The license key was not returned.');
      renderKey({ key_value: data.key, expires_at: data.expiresAt, status: data.status || 'unused' });
      setStatus('#keyStatus', 'Your PHANTOM X license key is ready.');
      setText('#healthVerification', 'Connected');
      $('#healthVerification')?.classList.add('green-text');
      $('#healthVerification')?.classList.remove('wait');
      activityLabel = 'Verification completed';
      params.delete('gp_return');
      const clean = window.location.pathname + (params.toString() ? `?${params}` : '') + window.location.hash;
      window.history.replaceState({}, '', clean);
    } catch (error) {
      setStatus('#keyStatus', error.message || 'Verification could not be completed.', true);
    } finally {
      returnInProgress = false;
      hideLoading();
    }
  }
  async function resetDevice() {
    if (!currentUser) { showLogin('signin'); return; }
    const approved = await askWebsiteConfirm({ title: 'Reset device binding?', message: 'This releases the current device so the same license key can be activated on another device. Your expiry time will NOT restart.', confirmText: 'RESET DEVICE' });
    if (!approved) return;
    const button = $('#resetDeviceBtn');
    setButtonBusy(button, true, 'RESETTING…');
    showLoading('RESETTING DEVICE', 'Updating your device binding securely…');
    setStatus('#resetStatus', 'Resetting device binding…');
    try {
      const data = await callLicenseManager('reset_device');
      setStatus('#resetStatus', data.message || 'Device binding reset. Expiry remains unchanged.');
      activityLabel = 'Device binding reset';
    } catch (error) { setStatus('#resetStatus', error.message || 'Device reset failed.', true); }
    finally { setButtonBusy(button, false); hideLoading(); }
  }
  $('#resetDeviceBtn')?.addEventListener('click', resetDevice);

  async function checkAdminAccess() {
    isAdmin = false;
    $('#adminNav')?.setAttribute('hidden', '');
    if (!currentUser) return;
    try {
      await callLicenseManager('paid_list');
      isAdmin = true;
      $('#adminNav')?.removeAttribute('hidden');
      await loadPaidKeys();
    } catch (_) {
      isAdmin = false;
      $('#adminNav')?.setAttribute('hidden', '');
    }
  }
  function safeText(value) { return String(value ?? ''); }
  async function copyTextToClipboard(value, button) {
    const original = button?.textContent || 'COPY KEY';
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const field = document.createElement('textarea');
        field.value = value; field.style.position = 'fixed'; field.style.opacity = '0';
        document.body.appendChild(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error('Clipboard unavailable');
      }
      if (button) { button.textContent = 'COPIED ✓'; setTimeout(() => { button.textContent = original; }, 1600); }
      return true;
    } catch (_) {
      if (button) button.textContent = 'COPY FAILED';
      return false;
    }
  }
  async function loadPaidKeys() {
    if (!isAdmin) return;
    const list = $('#adminKeyList');
    if (list) list.innerHTML = '<div class="empty-state">Loading paid license records…</div>';
    try {
      const data = await callLicenseManager('paid_list');
      if (!list) return;
      list.replaceChildren();
      const keys = Array.isArray(data.keys) ? data.keys : [];
      if (!keys.length) { list.innerHTML = '<div class="empty-state">No paid keys have been created yet.</div>'; return; }
      keys.forEach(row => {
        const card = document.createElement('div'); card.className = 'admin-history-row';
        const customer = document.createElement('b'); customer.textContent = row.customer_name || 'Customer';
        const key = document.createElement('code'); key.className = 'admin-key'; key.textContent = row.key_value || '';
        const details = document.createElement('span'); details.textContent = `${String(row.status || '').toUpperCase()} · ${row.duration_hours}h · ${row.expires_at ? new Date(row.expires_at).toLocaleString() : 'Expiry starts on activation'}`;
        card.append(customer, key, details);
        const actions = document.createElement('div'); actions.className = 'admin-key-actions';
        const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary'; copy.textContent = 'COPY KEY';
        copy.addEventListener('click', () => copyTextToClipboard(row.key_value || '', copy));
        actions.append(copy);
        if (row.status === 'activated') {
          const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'secondary danger-outline'; reset.textContent = 'RESET DEVICE';
          reset.addEventListener('click', async () => {
            const approved = await askWebsiteConfirm({ title: 'Reset paid license device?', message: 'The same paid key can be activated on another device. Its existing expiry time will NOT restart.', confirmText: 'RESET DEVICE' });
            if (!approved) return;
            reset.disabled = true; reset.textContent = 'RESETTING…';
            try {
              await callLicenseManager('paid_reset_device', { id: row.id });
              setStatus('#adminCreateResult', 'Device binding reset. Expiry time remains unchanged.');
              await loadPaidKeys();
            } catch (error) { setStatus('#adminCreateResult', error.message || 'Paid device reset failed.', true); reset.disabled = false; reset.textContent = 'RESET DEVICE'; }
          });
          actions.append(reset);
        }
        card.append(actions);
        list.append(card);
      });
    } catch (error) {
      if (list) list.textContent = error.message || 'Could not load paid license records.';
    }
  }
  $('#adminRefresh')?.addEventListener('click', loadPaidKeys);
  $('#adminCreateForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return setStatus('#adminCreateResult', 'Admin access required.', true);
    const button = $('#adminCreateButton');
    setButtonBusy(button, true, 'CREATING…');
    showLoading('CREATING PAID LICENSE', 'Saving the new license securely…');
    setStatus('#adminCreateResult', 'Creating paid license…');
    try {
      const customer_name = $('#adminCustomer').value.trim();
      const duration_hours = Number($('#adminDuration').value);
      const data = await callLicenseManager('paid_create', { customer_name, duration_hours });
      const key = data.key?.key_value;
      setStatus('#adminCreateResult', key ? `Paid license created: ${key}` : 'Paid license created.');
      if (key) {
        const result = $('#adminCreateResult');
        const code = document.createElement('code'); code.className = 'admin-key'; code.textContent = key;
        const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary'; copy.textContent = 'COPY KEY';
        copy.addEventListener('click', () => copyTextToClipboard(key, copy));
        result.append(code, copy);
      }
      $('#adminCustomer').value = '';
      await loadPaidKeys();
    } catch (error) { setStatus('#adminCreateResult', error.message || 'Could not create paid key.', true); }
    finally { setButtonBusy(button, false); hideLoading(); }
  });

  $$('.faq-item button').forEach(button => button.addEventListener('click', () => {
    const item = button.closest('.faq-item');
    const wasOpen = item.classList.contains('open');
    $$('.faq-item').forEach(row => row.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
  }));

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    const user = session?.user || null;
    updateAccountUI(user);
    if (user) {
      Promise.resolve().then(async () => { await refreshKey(); await checkAdminAccess(); await completeGpReturn(); });
    }
  });

  (async function init() {
    try {
      const session = await getSession();
      await applyUser(session?.user || null);
      if (session?.user) await completeGpReturn();
      else if (new URLSearchParams(window.location.search).has('gp_return')) {
        go('getkey');
        setStatus('#keyStatus', 'Verification returned. Sign in with the same account to redeem it.', true);
      }
      setText('#healthInterface', 'Operational');
    } catch (error) {
      setText('#sidebarSystemState', 'Startup issue');
      setText('#sidebarSystemDetail', error.message || 'Could not initialize');
    }
  })();
})();
