// "Add to Home Screen": Chrome/Edge's install offer is kept for our own prompt; iPhones, iPads and Mac Safari get steps instead.
export const INSTALL_EVENT = "mbp:install-ready";
export const INSTALL_DISMISS_KEY = "mbp_install_dismissed";
const VISITS_KEY = "mbp_visits";
const VISIT_AT_KEY = "mbp_visit_at";
const VISIT_GAP = 30 * 60 * 1000;
export const MIN_VISITS = 3;
let deferred = null;

const visits = () => Number(localStorage.getItem(VISITS_KEY) || 0);
const bumpVisits = () => {
  try {
    localStorage.setItem(VISITS_KEY, String(visits() + 1));
    localStorage.setItem(VISIT_AT_KEY, String(Date.now()));
  } catch { /* storage blocked: no prompt */ }
  window.dispatchEvent(new Event(INSTALL_EVENT));
};

// Every sign-in counts as a visit.
export const countSignIn = bumpVisits;

export const captureInstall = () => {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event(INSTALL_EVENT)); });
  window.addEventListener("appinstalled", () => { deferred = null; localStorage.setItem(INSTALL_DISMISS_KEY, "installed"); window.dispatchEvent(new Event(INSTALL_EVENT)); });
  // Opening the app counts as a visit after 30 minutes away (a reload or a kept-open tab doesn't).
  if (Date.now() - Number(localStorage.getItem(VISIT_AT_KEY) || 0) >= VISIT_GAP) bumpVisits();
};

export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isMacSafari = () => !isIos() && /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(navigator.userAgent);
export const canPrompt = () => !!deferred;
// The card can help here: Chrome/Edge offered an install, or there are steps for this device.
export const installable = () => canPrompt() || isIos() || isMacSafari();

export const installOffer = () => !isStandalone() && !localStorage.getItem(INSTALL_DISMISS_KEY) && visits() >= MIN_VISITS && installable();

// Brings the card back (My Boat Prep menu > Install App).
export const resetInstallCard = () => {
  localStorage.removeItem(INSTALL_DISMISS_KEY);
  localStorage.setItem(VISITS_KEY, String(Math.max(visits(), MIN_VISITS)));
  window.dispatchEvent(new Event(INSTALL_EVENT));
};

export const promptInstall = async () => {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
};
