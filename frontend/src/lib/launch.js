// The Magic Fish Whisperer QR (myboatprep.com/?launch=fish): kept through signing in, then that list is made home, with no Welcome.
const KEY = "mbp_launch";
export const FISH_LAUNCH_URL = "https://myboatprep.com/?launch=fish";

// Runs once on page load, before any login redirect.
export const captureLaunch = () => {
  const p = new URLSearchParams(window.location.search);
  if (p.get("launch") !== "fish") return;
  localStorage.setItem(KEY, "fish");
  p.delete("launch");
  window.history.replaceState(null, "", `${window.location.pathname}${p.toString() ? `?${p}` : ""}`);
};

export const pendingLaunch = () => localStorage.getItem(KEY);
export const clearLaunch = () => localStorage.removeItem(KEY);
