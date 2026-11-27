import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { areaPhotos } from "@/components/boat/inventory/CupboardPhoto";

// New skipper guide from the sample Cutlery Drawer Magic Scan to finding its Fork with Search, kept on this device per user.
// "review" (Magic Scan Discoveries), "save" (after Continue), "done" (zone window Done), "search" (magnifying glass and Search), "" not running.
const KEY = (uid) => `mbp_find_guide:${uid}`;
const EV = "mbp:find-guide";
export const GUIDE_BOX = "rounded-md bg-yellow-200 px-2.5 py-2 text-sm font-bold text-[var(--navy)]";

export const useFindGuide = () => {
  const { user } = useAuth();
  const key = KEY(user?.user_id || "");
  const [stage, setStage] = useState(() => localStorage.getItem(key) || "");
  useEffect(() => {
    const up = () => setStage(localStorage.getItem(key) || "");
    up();
    window.addEventListener(EV, up);
    return () => window.removeEventListener(EV, up);
  }, [key]);
  const to = (s) => { localStorage.setItem(key, s); window.dispatchEvent(new Event(EV)); };
  return [stage, to];
};

const WORDS = ["Fork", "Bottle opener"];
const hasWord = (w, name) => new RegExp(`\\b${w}s?\\b`, "i").test(name || "");
export const isFindWord = (name) => WORDS.some((w) => hasWord(w, name));
// The sample words in the inventory, but only while the sample is the boat's only photo.
export const findWords = (boat, areas) => {
  const photos = areas.reduce((n, a) => n + areaPhotos(a).length, 0) + (boat?.zone_maps || []).filter((m) => m.kind !== "overview").length;
  if (photos > 1) return [];
  return WORDS.filter((w) => areas.some((a) => (a.items || []).some((i) => !i.removed && hasWord(w, i.name))));
};

// Welcome's 'Help me get started with that Cutlery Drawer example': Boat Inventory opens the Galley (made if missing) for the sample Magic Scan tour.
export const GALLEY_TOUR = "mbp:galley-tour";
export const startGalleyTour = () => { sessionStorage.setItem(GALLEY_TOUR, "1"); window.dispatchEvent(new Event(GALLEY_TOUR)); };
// A Cutlery Drawer with a photo of its own (not the stored sample): past the new skipper tour.
export const ownCutleryPhoto = (areas) => areas.some((a) => !a.parent_id && /^cutlery drawer$/i.test(String(a.name || "").trim()) && areaPhotos(a).some((p) => !p.sample));
