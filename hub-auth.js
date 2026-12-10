/* hub-auth.js : connexion partagée du hub (à inclure dans chaque page par <script src>).
 *
 * - Affiche un écran de connexion tant que vous n'êtes pas connecté.
 * - Garde le jeton dans le navigateur (partagé entre le hub et toutes les applications du même site).
 * - Fournit window.Hub pour lire et écrire les données des applications.
 *
 * Important : cet écran masque la page, mais ce qui protège réellement vos données, c'est l'API :
 * sans jeton valide, elle ne renvoie rien.
 */
(function () {
  "use strict";

  var API = "https://hub-api.allantoine-72.workers.dev";
  var KEY = "hub.token";

  // ---------- jeton ----------
  function readToken() {
    try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; }
  }
  function saveToken(t) { try { localStorage.setItem(KEY, t); } catch (e) {} }
  function dropToken() { try { localStorage.removeItem(KEY); } catch (e) {} }

  // La date d'expiration est lue dans le jeton uniquement pour éviter un aller-retour inutile ;
  // la vraie vérification est toujours faite par le serveur.
  function tokenLooksValid(t) {
    try {
      var p = t.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      while (p.length % 4) p += "=";
      var exp = JSON.parse(atob(p)).exp;
      return typeof exp === "number" && exp > Date.now() / 1000;
    } catch (e) { return false; }
  }

  function isLoggedIn() { return tokenLooksValid(readToken()); }

  // ---------- écran de connexion ----------
  var overlay = null;
  var waiters = [];

  function resolveWaiters() {
    var w = waiters; waiters = [];
    w.forEach(function (f) { f(); });
  }

  function showLogin(message) {
    if (overlay) { setMsg(message || ""); return; }
    overlay = document.createElement("div");
    overlay.setAttribute("data-hub-login", "");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:#09090b;color:#f4f4f5;display:flex;" +
      "align-items:center;justify-content:center;font:16px/1.4 system-ui,sans-serif;padding:1rem;";
    overlay.innerHTML =
      '<form style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:.8rem">' +
      '<h1 style="font-size:1.4rem;margin:0 0 .3rem">Connexion</h1>' +
      '<input name="u" type="text" autocomplete="username" placeholder="Identifiant" required ' +
      'style="padding:.7rem;font-size:1rem;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:inherit">' +
      '<input name="p" type="password" autocomplete="current-password" placeholder="Mot de passe" required ' +
      'style="padding:.7rem;font-size:1rem;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:inherit">' +
      '<button type="submit" style="padding:.7rem;font-size:1rem;border-radius:8px;border:0;background:#6366f1;color:#fff;cursor:pointer">Se connecter</button>' +
      '<div data-msg role="alert" style="min-height:1.3em;color:#f87171;font-size:.9rem"></div>' +
      "</form>";
    (document.body || document.documentElement).appendChild(overlay);
    setMsg(message || "");

    var form = overlay.querySelector("form");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = form.querySelector("button");
      btn.disabled = true; setMsg("");
      var user = form.querySelector('[name="u"]');
      var pass = form.querySelector('[name="p"]');
      login(user.value, pass.value).then(function () {
        pass.value = "";
      }).catch(function (e) {
        setMsg(e && e.message ? e.message : "Connexion impossible.");
      }).then(function () { btn.disabled = false; });
    });
    var first = overlay.querySelector("input");
    if (first) first.focus();
  }

  function setMsg(t) {
    if (!overlay) return;
    var m = overlay.querySelector("[data-msg]");
    if (m) m.textContent = t;
  }

  function hideLogin() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  // ---------- appels à l'API ----------
  function login(username, password) {
    return fetch(API + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username, password: password }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (!r.ok) throw new Error(b.error || "Connexion impossible.");
        saveToken(b.token);
        hideLogin();
        resolveWaiters();
        document.dispatchEvent(new CustomEvent("hub:login"));
      });
    }, function () {
      throw new Error("Serveur injoignable. Vérifiez votre connexion internet.");
    });
  }

  function logout() {
    dropToken();
    showLogin("");
    document.dispatchEvent(new CustomEvent("hub:logout"));
  }

  // Appel authentifié. Si le serveur répond « non connecté », on renvoie à l'écran de connexion.
  function call(method, path, body) {
    var headers = { Authorization: "Bearer " + readToken() };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return fetch(API + path, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function (r) {
      if (r.status === 401) { dropToken(); showLogin("Session expirée. Reconnectez-vous."); }
      return r.json().catch(function () { return {}; }).then(function (b) {
        return { status: r.status, ok: r.ok, body: b };
      });
    });
  }

  // Lit les données d'une application. Renvoie null si rien n'est encore enregistré.
  function get(app) {
    return call("GET", "/data/" + encodeURIComponent(app)).then(function (r) {
      if (r.status === 404) return null;
      if (r.status === 401) throw new Error("Non connecté.");
      if (!r.ok) throw new Error(r.body.error || "Lecture impossible.");
      return r.body; // { content, updated_at }
    });
  }

  // Écrit les données. ifUpdatedAt = version vue en dernier (null = rien n'existait) ; omis = écrase.
  // Renvoie { ok:true, updated_at } ou { conflict:true, content, updated_at } si quelqu'un a écrit entre-temps.
  function put(app, content, ifUpdatedAt) {
    var payload = { content: content };
    if (ifUpdatedAt !== undefined) payload.ifUpdatedAt = ifUpdatedAt;
    return call("PUT", "/data/" + encodeURIComponent(app), payload).then(function (r) {
      if (r.status === 409) return { conflict: true, content: r.body.content, updated_at: r.body.updated_at };
      if (r.status === 401) throw new Error("Non connecté.");
      if (!r.ok) throw new Error(r.body.error || "Écriture impossible.");
      return { ok: true, updated_at: r.body.updated_at };
    });
  }

  // Résolu dès que l'utilisateur est connecté (tout de suite s'il l'est déjà).
  function ready() {
    return new Promise(function (res) {
      if (isLoggedIn()) res(); else waiters.push(res);
    });
  }

  window.Hub = {
    apiUrl: API,
    isLoggedIn: isLoggedIn,
    login: login,
    logout: logout,
    get: get,
    put: put,
    ready: ready,
  };

  // ---------- démarrage ----------
  function start() {
    if (!isLoggedIn()) { dropToken(); showLogin(""); }
    // Branche tout bouton ou lien « Déconnexion » (ou marqué data-hub-logout).
    document.addEventListener("click", function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest("button, a, [data-hub-logout]") : null;
      if (!el) return;
      var label = (el.textContent || "").trim().toLowerCase();
      if (el.hasAttribute("data-hub-logout") || label === "déconnexion" || label === "deconnexion") {
        ev.preventDefault();
        logout();
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
