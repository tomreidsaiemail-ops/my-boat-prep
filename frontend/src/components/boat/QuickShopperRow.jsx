import { useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { itemText } from "@/lib/shoppers";

const icon = "btn-ghost h-9 w-9 min-h-0 shrink-0 justify-center p-0";

// One Quick Provisions List item in Quick Assign Shoppers: tick it, rename it (pencil) or delete it (bin, asked first).
export const QuickShopperRow = ({ item, picked, bold, added, changed, onToggle, onRename, onDelete }) => {
  const [mode, setMode] = useState("");
  const [draft, setDraft] = useState("");
  const id = item.id;
  const save = (e) => {
    e.preventDefault();
    const label = draft.trim();
    if (label && label !== itemText(item)) onRename(id, label);
    setMode("");
  };
  if (mode === "edit") return (
    <form onSubmit={save} className="flex items-center gap-1 rounded-md border-[1.5px] border-[var(--navy)] p-1" data-row-edit data-testid={`quick-shoppers-edit-form-${id}`}>
      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setMode("")} maxLength={120} aria-label="Item name" data-no-dirty
        className="h-9 min-w-0 flex-1 rounded-md border-[1.5px] border-[var(--line)] px-2 text-sm" data-testid={`quick-shoppers-edit-input-${id}`} />
      <button type="submit" className={icon} disabled={!draft.trim()} aria-label="Save" data-testid={`quick-shoppers-edit-save-${id}`}><Check className="h-4 w-4" /></button>
      <button type="button" className={icon} onClick={() => setMode("")} aria-label="Cancel" data-testid={`quick-shoppers-edit-cancel-${id}`}><X className="h-4 w-4" /></button>
    </form>
  );
  if (mode === "delete") return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border-[1.5px] border-red-400 bg-red-50 px-2 py-1.5 text-sm" data-testid={`quick-shoppers-delete-confirm-${id}`}>
      <span className="min-w-0 flex-1 font-bold text-[var(--red)] [overflow-wrap:anywhere]">Delete {itemText(item)}?</span>
      <button type="button" className="btn-solid h-9 min-h-0 !bg-[var(--red)] px-3 text-xs" onClick={() => onDelete(id)} data-testid={`quick-shoppers-delete-yes-${id}`}>Delete</button>
      <button type="button" className="btn-ghost h-9 min-h-0 px-3 text-xs" onClick={() => setMode("")} data-testid={`quick-shoppers-delete-no-${id}`}>Keep</button>
    </div>
  );
  const tone = added ? "border-emerald-500 bg-emerald-50" : changed ? "border-sky-500 bg-sky-50" : "border-[var(--line)]";
  return (
    <div className={`flex items-center gap-1 rounded-md border-[1.5px] pr-1 text-sm [transition:background-color_.3s] ${tone}`} data-testid={`quick-shoppers-row-${id}`}>
      <label className="flex min-w-0 flex-1 items-start gap-2 px-2 py-1.5">
        <input type="checkbox" checked={picked} onChange={onToggle} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid={`quick-shoppers-check-${id}`} />
        <span className={`flex-1 [overflow-wrap:anywhere] ${item.checked ? "text-[var(--muted)] line-through" : ""} ${bold ? "font-bold" : ""}`} data-testid={`quick-shoppers-label-${id}`}>{itemText(item)}</span>
        {added && <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-extrabold text-white" data-testid={`quick-shoppers-added-${id}`}>Added</span>}
        {changed && !added && <span className="shrink-0 rounded-full bg-sky-600 px-2 py-0.5 text-[11px] font-extrabold text-white" data-testid={`quick-shoppers-changed-${id}`}>Changed</span>}
        {String(item.shopper || "").trim() && <span className="shrink-0 text-xs font-bold text-amber-800" data-testid={`quick-shoppers-who-${id}`}>{item.shopper}</span>}
      </label>
      {onRename && <button type="button" className={icon} onClick={() => { setDraft(itemText(item)); setMode("edit"); }} aria-label={`Change ${itemText(item)}`} data-testid={`quick-shoppers-edit-${id}`}><Pencil className="h-4 w-4" /></button>}
      {onDelete && <button type="button" className={icon} onClick={() => setMode("delete")} aria-label={`Delete ${itemText(item)}`} data-testid={`quick-shoppers-delete-${id}`}><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
};
