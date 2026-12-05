import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { matches } from "@/components/boat/Highlight";
import { areaZones } from "@/lib/zoneColours";
import { GUIDE_BOX, isFindWord } from "@/lib/findGuide";

// Boat Inventory search from the home screen: the same cupboard, box and item matching, with the results in this window.
const searchAreas = (boat, areas, q) => {
  if (!q) return [];
  const zones = areaZones(boat, areas);
  const byId = new Map(areas.map((a) => [a.id, a]));
  return areas.flatMap((a) => {
    const parent = a.parent_id && a.parent_id !== a.id ? byId.get(a.parent_id) : null;
    const whole = matches(a.name, q) || (parent && matches(parent.name, q));
    const items = (a.items || []).filter((i) => whole || matches(i.name, q));
    if (!items.length && !matches(a.name, q)) return [];
    const z = zones[a.id] || (parent && zones[parent.id]) || null;
    return [{ area: a, parent, zone: z?.map || "", hex: z?.hex || "", items }];
  });
};

// Tapping a result opens its zone window with the cupboard open and the item highlighted (onOpenItem(areaId, itemId|null, query)).
// guideWords: the new skipper guide's Fork / Bottle opener to search for; onSearched once they have searched.
// tourBack: back from the guide's found item ("Return to result set"), so Continue closes this window and the walkthrough carries on.
export const InventorySearchDialog = ({ open, boat, areas = [], initialQuery = "", onOpenItem, onClose, guideWords = [], onSearched, tourBack = false }) => {
  const [query, setQuery] = useState(initialQuery);
  const q = query.trim().toLowerCase();
  const rows = searchAreas(boat, areas, q);
  const found = rows.reduce((n, r) => n + r.items.reduce((m, i) => m + (i.qty || 1), 0), 0);
  const guide = guideWords.length > 0;
  const searched = useRef(false);
  if (q) searched.current = true;
  const done = () => { if (guide && searched.current) onSearched?.(); };
  const hit = guide && rows.some((r) => r.items.some((i) => isFindWord(i.name)));
  const close = () => { done(); onClose(); };
  const openItem = (...a) => { done(); onOpenItem(...a); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="flex max-h-[88vh] max-w-lg flex-col border-[1.5px] border-[var(--navy)]" data-testid="inventory-search-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-extrabold">Search Boat Inventory</DialogTitle>
          <DialogDescription>Find what's in which cupboard, box or folder. Tap a result to see it in its zone.</DialogDescription>
        </DialogHeader>
        {guide && <p className={GUIDE_BOX} data-testid="find-guide-search-text">
          {hit ? `Tap ${guideWords.join(" or ")} below to see where it is on your boat.` : `Type ${guideWords.join(" or ")} in the search box below.`}</p>}
        <div className={`flex items-center gap-2 rounded-md border-[1.5px] border-[var(--navy)] bg-white px-3 ${guide && !hit ? "mbp-glow" : ""}`} data-testid="inventory-search-dialog-box">
          <Search className="h-5 w-5 shrink-0 text-[var(--muted)]" />
          <input autoFocus type="text" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an item, e.g. impeller" aria-label="Search inventory"
            className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none" data-testid="inventory-search-dialog-input" />
          {query && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQuery("")} data-testid="inventory-search-dialog-clear"><X className="h-5 w-5" /></button>}
        </div>
        {tourBack && (
          <div className={`${GUIDE_BOX} flex flex-col gap-2`} data-testid="inventory-search-tour-back">
            <p>Close the Search Boat Inventory window to continue with the Boat Inventory walkthrough</p>
            <button type="button" className="btn-solid h-10 self-start px-6" onClick={close} data-testid="inventory-search-tour-continue-btn">Continue</button>
          </div>
        )}
        {q && <p className="text-sm font-bold text-[var(--muted)]" data-testid="inventory-search-dialog-count">
          {rows.length ? `${found} found in ${rows.length} ${rows.length === 1 ? "place" : "places"}` : `Nothing matches "${query.trim()}"`}</p>}
        <ul className="-mx-1 flex flex-col gap-2 overflow-y-auto px-1 pb-1" data-testid="inventory-search-dialog-results">
          {rows.map(({ area, parent, zone, hex, items }) => (
            <li key={area.id} className="rounded-md border-[1.5px] border-[var(--line)] bg-white p-3" data-testid={`inventory-search-result-${area.id}`}>
              <button type="button" onClick={() => openItem(area.id, null, query)} className="flex items-center gap-1.5 text-left text-sm font-extrabold text-[var(--navy)] underline-offset-2 hover:underline" data-testid={`inventory-search-open-${area.id}`}>
                {hex && <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/20" style={{ backgroundColor: hex }} data-testid={`inventory-search-colour-${area.id}`} />}
                <span>{[zone, parent?.name, area.name].filter(Boolean).join(" › ")}</span>
              </button>
              {items.length > 0 && <ul className="mt-1 flex flex-col text-sm">
                {items.map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => openItem(area.id, i.id, query)} className={`w-full rounded px-1 py-1 text-left hover:bg-slate-100 ${i.removed ? "text-[var(--muted)] line-through" : ""} ${guide && isFindWord(i.name) ? "mbp-glow" : ""}`} data-testid={`inventory-search-item-${i.id}`}>
                      {i.name}{i.qty > 1 ? ` ×${i.qty}` : ""}{i.removed ? " (removed for now)" : ""}
                    </button>
                  </li>
                ))}
              </ul>}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
