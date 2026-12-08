import { useEffect, useState } from "react";
import { Plus, ShoppingBasket } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CookPicker } from "@/components/boat/meals/CookPicker";
import { QuickShopperRow } from "@/components/boat/QuickShopperRow";
import { itemText } from "@/lib/shoppers";

// A heading's id plus the indented items under it.
const withChildren = (items, k) => {
  const ids = [items[k].id];
  if (items[k].indent) return ids;
  for (let j = k + 1; j < items.length && items[j].indent; j += 1) ids.push(items[j].id);
  return ids;
};

// Tick Quick Provisions List items and give them all to one shopper. onAdd(label) adds an item to the list and returns its id; onRename(id, label) and onDelete(id) change or remove one.
export const QuickShoppersDialog = ({ open, items = [], people, onApply, onClose, onAdd, onRename, onDelete }) => {
  const [picked, setPicked] = useState([]);
  const [who, setWho] = useState("");
  const [draft, setDraft] = useState("");
  const [added, setAdded] = useState([]);
  const [changed, setChanged] = useState([]);
  useEffect(() => { if (open) { setPicked([]); setWho(""); setDraft(""); setAdded([]); setChanged([]); } }, [open]);
  const add = (e) => {
    e.preventDefault();
    const label = draft.trim();
    if (!label) return;
    const id = onAdd(label);
    setAdded((a) => [...a, id]);
    setPicked((p) => [...p, id]);
    setDraft("");
    setTimeout(() => document.querySelector(`[data-testid="quick-shoppers-check-${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
  };
  const toggle = (k) => {
    const ids = withChildren(items, k);
    setPicked((p) => (p.includes(items[k].id) ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])]));
  };
  const names = items.filter((i) => picked.includes(i.id)).map(itemText);
  const what = names.length <= 3 ? names.join(", ") : `${names.length} items`;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid="quick-shoppers-dialog"
        onEscapeKeyDown={(e) => e.target?.closest?.("[data-row-edit]") && e.preventDefault()}>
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
        {!items.length && <p className="rounded-md border-[1.5px] border-[var(--line)] p-3 text-sm text-[var(--muted)]" data-testid="quick-shoppers-empty">The Quick Provisions List is empty. Add items to it below.</p>}
        <ul className="flex flex-col gap-1" data-autosave data-testid="quick-shoppers-list">
          {items.map((i, k) => (
            <li key={i.id} className={i.indent ? "pl-6" : ""}>
              <QuickShopperRow item={i} picked={picked.includes(i.id)} bold={!i.indent && !!items[k + 1]?.indent} added={added.includes(i.id)} changed={changed.includes(i.id)} onToggle={() => toggle(k)}
                onRename={onRename && ((id, label) => { onRename(id, label); setChanged((c) => [...c, id]); })}
                onDelete={onDelete && ((id) => { onDelete(id); setPicked((p) => p.filter((x) => x !== id)); })} />
            </li>
          ))}
        </ul>
        {onAdd && (
          <form onSubmit={add} className="flex gap-2" data-autosave data-testid="quick-shoppers-add-form">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={120} placeholder="Add an item, e.g. Sunscreen" aria-label="New Quick Provisions List item" data-no-dirty
              className="h-11 min-w-0 flex-1 rounded-md border-[1.5px] border-[var(--line)] px-3 text-sm" data-testid="quick-shoppers-add-input" />
            <button type="submit" className="btn-ghost h-11 shrink-0 gap-1 px-3 text-sm" disabled={!draft.trim()} data-testid="quick-shoppers-add-btn"><Plus className="h-4 w-4" /> Add</button>
          </form>
        )}
        <button type="button" className="btn-solid h-12 justify-center" disabled={!picked.length} onClick={() => onApply(picked, who, what)} data-testid="quick-shoppers-apply-btn">
          {!picked.length ? "Tick the items to give out" : who ? `Give ${what} to ${who}` : `Clear shopper on ${what}`}
        </button>
      </DialogContent>
    </Dialog>
  );
};
