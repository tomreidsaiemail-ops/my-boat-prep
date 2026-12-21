import { useEffect, useState } from "react";
import { Highlight } from "@/components/boat/Highlight";
import { glow, wait } from "@/lib/glow";
import { Check, ChevronDown, Folder, Link2, Loader2, MapPin, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";

const ContentRow = ({ item, readOnly, onToggle, onEdit, onDelete, query, hi = false }) => (
  <li className={`flex items-center border-t border-[var(--line)] ${item.removed ? "bg-red-100" : ""} ${hi ? "mbp-glow" : ""}`} data-testid={`inventory-item-${item.id}`} data-removed={item.removed ? "true" : "false"} data-hi={hi ? "true" : undefined}>
    <button type="button" role="checkbox" aria-checked={!!item.removed} aria-label={`${item.name}: ${item.removed ? "removed for now" : "in place"}`} onClick={readOnly ? undefined : onToggle} disabled={readOnly}
      className={`flex min-h-[52px] flex-1 items-center gap-3 py-2 pl-3 text-left ${readOnly ? "pr-3" : ""}`} data-testid={`inventory-item-toggle-${item.id}`}>
      <span className={`tick-box ${item.removed ? "!border-[var(--red)] !bg-[var(--red)] text-white" : ""}`}>{item.removed && <Check className="h-5 w-5" strokeWidth={3.5} />}</span>
      <span className="item-text flex-1" data-testid={`inventory-item-name-${item.id}`}><Highlight text={item.name} query={query} /></span>
      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-sm font-bold text-[var(--navy)]" data-testid={`inventory-item-qty-${item.id}`}>&times;{item.qty}</span>
    </button>
    {!readOnly && (
      <div className="flex shrink-0 items-center pr-1">
        <button type="button" className="icon-btn" aria-label="Edit item" onClick={onEdit} data-testid={`inventory-item-edit-${item.id}`}><Pencil className="h-[18px] w-[18px]" /></button>
        <button type="button" className="icon-btn hover:text-[var(--red)]" aria-label="Delete item" onClick={onDelete} data-testid={`inventory-item-delete-${item.id}`}><Trash2 className="h-[18px] w-[18px]" /></button>
      </div>
    )}
  </li>
);

// A checklist item tagged with this cupboard; its tick is the checklist tick.
const LinkedRow = ({ link, query, onToggle }) => (
  <li className={`flex items-center border-t border-[var(--line)] ${link.item.checked ? "is-checked bg-emerald-50/60" : ""}`} data-testid={`inventory-linked-${link.key}`}>
    <button type="button" role="checkbox" aria-checked={!!link.item.checked} onClick={onToggle} disabled={!onToggle}
      className="flex min-h-[52px] flex-1 items-center gap-3 py-2 pl-3 pr-3 text-left" data-testid={`inventory-linked-toggle-${link.key}`}>
      <span className="tick-box">{link.item.checked && <Check className="h-5 w-5" strokeWidth={3.5} />}</span>
      <span className="item-text flex-1" data-testid={`inventory-linked-text-${link.key}`}>
        <span className="font-bold text-[var(--navy)]">{link.listName}</span> - <Highlight text={link.text} query={query} />
      </span>
      <Link2 className="h-4 w-4 shrink-0 text-sky-700" aria-label={`From ${link.listName}`} />
    </button>
  </li>
);

const AddContent = ({ areaId, onAdd }) => {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const n = Number(qty);
    if (!name.trim()) { setError("Enter what's in this cupboard"); return; }
    if (!Number.isInteger(n) || n < 1 || n > 9999) { setError("Quantity must be a whole number from 1 to 9999"); return; }
    const res = onAdd({ name: name.trim(), qty: n });
    if (typeof res === "string") { setError(res); return; }
    setName(""); setQty("1"); setError("");
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-1 border-t border-[var(--line)] bg-slate-50 p-2" data-testid={`inventory-add-form-${areaId}`}>
      <div className="flex gap-2">
        <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder="Add item, e.g. Spare impeller" aria-label="Item name"
          className="field-input h-11 !w-0 min-w-0 flex-1" data-testid={`inventory-add-name-${areaId}`} />
        <input type="number" inputMode="numeric" min={1} max={9999} value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity"
          className="field-input h-11 !w-20 shrink-0" data-testid={`inventory-add-qty-${areaId}`} />
        <button type="submit" className="btn-solid h-11 w-11 shrink-0 justify-center p-0" aria-label="Add item" data-testid={`inventory-add-btn-${areaId}`}><Plus className="h-5 w-5" /></button>
      </div>
      {error && <p className="text-sm font-semibold text-[var(--red)]" data-testid={`inventory-add-error-${areaId}`}>{error}</p>}
    </form>
  );
};

