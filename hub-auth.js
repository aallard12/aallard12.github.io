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
  var SCRIPT = document.currentScript;
  var SUBTITLE = (SCRIPT && SCRIPT.getAttribute("data-subtitle")) || "Identifie-toi pour accéder à tes applications.";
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

  // Voile : tant qu'on n'est pas connecté, le contenu de la page reste invisible (pas de clignotement).
  function gateOn() {
    if (document.getElementById("hub-gate")) return;
    var host = document.head || document.documentElement;
    if (!host) return;   // page pas encore créée : le voile sera posé au démarrage
    var st = document.createElement("style");
    st.id = "hub-gate";
    st.textContent = "body>*:not([data-hub-login]){visibility:hidden!important}";
    host.appendChild(st);
  }
  function gateOff() {
    var st = document.getElementById("hub-gate");
    if (st && st.parentNode) st.parentNode.removeChild(st);
  }

  function resolveWaiters() {
    var w = waiters; waiters = [];
    w.forEach(function (f) { f(); });
  }

  var STYLE_ID = "hub-login-style";
  var CSS =
    ".hub-login{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;" +
    "background:#eef1f7;color:#141c3a;font-family:ui-rounded,'SF Pro Rounded','Nunito','Avenir Next','Segoe UI',system-ui,sans-serif;line-height:1.5}" +
    ".hub-login *{box-sizing:border-box}" +
    ".hub-login .card{width:100%;max-width:400px;background:#fff;border:1px solid #d2d9ea;border-radius:24px;padding:26px;box-shadow:0 18px 50px rgba(20,28,58,.12)}" +
    ".hub-login .logo{width:48px;height:48px;display:grid;place-items:center;border-radius:14px;background:#141c3a;color:#ffc531;margin-bottom:18px}" +
    ".hub-login .logo svg{width:24px;height:24px}" +
    ".hub-login h1{margin:0 0 6px;font-size:1.5rem;font-weight:850;letter-spacing:-.02em}" +
    ".hub-login .sub{margin:0 0 18px;color:#566082;font-size:.92rem}" +
    ".hub-login label{display:block;margin:0 0 6px;font-size:.84rem;font-weight:800}" +
    ".hub-login .field{margin-bottom:14px}" +
    ".hub-login .wrap{position:relative}" +
    ".hub-login input{width:100%;height:46px;padding:0 14px;font:inherit;font-size:1rem;color:inherit;background:#eef1f7;border:1.5px solid #d2d9ea;border-radius:12px}" +
    ".hub-login input:focus{outline:3px solid #ffc531;outline-offset:1px;border-color:#141c3a}" +
    ".hub-login .wrap input{padding-right:46px}" +
    ".hub-login .eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:8px;background:transparent;color:#566082;cursor:pointer}" +
    ".hub-login .eye svg{width:20px;height:20px}" +
    ".hub-login .go{width:100%;height:48px;margin-top:4px;border:0;border-radius:12px;background:#e5383b;color:#fff;font:inherit;font-weight:800;font-size:1rem;cursor:pointer}" +
    ".hub-login .go:hover{filter:brightness(1.08)}.hub-login .go:disabled{opacity:.55;cursor:not-allowed}" +
    ".hub-login .msg{min-height:1.4em;margin-top:12px;color:#c62828;font-size:.9rem;font-weight:700}" +
    "@media (prefers-color-scheme:dark){.hub-login{background:#0d1430;color:#e9edfb}.hub-login .card{background:#162047;border-color:#2d3a73;box-shadow:0 18px 50px rgba(0,0,0,.4)}" +
    ".hub-login .logo{background:#0d1430;border:1px solid #2d3a73}.hub-login .sub,.hub-login .eye{color:#9aa6cf}.hub-login input{background:#0d1430;border-color:#2d3a73}.hub-login input:focus{border-color:#ffc531}.hub-login .msg{color:#ff8a8a}}";

  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function showLogin(message) {
    gateOn();
    if (overlay) { setMsg(message || ""); return; }
    if (!document.getElementById(STYLE_ID)) {
      var st = document.createElement("style"); st.id = STYLE_ID; st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    overlay = document.createElement("div");
    overlay.className = "hub-login";
    overlay.setAttribute("data-hub-login", "");
    overlay.innerHTML =
      '<form class="card" novalidate>' +
      '<div class="logo">' + LOCK + "</div>" +
      "<h1>Connexion</h1>" +
      '<p class="sub">' + esc(SUBTITLE) + "</p>" +
      '<div class="field"><label for="hub-u">Identifiant</label>' +
      '<input id="hub-u" name="u" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Ton identifiant" required></div>' +
      '<div class="field"><label for="hub-p">Mot de passe</label><div class="wrap">' +
      '<input id="hub-p" name="p" type="password" autocomplete="current-password" placeholder="••••••••" required>' +
      '<button type="button" class="eye" aria-label="Afficher ou masquer le mot de passe">' + EYE + "</button></div></div>" +
      '<button type="submit" class="go">Se connecter</button>' +
      '<div class="msg" data-msg role="alert"></div>' +
      "</form>";
    (document.body || document.documentElement).appendChild(overlay);
    setMsg(message || "");

    var form = overlay.querySelector("form");
    var user = form.querySelector('[name="u"]');
    var pass = form.querySelector('[name="p"]');
    form.querySelector(".eye").addEventListener("click", function () {
      pass.type = pass.type === "password" ? "text" : "password";
      pass.focus();
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; setMsg("");
      login(user.value, pass.value).then(function () {
        pass.value = "";
      }).catch(function (e) {
        setMsg(e && e.message ? e.message : "Connexion impossible.");
      }).then(function () { btn.disabled = false; });
    });
    user.focus();
  }

  function setMsg(t) {
    if (!overlay) return;
    var m = overlay.querySelector("[data-msg]");
    if (m) m.textContent = t;
  }

  function hideLogin() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    gateOff();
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
    call: call,   // appel authentifié générique : Hub.call("POST", "/chemin") → { status, ok, body }
    ready: ready,
  };

  // ---------- démarrage ----------
  if (!isLoggedIn()) gateOn();   // dès le chargement du script, avant le premier affichage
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
