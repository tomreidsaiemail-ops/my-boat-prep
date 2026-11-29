// The Magic Fish Whisperer QR (myboatprep.com/?launch=fish): kept through signing in, then that list is made home, with no Welcome.
const KEY = "mbp_launch";
export const FISH_LAUNCH_URL = "https://myboatprep.com/?launch=fish";
// Shared links: link previews are rendered from the app at a PATH (the query is dropped), so /fish carries the Fish Whisperer head.
export const FISH_SHARE_URL = "https://myboatprep.com/fish";
const FISH_HEAD = {
  title: "Magic Fish Whisperer | My Boat Prep",
  "og:title": "Confirm that catch size and share meal ideas",
  "og:description": "Magic Fish Whisperer: photograph your catch to identify it, check the local size and bag limits, and get a meal idea to cook on board.",
  "og:image": "https://myboatprep.com/og-fish.jpg",
  "og:image:alt": "The Magic Fish Whisperer identifying a catch on a phone",
  "og:url": FISH_SHARE_URL,
};

// The Fish Whisperer's title, description and picture in the page head, set before React renders, for link-preview snapshots.
const fishHead = () => {
  const set = (attr, key, value) => {
    let m = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!m) { m = document.createElement("meta"); m.setAttribute(attr, key); document.head.appendChild(m); }
    m.setAttribute("content", value);
  };
  document.title = FISH_HEAD.title;
  ["og:title", "og:description", "og:image", "og:image:alt", "og:url"].forEach((k) => set("property", k, FISH_HEAD[k]));
  set("name", "description", FISH_HEAD["og:description"]);
  set("name", "twitter:title", FISH_HEAD["og:title"]);
  set("name", "twitter:description", FISH_HEAD["og:description"]);
  set("name", "twitter:image", FISH_HEAD["og:image"]);
  document.head.querySelector('link[rel="canonical"]')?.setAttribute("href", FISH_SHARE_URL);
};

// Runs once on page load, before any login redirect: /fish or /?launch=fish.
export const captureLaunch = () => {
  const p = new URLSearchParams(window.location.search);
  const path = /^\/fish\/?$/.test(window.location.pathname);
  if (p.get("launch") !== "fish" && !path) return;
  fishHead();
  localStorage.setItem(KEY, "fish");
  p.delete("launch");
  window.history.replaceState(null, "", `${path ? "/" : window.location.pathname}${p.toString() ? `?${p}` : ""}`);
};

export const pendingLaunch = () => localStorage.getItem(KEY);
export const clearLaunch = () => localStorage.removeItem(KEY);
