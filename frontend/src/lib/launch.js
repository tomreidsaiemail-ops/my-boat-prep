// The Magic Fish Whisperer QR (myboatprep.com/?launch=fish): kept through signing in, then that list is made home, with no Welcome.
const KEY = "mbp_launch";
export const FISH_LAUNCH_URL = "https://myboatprep.com/?launch=fish";
// Shared links: this page carries the Fish Whisperer picture for link previews, then opens /?launch=fish.
export const FISH_SHARE_URL = "https://myboatprep.com/fish/";

// Runs once on page load, before any login redirect. /fish also counts, in case its preview page isn't served.
export const captureLaunch = () => {
  const p = new URLSearchParams(window.location.search);
  const path = /^\/fish\/?$/.test(window.location.pathname);
  if (p.get("launch") !== "fish" && !path) return;
  localStorage.setItem(KEY, "fish");
  p.delete("launch");
  window.history.replaceState(null, "", `${path ? "/" : window.location.pathname}${p.toString() ? `?${p}` : ""}`);
};

export const pendingLaunch = () => localStorage.getItem(KEY);
export const clearLaunch = () => localStorage.removeItem(KEY);
