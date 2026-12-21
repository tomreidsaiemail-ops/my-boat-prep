// "Add to Home Screen": Chrome's install offer is kept for our own prompt; iPhones and iPads get the Share steps instead.
export const INSTALL_EVENT = "mbp:install-ready";
export const INSTALL_DISMISS_KEY = "mbp_install_dismissed";
const VISITS_KEY = "mbp_visits";
const SESSION_KEY = "mbp_visit_counted";
const MIN_VISITS = 3;
let deferred = null;

const visits = () => Number(localStorage.getItem(VISITS_KEY) || 0);

export const captureInstall = () => {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event(INSTALL_EVENT)); });
  window.addEventListener("appinstalled", () => { deferred = null; localStorage.setItem(INSTALL_DISMISS_KEY, "installed"); window.dispatchEvent(new Event(INSTALL_EVENT)); });
  // App opens are counted once per browser session, so the prompt waits until the skipper has used the app a little.
  try {
    if (!sessionStorage.getItem(SESSION_KEY)) { sessionStorage.setItem(SESSION_KEY, "1"); localStorage.setItem(VISITS_KEY, String(visits() + 1)); }
  } catch { /* storage blocked: no prompt */ }
};

export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const installOffer = () => !isStandalone() && !localStorage.getItem(INSTALL_DISMISS_KEY) && visits() >= MIN_VISITS && (!!deferred || isIos());

export const promptInstall = async () => {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
};
