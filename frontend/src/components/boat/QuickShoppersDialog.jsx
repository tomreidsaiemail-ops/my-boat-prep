import { useEffect, useState } from "react";
import { ShoppingBasket } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CookPicker } from "@/components/boat/meals/CookPicker";
import { itemText } from "@/lib/shoppers";

// A heading's id plus the indented items under it.
const withChildren = (items, k) => {
  const ids = [items[k].id];
  if (items[k].indent) return ids;
  for (let j = k + 1; j < items.length && items[j].indent; j += 1) ids.push(items[j].id);
  return ids;
};

// Tick Quick Provisions List items and give them all to one shopper.
export const QuickShoppersDialog = ({ open, items = [], people, onApply, onClose }) => {
  const [picked, setPicked] = useState([]);
  const [who, setWho] = useState("");
  useEffect(() => { if (open) { setPicked([]); setWho(""); } }, [open]);
  const toggle = (k) => {
    const ids = withChildren(items, k);
    setPicked((p) => (p.includes(items[k].id) ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])]));
  };
  const names = items.filter((i) => picked.includes(i.id)).map(itemText);
  const what = names.length <= 3 ? names.join(", ") : `${names.length} items`;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="quick-shoppers-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-extrabold uppercase tracking-tight"><ShoppingBasket className="h-5 w-5" /> Quick Assign Shoppers</DialogTitle>
          <DialogDescription>Tick the Quick Provisions List items, then pick who buys them and brings them on board.</DialogDescription>
        </DialogHeader>
        <CookPicker value={who} cooks={people} onChange={setWho} label="Shopper" help="Not assigned clears the shopper from the ticked items." testId="quick-shoppers-select" />
        <div className="flex gap-2 text-xs font-bold">
          <button type="button" className="underline" onClick={() => setPicked(items.map((i) => i.id))} data-testid="quick-shoppers-all-btn">Tick all</button>
          <button type="button" className="underline" onClick={() => setPicked(items.filter((i) => !String(i.shopper || "").trim()).map((i) => i.id))} data-testid="quick-shoppers-unassigned-btn">Tick unassigned</button>
          <button type="button" className="underline" onClick={() => setPicked([])} data-testid="quick-shoppers-none-btn">Clear</button>
        </div>
        {!items.length && <p className="rounded-md border-[1.5px] border-[var(--line)] p-3 text-sm text-[var(--muted)]" data-testid="quick-shoppers-empty">The Quick Provisions List is empty. Add items to it first.</p>}
        <ul className="flex flex-col gap-1" data-testid="quick-shoppers-list">
          {items.map((i, k) => (
            <li key={i.id} className={i.indent ? "pl-6" : ""}>
              <label className="flex items-start gap-2 rounded-md border-[1.5px] border-[var(--line)] px-2 py-1.5 text-sm">
                <input type="checkbox" checked={picked.includes(i.id)} onChange={() => toggle(k)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid={`quick-shoppers-check-${i.id}`} />
                <span className={`flex-1 [overflow-wrap:anywhere] ${i.checked ? "text-[var(--muted)] line-through" : ""} ${!i.indent && items[k + 1]?.indent ? "font-bold" : ""}`}>{itemText(i)}</span>
                {String(i.shopper || "").trim() && <span className="shrink-0 text-xs font-bold text-amber-800" data-testid={`quick-shoppers-who-${i.id}`}>{i.shopper}</span>}
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-solid h-12 justify-center" disabled={!picked.length} onClick={() => onApply(picked, who, what)} data-testid="quick-shoppers-apply-btn">
          {!picked.length ? "Tick the items to give out" : who ? `Give ${what} to ${who}` : `Clear shopper on ${what}`}
        </button>
      </DialogContent>
    </Dialog>
  );
};
