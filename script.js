/* PHANTOM X dashboard frontend — license-manager integration */
(() => {
  "use strict";

  const SUPABASE_URL = "https://zvlkuqpqcjobpaqbkmwi.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ESKUd3-IoXlHz9KmDUyWOg_ua79sNwp";
  const FUNCTION_NAME = "license-manager";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const modal = $("#modal");
  let currentUser = null;
  let currentKey = null;
  let busy = false;

  const pageNames = { overview: "Overview", dashboard: "Dashboard", getkey: "Get Key", support: "Support" };

  function message(text, isError = false) {
    let el = $("#pxMessage");
    if (!el) {
      el = document.createElement("div");
      el.id = "pxMessage";
      el.setAttribute("role", "status");
      el.style.cssText = "margin:14px 0;padding:12px 14px;border:1px solid rgba(220,35,45,.35);border-radius:10px;background:#140d10;color:#eee;font-size:13px;line-height:1.5";
      const host = $("#getkey .key-layout") || $("#getkey .page-heading");
      if (host) host.prepend(el);
    }
    el.textContent = text;
    el.style.color = isError ? "#ff7777" : "#eee";
  }

  function setBusy(button, value, label) {
    if (!button) return;
    if (value) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = label || "PLEASE WAIT…";
    } else {
      button.disabled = false;
      if (button.dataset.originalText) button.textContent = button.dataset.originalText;
    }
  }

  function go(page) {
    if (!pageNames[page]) return;
    $$(".page").forEach(p => p.classList.toggle("active", p.id === page));
    $$(".nav").forEach(n => n.classList.toggle("active", n.dataset.page === page));
    const crumb = $("#crumbTitle");
    if (crumb) crumb.textContent = pageNames[page];
    closeMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (page === "getkey") refreshKey();
  }

  function openMenu() { $("#sidebar")?.classList.add("open"); $("#scrim")?.classList.add("show"); }
  function closeMenu() { $("#sidebar")?.classList.remove("open"); $("#scrim")?.classList.remove("show"); }
  function hideModal() { modal?.classList.remove("show"); }

  function showLogin(mode = "signin") {
    if (!modal) return;
    $("#modalSymbol").textContent = "G";
    $("#modalLabel").textContent = "ACCOUNT ACCESS";
    $("#modalTitle").textContent = mode === "signup" ? "Create your account" : "Sign in to PHANTOM X";
    $("#modalText").innerHTML = `
      <button class="auth-google" id="googleLogin" type="button"><span class="google-g">G</span> Continue with Google</button>
      <div class="auth-divider">OR CONTINUE WITH EMAIL</div>
      <form class="auth-form" id="emailForm">
        <label for="authEmail">EMAIL ADDRESS</label>
        <input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required>
        <label for="authPassword">PASSWORD</label>
        <input id="authPassword" type="password" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" minlength="8" placeholder="At least 8 characters" required>
        <button class="primary full auth-submit" id="emailSubmit" type="submit">${mode === "signup" ? "CREATE ACCOUNT" : "SIGN IN"}</button>
      </form>
      <div class="auth-switch">${mode === "signup" ? "Already have an account?" : "New to PHANTOM X?"}
        <button id="authSwitch" type="button">${mode === "signup" ? "Sign in" : "Create account"}</button>
      </div>
      <div class="auth-message" id="authMessage" role="status"></div>
      <p class="auth-terms">By continuing you agree to use PHANTOM X responsibly.</p>`;
    $("#modalOkay").style.display = "none";
    modal.classList.add("show");
    $("#googleLogin").addEventListener("click", googleLogin);
    $("#authSwitch").addEventListener("click", () => showLogin(mode === "signup" ? "signin" : "signup"));
    $("#emailForm").addEventListener("submit", e => { e.preventDefault(); emailAuth(mode); });
  }

  function authMessage(text, error = false) {
    const el = $("#authMessage");
    if (el) {
      el.textContent = text;
      el.classList.toggle("error", error);
    }
  }

  async function googleLogin() {
    const button = $("#googleLogin");
    setBusy(button, true, "CONNECTING…");
    authMessage("Redirecting to Google…");
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) {
      authMessage(error.message, true);
      setBusy(button, false);
    }
  }

  async function emailAuth(mode) {
    const email = $("#authEmail").value.trim();
    const password = $("#authPassword").value;
    const button = $("#emailSubmit");
    setBusy(button, true, mode === "signup" ? "CREATING ACCOUNT…" : "SIGNING IN…");
    authMessage(mode === "signup" ? "Creating your account…" : "Signing in…");
    try {
      if (mode === "signup") {
        const { data, error } = await supabaseClient.auth.signUp({
          email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname }
        });
        if (error) throw error;
        if (data.session) {
          authMessage("Account created successfully.");
          hideModal();
        } else {
          authMessage("Account created. Email confirmation is still enabled in Supabase, so sign-in will work after confirmation.");
        }
      } else {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        authMessage("Signed in successfully.");
        hideModal();
      }
    } catch (error) {
      authMessage(error.message || "Authentication failed.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function logout() {
    if (busy) return;
    busy = true;
    const buttons = $$('[data-modal="logout"]');
    buttons.forEach(b => setBusy(b, true, "SIGNING OUT…"));
    try {
      const { error } = await supabaseClient.auth.signOut({ scope: "local" });
      if (error) throw error;
      currentUser = null;
      currentKey = null;
      hideModal();
      updateProfile(null);
      renderKey(null);
      message("You have been signed out.");
    } catch (error) {
      message(error.message || "Could not sign out.", true);
    } finally {
      busy = false;
      buttons.forEach(b => setBusy(b, false));
    }
  }

  async function invokeManager(action, extra = {}) {
    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    let session = sessionData.session;
    if (!session) throw new Error("Please sign in first.");
    if (session.expires_at && session.expires_at * 1000 < Date.now() + 30000) {
      const refreshed = await supabaseClient.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
      session = refreshed.data.session;
    }
    if (!session?.access_token) throw new Error("Your session expired. Please sign in again.");
    const { data, error } = await supabaseClient.functions.invoke(FUNCTION_NAME, {
      body: { action, ...extra },
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    if (error) {
      let detail = error.message || "Request failed";
      try {
        const response = error.context;
        if (response instanceof Response) {
          const raw = await response.clone().text();
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              detail = parsed.error || parsed.message || raw;
            } catch { detail = raw; }
          }
        }
      } catch {}
      throw new Error(detail);
    }
    if (data?.success === false) throw new Error(data.error || "Request failed.");
    return data;
  }

  function updateProfile(user) {
    currentUser = user || null;
    const name = user
      ? (user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "User")
      : "Guest User";
    const email = user?.email || "Not connected";
    const avatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

    const guest = $(".guest");
    if (guest) {
      $("b", guest).textContent = name;
      $("small", guest).textContent = user ? "Signed in" : "Not signed in";
      $("span", guest).textContent = user ? (name[0] || "U").toUpperCase() : "G";
      guest.dataset.modal = user ? "logout" : "login";
    }

    const welcome = $("#dashboard .welcome");
    if (welcome) {
      $("h3", welcome).textContent = name;
      $("p", welcome).textContent = user ? "Your PHANTOM X account is connected." : "Sign in to connect your PHANTOM X account.";
      const btn = $("button", welcome);
      if (btn) {
        btn.textContent = user ? "↪  SIGN OUT" : "↗  SIGN IN";
        btn.dataset.modal = user ? "logout" : "login";
      }
    }

    const profile = $("#dashboard .profile");
    if (profile) {
      $("b", profile).textContent = name;
      $("small", profile).textContent = user ? "Authenticated account" : "Not authenticated";
      const avatarEl = $(".big-avatar", profile);
      if (avatarEl) {
        avatarEl.textContent = (name[0] || "U").toUpperCase();
        avatarEl.classList.remove("auth-avatar");
        if (avatar && user) {
          const img = document.createElement("img");
          img.src = avatar;
          img.alt = "Profile";
          avatarEl.replaceChildren(img);
          avatarEl.classList.add("auth-avatar");
        }
      }
    }

    const infos = $$("#dashboard .info b");
    if (infos.length >= 3) {
      infos[0].textContent = user?.id || "Not available";
      infos[1].textContent = email;
      infos[2].textContent = user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—";
    }

    const tag = $("#dashboard .panel-head .tag");
    if (tag) {
      tag.textContent = user ? "SIGNED IN" : "GUEST MODE";
      tag.classList.toggle("amber", !user);
    }

    $$(".signin").forEach(el => {
      el.textContent = user ? "↪  Sign out" : "↗  Sign in";
      el.dataset.modal = user ? "logout" : "login";
    });

    $$(".guest").forEach(el => el.dataset.modal = user ? "logout" : "login");
    if (user) refreshKey();
    else {
      currentKey = null;
      renderKey(null);
    }
  }

  function keyHost() {
    return $("#getkey .key-empty");
  }

  function renderKey(key) {
    currentKey = key || null;
    const host = keyHost();
    if (!host) return;

    if (!key) {
      host.innerHTML = `
        <div class="key-orbit">⌑</div>
        <h2>Your key starts here<span>.</span></h2>
        <p>${currentUser ? "Your account is connected. Check for an existing license or start the verification flow when it is available." : "Sign in to view your PHANTOM X license."}</p>
        <button class="primary" id="refreshKeyBtn">↻ &nbsp; CHECK MY KEY</button>
        <small id="keyStateText">${currentUser ? "No active license loaded." : "Account sign-in required."}</small>
        <div class="security-note" style="margin-top:18px">GPLinks verification is not connected yet. New regular key issuance is currently unavailable.</div>`;
      $("#refreshKeyBtn")?.addEventListener("click", refreshKey);
      return;
    }

    const activated = key.status === "activated";
    const expires = key.expires_at ? new Date(key.expires_at).toLocaleString() : "Starts on first app activation";
    host.innerHTML = `
      <div class="key-live-label">● ${String(key.status || "unused").toUpperCase()} LICENSE</div>
      <h2>Your access key<span>.</span></h2>
      <div class="key-value" id="pxKeyValue"></div>
      <div class="key-meta"><span>STATUS</span><b>${String(key.status || "unused").toUpperCase()}</b></div>
      <div class="key-meta"><span>DURATION</span><b>${Number(key.duration_hours || 24)} HOURS</b></div>
      <div class="key-meta"><span>ACTIVATED</span><b>${key.activated_at ? new Date(key.activated_at).toLocaleString() : "NOT YET"}</b></div>
      <div class="key-meta"><span>EXPIRES</span><b>${expires}</b></div>
      <button class="primary" id="copyPxKey">COPY KEY</button>
      ${activated ? `<button class="secondary" id="resetPxDevice" style="margin-top:10px">RESET DEVICE BINDING</button>` : ""}
      <small>${activated ? "Resetting the device does not restart the expiry timer." : "Validity starts when the key is first activated in the Android app."}</small>`;
    $("#pxKeyValue").textContent = key.key_value;
    $("#copyPxKey").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(key.key_value);
        message("License key copied.");
      } catch {
        message("Clipboard unavailable. Select and copy the key manually.", true);
      }
    });
    $("#resetPxDevice")?.addEventListener("click", resetDevice);
  }

  async function refreshKey() {
    if (!currentUser) {
      renderKey(null);
      return;
    }
    const button = $("#refreshKeyBtn");
    setBusy(button, true, "CHECKING…");
    message("Checking your license…");
    try {
      const data = await invokeManager("get_active_key");
      renderKey(data.key || null);
      message(data.key ? "Your license information is up to date." : "No active regular license found for this account.");
      updateLicenseSummary(data.key || null);
    } catch (error) {
      message(error.message || "Could not load license.", true);
    } finally {
      setBusy(button, false);
    }
  }

  function updateLicenseSummary(key) {
    const panel = $("#dashboard .empty-license");
    if (!panel) return;
    if (!key) {
      panel.innerHTML = `<span>⌑</span><b>No active license</b><p>No current regular license is associated with this account.</p><button class="primary compact" data-go="getkey">⌑ &nbsp; VIEW KEY PORTAL</button>`;
      $("[data-go='getkey']", panel)?.addEventListener("click", () => go("getkey"));
      return;
    }
    panel.innerHTML = `<span>⌑</span><b>${String(key.status).toUpperCase()}</b><p>${key.duration_hours || 24} hour license · ${key.expires_at ? "Expires " + new Date(key.expires_at).toLocaleString() : "Timer starts on first app activation"}</p><button class="primary compact" id="dashboardViewKey">VIEW LICENSE</button>`;
    $("#dashboardViewKey")?.addEventListener("click", () => go("getkey"));
  }

  async function resetDevice() {
    const button = $("#resetPxDevice");
    if (!currentUser) {
      showLogin("signin");
      return;
    }
    if (!confirm("Reset this license's device binding? Its existing expiry time will not change.")) return;
    setBusy(button, true, "RESETTING DEVICE…");
    message("Resetting device binding…");
    try {
      const data = await invokeManager("reset_device");
      message(data.message || "Device binding reset successfully. Expiry remains unchanged.");
      await refreshKey();
    } catch (error) {
      message(error.message || "Device reset failed.", true);
    } finally {
      setBusy(button, false);
    }
  }

  function bindEvents() {
    $$("[data-page]").forEach(b => b.addEventListener("click", () => go(b.dataset.page)));
    $$("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
    $("#openMenu")?.addEventListener("click", openMenu);
    $("#closeMenu")?.addEventListener("click", closeMenu);
    $("#scrim")?.addEventListener("click", closeMenu);

    document.addEventListener("click", e => {
      const trigger = e.target.closest("[data-modal]");
      if (!trigger) return;
      const type = trigger.dataset.modal;
      if (type === "login") showLogin("signin");
      if (type === "logout") logout();
      if (type === "notice") {
        $("#modalSymbol").textContent = "i";
        $("#modalLabel").textContent = "PHANTOM X";
        $("#modalTitle").textContent = "Platform updates";
        $("#modalText").textContent = "The dashboard account connection is active. GPLinks key issuance is still being integrated.";
        $("#modalOkay").style.display = "";
        modal.classList.add("show");
      }
      if (type === "key") {
        if (!currentUser) showLogin("signin");
        else message("GPLinks verification is not connected yet. New key generation is temporarily unavailable.", true);
      }
    });

    $("#modalX")?.addEventListener("click", hideModal);
    $("#modalOkay")?.addEventListener("click", hideModal);
    modal?.addEventListener("click", e => { if (e.target === modal) hideModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") { hideModal(); closeMenu(); } });

    $$(".faq-item button").forEach(b => b.addEventListener("click", () => {
      const item = b.closest(".faq-item");
      const wasOpen = item.classList.contains("open");
      $$(".faq-item").forEach(x => x.classList.remove("open"));
      if (!wasOpen) item.classList.add("open");
    }));
  }

  async function init() {
    bindEvents();
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) message(error.message, true);
    updateProfile(data?.session?.user || null);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      updateProfile(session?.user || null);
    });

    const params = new URLSearchParams(window.location.search);
    if (params.has("gp_return")) {
      go("getkey");
      message("Verification return received, but GPLinks return handling is not enabled in the current backend build.", true);
    }
  }

  init();
})();
