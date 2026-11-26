(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyDK3VCQxYI6ZywlirnvbfQByP_cLmBdyNs",
    authDomain: "e-commerce-eb464.firebaseapp.com",
    projectId: "e-commerce-eb464",
    appId: "1:633857658599:web:ac8e4ac62298437edc5c42"
  };

  const dialog = document.querySelector("#auth-dialog");
  const button = document.querySelector("#auth-button");
  const status = document.querySelector("#auth-status");
  const nameInput = document.querySelector("#auth-name");
  const emailInput = document.querySelector("#auth-email");
  const passwordInput = document.querySelector("#auth-password");
  const title = document.querySelector("#auth-title");
  const submit = document.querySelector("#auth-submit");
  const modeButton = document.querySelector("#auth-mode-button");
  const error = document.querySelector("#auth-error");
  let mode = "signin";
  let currentUser = null;

  function setRole(role, email) {
    window.applyRoleToUI(role);
    const label = role === "admin" ? "Admin" : role === "viewer" ? "Viewer" : "Guest";
    status.innerHTML = `<span class="status-dot"></span>${label}${email ? ` · ${escapeHtml(email)}` : ""}`;
  }

  function applyAuthAvailability(profile) {
    const enabled = profile.authEnabled !== "false";
    button.hidden = !enabled;
    if (!enabled) {
      currentUser = null;
      localStorage.removeItem("routewise-auth");
      dialog.hidden = true;
    }
  }

  async function resolveRole(idToken) {
    const headers = idToken ? { Authorization: `Bearer ${idToken}` } : {};
    const response = await fetch("/api/auth/me", {
      headers
    });
    const profile = await response.json().catch(() => null);
    if (!response.ok) throw new Error(profile?.error || `Could not determine account role (HTTP ${response.status}).`);
    if (!profile || !["admin", "viewer", "guest"].includes(profile.role)) {
      throw new Error("The server returned an invalid account role.");
    }
    return profile;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function setMode(nextMode) {
    mode = nextMode;
    const signUp = mode === "signup";
    title.textContent = signUp ? "Create account" : "Sign in";
    submit.textContent = signUp ? "Create account" : "Admin login";
    modeButton.textContent = signUp ? "Already have an account? Sign in" : "Create a new account";
    nameInput.hidden = !signUp;
    nameInput.previousElementSibling.hidden = !signUp;
    error.hidden = true;
  }

  button.addEventListener("click", () => {
    if (currentUser) {
      currentUser = null;
      localStorage.removeItem("routewise-auth");
      setRole("guest");
      button.textContent = "Sign in";
      return;
    }
    setMode("signin");
    dialog.hidden = false;
    emailInput.focus();
  });

  document.querySelector("#auth-close").addEventListener("click", () => {
    dialog.hidden = true;
    setRole("guest");
  });

  modeButton.addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));

  document.querySelector("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    error.hidden = true;
    try {
      const operation = mode === "signup" ? "accounts:signUp" : "accounts:signInWithPassword";
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/${operation}?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: emailInput.value.trim(),
            password: passwordInput.value,
            returnSecureToken: true
          })
        }
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error?.message || "Authentication failed.");
      }
      currentUser = {
        uid: payload.localId,
        email: payload.email,
        displayName: nameInput.value.trim() || null,
        idToken: payload.idToken,
        expiresAt: Date.now() + Number(payload.expiresIn || 3600) * 1000
      };
      localStorage.setItem("routewise-auth", JSON.stringify(currentUser));
      const profile = await resolveRole(currentUser.idToken);
      applyAuthAvailability(profile);
      if (profile.authEnabled === "false") {
        setRole(profile.role);
        return;
      }
      currentUser.role = profile.role;
      localStorage.setItem("routewise-auth", JSON.stringify(currentUser));
      setRole(profile.role, profile.email || currentUser.email);
      button.textContent = "Sign out";
      dialog.hidden = true;
    } catch (authError) {
      if (currentUser?.idToken) {
        currentUser.role = "viewer";
        setRole("viewer", currentUser.email);
        localStorage.setItem("routewise-auth", JSON.stringify(currentUser));
        button.textContent = "Sign out";
        dialog.hidden = true;
        window.routewiseNotify(authError.message, "error");
      } else {
        error.textContent = authError.message;
        error.hidden = false;
      }
    } finally {
      submit.disabled = false;
    }
  });

  try {
    const stored = JSON.parse(localStorage.getItem("routewise-auth") || "null");
    if (stored && stored.idToken && stored.expiresAt > Date.now()) {
      currentUser = stored;
      button.textContent = "Sign out";
      setRole("viewer", stored.email);
      resolveRole(stored.idToken).then((profile) => {
        if (currentUser?.uid !== stored.uid) return;
        applyAuthAvailability(profile);
        if (profile.authEnabled === "false") {
          setRole(profile.role);
          return;
        }
        currentUser.role = profile.role;
        localStorage.setItem("routewise-auth", JSON.stringify(currentUser));
        setRole(profile.role, profile.email || stored.email);
      }).catch((roleError) => {
        setRole("viewer", stored.email);
        window.routewiseNotify(roleError.message, "error");
      });
    } else {
      localStorage.removeItem("routewise-auth");
      resolveRole(null).then((profile) => {
        applyAuthAvailability(profile);
        setRole(profile.role, profile.email);
        if (profile.role === "guest") dialog.hidden = false;
      }).catch((roleError) => {
        setRole("guest");
        dialog.hidden = false;
        error.textContent = roleError.message;
        error.hidden = false;
      });
    }
  } catch {
    localStorage.removeItem("routewise-auth");
    dialog.hidden = false;
    setRole("guest");
  }

  window.routewiseAuthenticatedHeaders = async function(extraHeaders) {
    const headers = Object.assign({}, extraHeaders || {});
    if (currentUser && currentUser.idToken) {
      headers.Authorization = `Bearer ${currentUser.idToken}`;
    }
    return headers;
  };
})();