export const InventoryArea = ({ area, readOnly, onAdd, onToggle, onEditItem, onDeleteItem, onRename, onDelete, photoButton, onToggleFood, onToggleDrinks, query = "", visible, linked = [], visibleLinked, onToggleLinked, onScan, scanning, defaultOpen = false, focusAt = 0, onShowOnMap, colour, path, subCount = 0, subItems = 0, sub = false, zoneButton, onScanPhotos, expand, coach = null, hiItem = null, findHi = false, children }) => {
  const [openState, setOpen] = useState(defaultOpen);
  useEffect(() => { if (focusAt) setOpen(true); }, [focusAt]);
  useEffect(() => { if (findHi) setOpen(true); }, [findHi]);
  // Expand all / Collapse all on the zone row.
  useEffect(() => { if (expand) setOpen(expand.open); }, [expand]);
  // First cupboard: "Upload image for Magic Scan" then "Add a folder or box" each glow 5 seconds.
  useEffect(() => {
    if (!coach) return;
    (async () => {
      await wait(900);
      if (coach.scan) { document.querySelector(`[data-testid="inventory-scan-btn-${area.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); await glow(`inventory-scan-btn-${area.id}`, 5000); }
      if (coach.sub) { document.querySelector(`[data-testid="inventory-add-sub-${area.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); await glow(`inventory-add-sub-${area.id}`, 5000); }
    })();
  }, [coach]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = openState || !!query;
  const items = area.items || [];
  const listed = visible || items;
  const shownLinks = visibleLinked || linked;
  const removed = items.filter((i) => i.removed).length;
  const total = items.length + linked.length;
  const shownTotal = total + subItems;
  return (
    // An opened cupboard is light blue; its folders and boxes (and their items) a deeper blue, so they stand apart.
    <li className={`overflow-hidden rounded-lg border-[1.5px] border-[var(--line)] [transition:background-color_.15s] ${sub ? "mx-3 mb-2 border-blue-400 bg-blue-300" : open ? "bg-sky-100" : "bg-white"}`} style={colour ? { borderLeft: `6px solid ${colour}` } : undefined}
      data-testid={`inventory-area-${area.id}`} data-sub={sub ? "true" : "false"}>
      <div className={`flex items-center ${findHi ? "mbp-glow" : ""}`} data-find-hi={findHi ? "true" : undefined} data-testid={`inventory-area-head-${area.id}`}>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 px-2 text-left sm:gap-3 sm:px-3" data-testid={`inventory-area-toggle-${area.id}`}>
          <ChevronDown className={`h-5 w-5 shrink-0 text-[var(--navy)] [transition:transform_.15s] ${open ? "rotate-180" : ""}`} />
          <span className="flex min-w-0 flex-1 flex-col py-2">
            {path && <span className="text-xs font-bold text-[var(--muted)]" data-testid={`inventory-area-path-${area.id}`}>{path}</span>}
            <span className="flex items-center gap-1.5 break-words font-bold text-[var(--navy)] [overflow-wrap:anywhere]" data-testid={`inventory-area-name-${area.id}`}>
              {sub && <Folder className="h-4 w-4 shrink-0 fill-blue-100 text-[var(--navy)]" aria-label="Folder or box" data-testid={`inventory-area-folder-icon-${area.id}`} />}
              <Highlight text={area.name} query={query} />
              {subCount > 0 && <span className="shrink-0 rounded-full bg-[var(--navy)] px-2 py-0.5 text-[11px] font-extrabold leading-tight text-white" data-testid={`inventory-area-box-badge-${area.id}`}>{subCount} {subCount === 1 ? "box" : "boxes"}</span>}
            </span>
            {area.where && <span className={`break-words text-xs font-semibold [overflow-wrap:anywhere] ${sub ? "text-slate-700" : "text-[var(--muted)]"}`} data-testid={`inventory-area-where-${area.id}`}>{area.where}</span>}
            <span className={`text-xs font-bold ${sub ? "text-slate-700" : "text-[var(--muted)]"}`} data-testid={`inventory-area-count-${area.id}`}>{shownTotal} {shownTotal === 1 ? "item" : "items"}{removed ? <span className="text-[var(--red)]"> · {removed} removed for now</span> : ""}</span>
          </span>
        </button>
        {readOnly && photoButton && <div className="shrink-0 pr-1">{photoButton}</div>}
        {!readOnly && (
          <div className="flex shrink-0 items-center pr-0.5 [&_.icon-btn]:w-[34px] sm:pr-1 sm:[&_.icon-btn]:w-11">
            {onToggleFood && <button type="button" className={`icon-btn ${area.food ? "text-emerald-800" : "text-[var(--muted)]"}`} onClick={onToggleFood} aria-pressed={!!area.food}
              aria-label={area.food ? "Unflag as Food area" : "Flag as Food area"} title={area.food ? "Food area (tap to unflag)" : "Flag as Food area"} data-testid={`inventory-area-food-${area.id}`}>
              <span className={`inline-flex h-[20px] w-[20px] items-center justify-center rounded-full border-[1.5px] text-[11px] font-extrabold ${area.food ? "border-emerald-700 bg-emerald-700 text-white" : "border-current"}`}>F</span>
            </button>}
            {onToggleDrinks && <button type="button" className={`icon-btn ${area.drinks ? "text-purple-800" : "text-[var(--muted)]"}`} onClick={onToggleDrinks} aria-pressed={!!area.drinks}
              aria-label={area.drinks ? "Unflag as Drinks area" : "Flag as Drinks area"} title={area.drinks ? "Drinks area (tap to unflag)" : "Flag as Drinks area"} data-testid={`inventory-area-drinks-${area.id}`}>
              <span className={`inline-flex h-[20px] w-[20px] items-center justify-center rounded-full border-[1.5px] text-[11px] font-extrabold ${area.drinks ? "border-purple-700 bg-purple-700 text-white" : "border-current"}`}>D</span>
            </button>}
            {zoneButton}
            {photoButton}
            <button type="button" className="icon-btn" aria-label="Rename cupboard or say where it is" onClick={onRename} data-testid={`inventory-area-rename-${area.id}`}><Pencil className="h-[18px] w-[18px]" /></button>
            <button type="button" className="icon-btn hover:text-[var(--red)]" aria-label="Delete cupboard" onClick={onDelete} data-testid={`inventory-area-delete-${area.id}`}><Trash2 className="h-[18px] w-[18px]" /></button>
          </div>
        )}
      </div>
      {open && (
        <>
          {!readOnly && !query && onScan && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--line)] px-3 py-3" data-testid={`inventory-scan-panel-${area.id}`}>
              <span className="text-sm font-bold text-[var(--navy)]" data-testid={`inventory-scan-help-${area.id}`}>Save time adding items:</span>
              <label className={`btn-ghost h-11 cursor-pointer px-3 text-sm ${scanning ? "pointer-events-none opacity-60" : ""}`} data-needs-signal="note" data-testid={`inventory-scan-btn-${area.id}`}>
                {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {scanning ? "Scanning..." : "Upload image for Magic Scan..."}
                <input type="file" accept="image/*" className="hidden" disabled={scanning} onChange={(e) => onScan(e)} data-testid={`inventory-scan-input-${area.id}`} />
              </label>
              {coach?.scan && <p className="basis-full rounded-md bg-yellow-200 px-2.5 py-2 text-sm font-bold text-[var(--navy)]" data-testid={`inventory-scan-coach-${area.id}`}>If this is your first Magic Scan, take a photo of a cutlery drawer or a group of objects, then click &quot;Upload image for Magic Scan&quot;.</p>}
              {onScanPhotos && <button type="button" className="btn-ghost h-11 px-3 text-sm" disabled={scanning} onClick={onScanPhotos} data-needs-signal="note" data-testid={`inventory-scan-photos-btn-${area.id}`}><Sparkles className="h-4 w-4" /> Magic Scan its {(area.photos || [area.photo]).filter(Boolean).length > 1 ? `${(area.photos || []).length} photos` : "photo"}</button>}
            </div>
          )}
          {total === 0 && !subCount && <p className="border-t border-[var(--line)] px-3 py-3 text-sm text-[var(--muted)]" data-testid={`inventory-area-empty-${area.id}`}>Nothing listed in here yet.</p>}
          {onShowOnMap && !query && (
            <button type="button" className="flex w-full items-center gap-2 border-t border-[var(--line)] px-3 py-2 text-left text-sm font-bold text-[var(--blue)] hover:bg-sky-50" onClick={onShowOnMap} data-testid={`inventory-area-show-map-${area.id}`}>
              <MapPin className="h-4 w-4 shrink-0" /> Show on zone map
            </button>
          )}
          <ul>
            {listed.map((i) => (
              <ContentRow key={i.id} item={i} readOnly={readOnly} query={query} hi={findHi || hiItem === i.id} onToggle={() => onToggle(i)} onEdit={() => onEditItem(i)} onDelete={() => onDeleteItem(i)} />
            ))}
            {shownLinks.map((l) => <LinkedRow key={l.key} link={l} query={query} onToggle={onToggleLinked && (() => onToggleLinked(l))} />)}
          </ul>
          {!readOnly && !query && <AddContent areaId={area.id} onAdd={onAdd} />}
          {children}
        </>
      )}
    </li>
  );
};
