import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, HelpCircle, Info, Lightbulb, Pencil, Plus, Search, Sparkles, UploadCloud, X } from "lucide-react";
import { api, apiError } from "@/lib/api";
import { ZoneMap } from "@/components/boat/ZoneMap";
import { InventoryArea } from "@/components/boat/InventoryArea";
import { matches } from "@/components/boat/Highlight";
import { ScanReviewDialog } from "@/components/boat/ScanReviewDialog";
import { BatchScanDialog } from "@/components/boat/BatchScanDialog";
import { shrink } from "@/components/boat/PhotoPicker";
import { InventoryItemDialog } from "@/components/boat/InventoryItemDialog";
import { SuggestAreasDialog } from "@/components/boat/SuggestAreasDialog";
import { TextDialog } from "@/components/boat/TextDialog";
import { ConfirmDelete } from "@/components/boat/ConfirmDelete";
import { DeleteAreaDialog } from "@/components/boat/DeleteAreaDialog";
import { MoveAreaDialog } from "@/components/boat/MoveAreaDialog";
import { newAreaItemId } from "@/lib/inventoryMove";
import { CupboardPhotoButton, areaPhotos, areaPhotoUrl, uploadAreaPhoto, withPhotos } from "@/components/boat/inventory/CupboardPhoto";
import { ZonePhotosButton } from "@/components/boat/zone/ZonePhotosButton";
import { withZoneDefaults } from "@/lib/zoneDefaults";
import { SAMPLE_CUTLERY } from "@/components/boat/zone/ZoneFirstHelp";
import { areaZones, boatZones, rainbowGroups, ZONE_COLOURS, zonePhotos } from "@/lib/zoneColours";
import { ZoneDialog } from "@/components/boat/zone/ZoneDialog";
import { ZonePicker } from "@/components/boat/zone/ZonePicker";
import { AreaZoneButton } from "@/components/boat/zone/AreaZoneButton";
import { BatchZonePrompt } from "@/components/boat/zone/BatchZonePrompt";
import { SubAreaTools } from "@/components/boat/inventory/SubAreaTools";
import { MergeAreaDialog } from "@/components/boat/inventory/MergeAreaDialog";
import { FolderCardsButton } from "@/components/boat/inventory/FolderCardsButton";
import { QrScanDialog } from "@/components/boat/inventory/QrScanDialog";
import { clearQr, pendingQr, qrBoatKey } from "@/lib/qrScan";
import { applyQr } from "@/lib/qrStock";
import { useAuth } from "@/context/AuthContext";
import { useFindGuide, GALLEY_TOUR, GUIDE_BOX, findWords } from "@/lib/findGuide";
import { GALLEY } from "@/components/boat/zone/BatchZonePrompt";
import { isGalley } from "@/components/boat/zone/BatchWalk";
import useAdminLists from "@/hooks/useAdminLists";
import { useFeature } from "@/lib/features";
import { HelpDialog } from "@/components/boat/HelpMenu";
import { AreaEditDialog } from "@/components/boat/inventory/AreaEditDialog";

const newId = newAreaItemId;
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const HELP_NAME = "admin - help panel - how to take your boat inventory";
const DEFAULT_HELP = [
  "Make sure and get the zone schematic for yacht, if you have not done that, then expand the Boat drop down, and click \"Additional boat details...\", fill in boat type, make, model and year of manufacture.",
  "Click on ZONE MAP OVERVIEWS, these are schematics of your boat.",
  "This will take you a feature \"Magically Create Colours\", this looks at your boats schematic and tries to place Galley Orange onto your Galley schematic, along with anything else it can figure out. Best to get a schematic where the Galley, Saloon etc are labelled.",
  "From here on just pick a colour like Orange and Batch Magic Scan your Galley cupboards. The sailing community have provided great defaults for your Galley cupboards like Dry Storage Locker, but you can add your own.",
].map((label) => ({ label }));

// Cupboard Help: a button (beside Expand / Collapse cupboards) that opens the help in a pop-up window.
const InventoryInstructions = ({ online, tools = null }) => {
  const [open, setOpen] = useState(false);
  const admin = useAdminLists("Admin - Help Panel - ", online).find((l) => l.name.toLowerCase().replace(/\s+/g, " ").trim() === HELP_NAME)?.items;
  const lines = admin?.length ? admin : DEFAULT_HELP;
  return (
    <div className="flex flex-wrap items-stretch gap-2" data-testid="inventory-instructions">
      {tools}
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-10 !min-h-0 gap-1.5 px-3 text-[13px]" data-testid="inventory-instructions-toggle">
        <HelpCircle className="h-4 w-4 shrink-0" /> Cupboard Help
      </button>
      <HelpDialog help={open ? { title: "Cupboard Help", heading: "Cupboard Help", items: lines } : null} onClose={() => setOpen(false)} />
    </div>
  );
};

const ADD_TIP_KEY = "mbp_add_area_tip";
// "Batch Magic Scan A Zone..." under the add row, with the same Help as Help > Magic Features > Batch Magic Scan...
const BatchRow = ({ onBatch, help, glow = false }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1 flex items-stretch gap-2" data-testid="inventory-batch-row">
      <button type="button" onClick={onBatch} className={`btn-ghost h-10 !min-h-0 flex-1 justify-center gap-1.5 px-3 text-[13px] ${glow ? "mbp-glow" : ""}`} data-needs-signal="note" data-testid="inventory-batch-zone-btn">
        <Sparkles className="h-4 w-4 shrink-0" /> Batch Magic Scan A Zone...
      </button>
      {help?.length > 0 && (
        <button type="button" onClick={() => setOpen(true)} className="btn-ghost h-10 !min-h-0 gap-1.5 px-3 text-[13px]" data-testid="inventory-batch-help-btn"><HelpCircle className="h-4 w-4 shrink-0" /> Help</button>
      )}
      <HelpDialog help={open ? { title: "Batch Magic Scan...", items: help } : null} onClose={() => setOpen(false)} />
    </div>
  );
};

const AddArea = ({ onAdd, onBatch, batchHelp, batchGlow = false, placeholder = "Add a cupboard, a box or a folder" }) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [tip, setTip] = useState(() => localStorage.getItem(ADD_TIP_KEY) === "1");
  const showTip = () => { if (!tip) { localStorage.setItem(ADD_TIP_KEY, "1"); setTip(true); } };
  const submit = (e) => {
    e.preventDefault();
    const res = onAdd(name.trim());
    if (typeof res === "string") { setError(res); return; }
    setName(""); setError("");
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-1" data-testid="inventory-add-area-form">
      {tip && <p className="text-xs font-semibold text-[var(--navy)]" data-testid="inventory-add-area-tip">Boxes and folders can easily be moved into a cupboard!</p>}
      <div className="flex gap-1.5 sm:gap-2">
        <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onFocus={showTip} placeholder={placeholder}
          aria-label="Cupboard, box or folder name" className="field-input h-12 min-w-0 flex-1 !px-3 placeholder:text-[12.5px]" data-testid="inventory-add-area-input" />
        <button type="submit" className="btn-solid h-12 w-11 shrink-0 sm:w-12 justify-center p-0" aria-label="Add cupboard" data-testid="inventory-add-area-btn"><Plus className="h-5 w-5" /></button>
        {onBatch && <button type="button" onClick={onBatch} className="btn-solid h-12 w-12 shrink-0 sm:w-14 justify-center gap-0 p-0" aria-label="Batch Magic Scan: add several cupboards with photos" title="Batch Magic Scan"
          data-needs-signal data-testid="inventory-batch-scan-btn"><Plus className="-mr-1.5 h-5 w-5" /><Plus className="h-5 w-5" /></button>}
      </div>
      {error && <p className="text-sm font-semibold text-[var(--red)]" data-testid="inventory-add-area-error">{error}</p>}
      {onBatch && <BatchRow onBatch={onBatch} help={batchHelp} glow={batchGlow} />}
    </form>
  );
};

export const InventoryList = ({ areas, onChange, readOnly, crewFood = false, admin, online, shared, onSharedChange, boat, details, onBoatMaps, onWalkStars, linked = {}, onToggleLinked, onMoveItems, batchRequest, onBatchHandled, batchHelp, onSyncStores, onSignOff, vessel = "", loaded = true, searchFocus = null, onSearchDone, onSearchReturn, onTourDone }) => {
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState("");
  const [scanning, setScanning] = useState(null);
  const [scan, setScan] = useState(null);
  const [fresh, setFresh] = useState(null);
  const [findStage, findTo] = useFindGuide();
  const scanGuide = scan?.sample && ["review", "save"].includes(findStage) ? findStage : "";
  // One Magic Scan reads every photo given (a new one, or the cupboard's stored photos); sample: the new skipper guide's Cutlery Drawer.
  const runScan = async (a, blobs, stored, sample = false) => {
    if (!online) { toast.error("AI Auto-Scan needs a signal"); return; }
    const form = new FormData();
    form.append("file", blobs[0], "cupboard.jpg");
    blobs.slice(1).forEach((b, n) => form.append("extra", b, `cupboard-${n + 2}.jpg`));
    setScanning(a.id);
    try {
      const { data } = await api.post(`/boats/${boat.boat_id}/scan`, form, { timeout: 90000 });
      setScan({ area: a, items: data.items, blob: stored ? null : blobs[0], sample });
      if (data.scans_left <= 3) toast.message(`${data.scans_left} Magic generations left`);
    } catch (err) { toast.error(apiError(err, "The AI scan didn't work, please try again")); } finally { setScanning(null); }
  };
  const startScan = (a) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    let blob;
    try { blob = await shrink(file, 1600); } catch { toast.error("That file doesn't look like a photo"); return; }
    runScan(a, [blob], false);
  };
  const scanStored = async (a) => {
    if (!online) { toast.error("AI Auto-Scan needs a signal"); return; }
    setScanning(a.id);
    try { const blobs = await Promise.all(areaPhotos(a).map((p) => api.get(areaPhotoUrl(boat, p), { responseType: "blob", timeout: 30000 }).then((r) => r.data))); await runScan(a, blobs, true); }
    catch (err) { setScanning(null); toast.error(apiError(err, "Couldn't load the photos")); }
  };
  const storePhotos = async (pairs, sample = false) => {
    for (const [id, blob] of pairs) {
      try { const photo = await uploadAreaPhoto(boat, blob); setArea(id, (x) => withPhotos(x, [...areaPhotos(x), sample ? { ...photo, sample: true } : photo])); }
      catch (err) { toast.error(apiError(err, "Couldn't store the cupboard picture")); }
    }
  };
  const saveScan = (list, mode, keepPhoto) => {
    const { area, blob } = scan;
    if (scanGuide) findTo("done");
    if (scan.sample) { localStorage.setItem(batchKey, "1"); setBatchHint(true); }
    setArea(area.id, (x) => ({ ...x, items: applyQr(x.items || [], list, mode === "add" ? "add" : "replace") }));
    setScan(null);
    if (keepPhoto) storePhotos([[area.id, blob]], !!scan.sample);
    // During the new skipper guide the toast would cover the yellow Done button.
    if (scanGuide) return;
    toast.success(mode === "add" ? `${list.length} ${list.length === 1 ? "item" : "items"} added to ${area.name}` : `${area.name} now lists ${list.length} ${list.length === 1 ? "item" : "items"}`);
  };
  const q = query.trim().toLowerCase();
  const isTop = (a) => !a.parent_id || !areas.some((p) => p.id === a.parent_id);
  const tops = areas.filter(isTop);
  const subsOf = (id) => areas.filter((a) => a.parent_id === id && a.id !== id);
  const zones = areaZones(boat, areas);
  // Cupboard names are unique within a zone: two aft cabins can each have a Fire Extinguisher locker.
  const zoneKey = (a) => zones[a.id]?.colour || "";
  const zoneTops = (key, skip) => tops.filter((t) => t.id !== skip && zoneKey(t) === key);
  const hit = (a, all) => {
    const links = linked[a.id] || [];
    if (!q || all || matches(a.name, q)) return { area: a, visible: a.items || [], visibleLinked: links };
    const hits = (a.items || []).filter((i) => matches(i.name, q));
    const linkHits = links.filter((l) => matches(`${l.listName} ${l.text}`, q));
    return hits.length || linkHits.length ? { area: a, visible: hits, visibleLinked: linkHits } : null;
  };
  // Search looks inside folders and boxes too, so a hit shows its zone map, cupboard and sub-area.
  const results = tops.flatMap((a) => {
    const own = hit(a);
    const subs = subsOf(a.id).map((s) => hit(s, !!q && matches(a.name, q))).filter(Boolean);
    if (!own && !subs.length) return [];
    return [{ ...(own || { area: a, visible: [], visibleLinked: [] }), subs }];
  });
  const rows = results.flatMap((r) => [r, ...r.subs]);
  const found = rows.reduce((n, r) => n + (r.visible || []).reduce((m, i) => m + (i.qty || 1), 0) + (r.visibleLinked || []).length, 0);
  const out = rows.reduce((n, r) => n + (r.visible || []).filter((i) => i.removed).length, 0);
  const suggestions = shared.area_defaults.filter((n) => !areas.some((a) => same(a.name, n)));
  const setArea = (id, fn) => onChange((list) => list.map((a) => (a.id === id ? fn(a) : a)));
  const toggleItem = (id, i) => setArea(id, (x) => ({ ...x, items: x.items.map((y) => (y.id === i.id ? { ...y, removed: !y.removed } : y)) }));
  const moveItem = (area, item, edits, targetId) => {
    const dest = areas.find((a) => a.id === targetId);
    const match = (dest.items || []).find((i) => same(i.name, edits.name));
    if (match && match.qty + edits.qty > 9999) return `That would put more than 9999 ${edits.name} in ${dest.name}`;
    const moved = { ...item, ...edits };
    onChange((list) => list.map((a) => {
      if (a.id === area.id) return { ...a, items: a.items.filter((i) => i.id !== item.id) };
      if (a.id !== targetId) return a;
      if (!match) return { ...a, items: [...(a.items || []), moved] };
      return { ...a, items: a.items.map((i) => (i.id === match.id ? { ...i, qty: i.qty + edits.qty, removed: !!(i.removed || item.removed) } : i)) };
    }));
    setDialog(null);
    toast.success(`Moved ${edits.name} to ${dest.name}`);
  };
  const undoToast = (name, undo) => toast(`Deleted "${name.length > 40 ? `${name.slice(0, 40)}…` : name}"`, { duration: 6000, action: { label: "Undo", onClick: undo } });
  const deleteItem = (area, item) => {
    const index = area.items.findIndex((y) => y.id === item.id);
    setArea(area.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== item.id) }));
    undoToast(item.name, () => setArea(area.id, (x) => {
      if (x.items.some((y) => y.id === item.id)) return x;
      const items = [...x.items];
      items.splice(Math.min(index, items.length), 0, item);
      return { ...x, items };
    }));
  };
  // Delete items contained: the cupboard or box stays, empty; a cupboard keeps its folders and boxes.
  const emptyArea = (area) => {
    const items = area.items;
    setArea(area.id, (x) => ({ ...x, items: [] }));
    undoToast(`${items.length} ${items.length === 1 ? "item" : "items"} from ${area.name}`, () => setArea(area.id, (x) => ({ ...x, items: [...items, ...x.items.filter((y) => !items.some((i) => i.id === y.id))] })));
  };
  // Checklist tags point at the area id, so restoring the same area brings its tagged items back too. Its folders and boxes go with it.
  const deleteArea = (area) => {
    const before = areas;
    const gone = new Set([area.id, ...subsOf(area.id).map((s) => s.id)]);
    onChange((list) => list.filter((a) => !gone.has(a.id)));
    undoToast(area.name, () => onChange((list) => {
      if (list.some((a) => a.id === area.id)) return list;
      const kept = before.filter((a) => gone.has(a.id) || list.some((x) => x.id === a.id)).map((a) => list.find((x) => x.id === a.id) || a);
      return [...kept, ...list.filter((x) => !before.some((b) => b.id === x.id))];
    }));
  };
  const [subPic, setSubPic] = useState(null);
  const addSub = (name) => {
    const parent = dialog.area;
    if (!name) return "Please enter a name, e.g. Red folder";
    if (subsOf(parent.id).some((s) => same(s.name, name))) return `${name} is already in ${parent.name}`;
    const sub = { id: newId(), name, items: [], parent_id: parent.id };
    onChange((list) => [...list, sub]);
    setDialog(null);
    // A photo picked here is Magic Scanned straight away, and kept with the box or folder if the skipper ticks Store.
    if (subPic) { shrink(subPic, 1600).then((b) => runScan(sub, [b], false)).catch(() => toast.error("That file doesn't look like a photo")); setSubPic(null); }
    toast.success(`${name} added to ${parent.name}.${subPic ? " Magic Scanning its photo..." : " Open it to Magic Scan its contents."}`);
    return true;
  };
  const mergeInto = (targetId) => {
    const { area } = dialog;
    const target = areas.find((a) => a.id === targetId);
    if (subsOf(targetId).some((s) => same(s.name, area.name))) { toast.error(`${target.name} already has ${area.name}`); return; }
    setArea(area.id, (a) => ({ ...a, parent_id: targetId }));
    setDialog(null);
    toast.success(`${area.name} is now inside ${target.name}`);
  };
  const takeOut = (sub) => {
    const parent = areas.find((a) => a.id === sub.parent_id);
    const pz = parent && zones[parent.id];
    if (zoneTops(pz ? pz.colour : "").some((t) => same(t.name, sub.name))) { toast.error(`There's already a cupboard called ${sub.name}${pz ? ` in ${pz.map}` : ""}. Rename it first.`); return; }
    setArea(sub.id, ({ parent_id: _p, ...a }) => (pz && !a.zone ? { ...a, zone: { label: pz.map, colour: pz.colour } } : a));
    toast.success(`${sub.name} taken out of ${parent?.name || "its cupboard"}`);
  };
  const startMove = (a) => {
    if (areas.length < 2) { toast.warning("You can only move items to new cupboards when there is more than one cupboard."); return; }
    if (!(a.items || []).length && !(linked[a.id] || []).length) { toast.message(`${a.name} has nothing to move yet`); return; }
    setDialog({ type: "move", area: a });
  };
  const finishMove = (plan, count) => {
    const { area } = dialog;
    if (onMoveItems(plan) === false) return;
    setDialog(null);
    toast.success(`Moved ${count} ${count === 1 ? "item" : "items"} from ${area.name}`);
  };

  const addArea = (name, extra = {}) => {
    if (!name) return "Please enter a cupboard or locker name";
    if (zoneTops(extra.zone?.colour || "").some((a) => same(a.name, name))) return `${name} is already ${extra.zone ? `in ${extra.zone.label}` : "on your list"}`;
    const id = newId();
    setFresh(id);
    onChange((list) => [...list, { id, name, items: [], ...extra }]);
    return true;
  };
  // Crew can change Food (F) and Drink (D) cupboards, and the folders and boxes inside them.
  const fdTop = new Set(tops.filter((a) => a.food || a.drinks).map((a) => a.id));
  const crewCan = (a) => crewFood && (fdTop.has(a.id) || fdTop.has(a.parent_id));
  const locked = (a) => readOnly && !crewCan(a);
  const flag = (a, key, on, off) => () => {
    const next = { ...a, [key]: !a[key] };
    if (readOnly && !next.food && !next.drinks) { toast.error(`${a.name} must stay a Food or Drinks area. Ask the skipper to change it.`); return; }
    setArea(a.id, (x) => ({ ...x, [key]: !x[key] }));
    toast.success(a[key] ? off : on);
  };
  const addSuggested = (names) => onChange((list) => [...list, ...names.map((name) => ({ id: newId(), name, items: [] }))]);
  const addAreasNamed = (names) => {
    const ids = Object.fromEntries(names.map((n) => [n, newId()]));
    onChange((list) => [...list, ...names.filter((n) => !list.some((a) => same(a.name, n))).map((name) => ({ id: ids[name], name, items: [] }))]);
    return ids;
  };
  // Magically Place Colours found these zones, or an empty zone asked: give each its usual cupboards (Galley: Fridge, Pantry...), never doubling one up.
  const addZoneDefaults = (swatches) => {
    const { count } = withZoneDefaults(swatches, areas, areaZones(boat, areas));
    if (count) onChange((list) => withZoneDefaults(swatches, list, areaZones(boat, list)).areas);
    return count;
  };
  const addUsual = (z) => {
    const n = addZoneDefaults([z]);
    if (n) toast.success(`${n} usual ${n === 1 ? "cupboard" : "cupboards"} added to ${z.label}. Rename or remove any you don't have.`);
  };
  const [focus, setFocus] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const pinFor = {};
  (boat?.zone_maps || []).forEach((m) => (m.pins || []).forEach((p) => { if (p.area_id && !pinFor[p.area_id]) pinFor[p.area_id] = { mapId: m.id, pinId: p.id }; }));
  const openArea = (id) => {
    setQuery("");
    // Unfolds the zone group the cupboard (or its parent cupboard) sits in, or there's nothing to scroll to.
    const top = areas.find((a) => a.id === id)?.parent_id || id;
    const g = rainbowGroups(areas.filter((a) => !a.parent_id).map((a) => ({ area: a })), zones).find((x) => x.rows.some((r) => r.area.id === top));
    if (g) setFoldList(allZoneKeys().filter((k) => k !== (g.key || "none")));
    setFocus({ id, at: Date.now() });
    // Waits for a closing dialog (e.g. the Crew Walkthrough) to hand focus back first, or the page jumps back up.
    setTimeout(() => document.querySelector(`[data-testid="inventory-area-${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
  };
  const [batchOpen, setBatchOpen] = useState(false);
  const [zone, setZone] = useState(null);
  const [batchZone, setBatchZone] = useState(null);
  const [zonePrompt, setZonePrompt] = useState(false);
  const [batchWalk, setBatchWalk] = useState(false);
  const boatZoneList = boat && !boat.owner_id && !readOnly ? boatZones(boat) : [];
  // From Search Boat Inventory: open the result's zone window with its cupboard open and the item highlighted (skippers; else just scroll to it).
  useEffect(() => {
    if (!searchFocus) return;
    const a = areas.find((x) => x.id === searchFocus.areaId);
    const top = a?.parent_id && a.parent_id !== a.id ? a.parent_id : searchFocus.areaId;
    const z = zones[top];
    if (!a || !z || readOnly || !boat || boat.owner_id) { openArea(searchFocus.areaId); onSearchDone?.(); return; }
    setZone(boatZoneList.find((x) => x.colour === z.colour) || { label: z.map, colour: z.colour });
    setFocus({ id: searchFocus.areaId, at: Date.now() });
    const tid = searchFocus.itemId ? `inventory-item-${searchFocus.itemId}` : `inventory-area-${searchFocus.areaId}`;
    setTimeout(() => document.querySelector(`[role="dialog"] [data-testid="${tid}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 700);
  }, [searchFocus?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  // The Batch Magic Scan zones: the Zone Map's, plus any a cupboard was filed under (e.g. a Galley made by Batch Magic Scan).
  const promptZones = boat && !boat.owner_id && !readOnly
    ? [...boatZoneList, ...areas.filter((a) => !a.parent_id && a.zone && ZONE_COLOURS[a.zone.colour]).map((a) => ({ label: a.zone.label, colour: a.zone.colour }))]
      .filter((z, i, all) => all.findIndex((x) => String(x.label).trim().toLowerCase() === String(z.label).trim().toLowerCase()) === i)
    : [];
  const cupZonesOn = useFeature("cupboards_by_zone");
  const zoneBatch = () => {
    if (!online) { toast.error("Batch Magic Scan needs a signal"); return; }
    // Came from the yellow Batch Magic Scan A Zone button: the Walk me through tick glows next.
    if (batchGlow) { setBatchGlow(false); setOptInGlow(true); }
    setZonePrompt(true);
  };
  const pickZones = boat ? boatZones(boat) : [];
  // Delete Zone: its photos and schematic spots go; its cupboards stay with their items, with no zone.
  const sameZone = (z) => (sw) => String(sw.label || sw.colour).trim().toLowerCase() === String(z.label).trim().toLowerCase();
  const zoneSummary = (z) => {
    const cups = zoneTops(z.colour);
    const subs = cups.flatMap((c) => subsOf(c.id));
    return { cupboards: cups.length, boxes: subs.length, items: [...cups, ...subs].reduce((n, a) => n + (a.items || []).length, 0), photos: zonePhotos(boat, z).length,
      spots: (boat?.zone_maps || []).filter((m) => m.kind === "overview").reduce((n, m) => n + (m.swatches || []).filter(sameZone(z)).length, 0) };
  };
  const deleteZone = async (z) => {
    if (!online) { toast.error("Deleting a zone needs a signal"); return false; }
    const cups = new Set(zoneTops(z.colour).map((c) => c.id));
    let maps = boat.zone_maps || [];
    try {
      for (const m of zonePhotos(boat, z)) maps = (await api.delete(`/boats/${boat.boat_id}/zone-maps/${m.id}`)).data.zone_maps;
      for (const m of maps.filter((x) => x.kind === "overview" && (x.swatches || []).some(sameZone(z)))) {
        maps = (await api.put(`/boats/${boat.boat_id}/zone-maps/${m.id}/swatches`, { swatches: m.swatches.filter((sw) => !sameZone(z)(sw)) })).data.zone_maps;
      }
    } catch (err) { toast.error(apiError(err, "Couldn't delete the zone")); onBoatMaps(maps); return false; }
    onBoatMaps(maps);
    onChange((list) => list.map((a) => { if (!cups.has(a.id) || !a.zone) return a; const { zone: _z, ...rest } = a; return rest; }));
    setZone(null);
    toast.success(`${z.label} zone deleted. Its cupboards are still on your list.`);
    return true;
  };
  const zoneCounts = {};
  tops.forEach((a) => { const z = zones[a.id]; if (z) zoneCounts[z.colour] = (zoneCounts[z.colour] || 0) + 1; });
  useEffect(() => {
    if (!batchRequest) return;
    onBatchHandled();
    if (!boat || boat.owner_id || readOnly) return;
    if (!boatZoneList.length) { setBatchOpen(true); return; }
    const z = batchRequest.zone && boatZoneList.find((x) => x.label === batchRequest.zone.label);
    if (z) scanZone(z); else setZonePrompt(true);
  }, [batchRequest]); // eslint-disable-line react-hooks/exhaustive-deps
  const openBatch = () => (online ? setBatchOpen(true) : toast.error("Batch Magic Scan needs a signal"));
  const scanZone = (z) => {
    if (!online) { toast.error("Batch Magic Scan needs a signal"); return; }
    setZone(null); setBatchZone(z); setBatchOpen(true);
  };
  const closeBatch = () => { setBatchOpen(false); setBatchZone(null); setBatchWalk(false); };
  const quickAdd = (z) => (name, where) => {
    const dup = zoneTops(z.colour).find((a) => same(a.name, name));
    if (dup) return `${dup.name} is already in ${z.label}`;
    const id = newId();
    onChange((list) => [...list, { id, name, items: [], zone: { label: z.label, colour: z.colour }, ...(where ? { where } : {}) }]);
    return { id };
  };
  // Done on quick-add: fold every other zone and open the first new cupboard.
  // First cupboard coaching: shown once per boat; deleting every cupboard brings it back.
  const coachKey = `mbp_cupboard_coach:${boat?.key || boat?.boat_id || "local"}`;
  const [zoneCoach, setZoneCoach] = useState(false);
  const [coach, setCoach] = useState(null);
  useEffect(() => { setZoneCoach(!!zone && !readOnly && !areas.length && localStorage.getItem(coachKey) !== "1"); }, [zone]); // eslint-disable-line react-hooks/exhaustive-deps
  const hadAreas = useRef(areas.length > 0);
  useEffect(() => {
    if (areas.length) hadAreas.current = true;
    else if (hadAreas.current) { hadAreas.current = false; localStorage.removeItem(coachKey); }
  }, [areas.length, coachKey]);
  const quickDone = (z, firstId) => {
    setZone(null);
    if (firstId && zoneCoach) { localStorage.setItem(coachKey, "1"); setCoach({ id: firstId, scan: !areas.some((a) => areaPhotos(a).length), sub: !areas.some((a) => a.parent_id) }); }
    if (!firstId) return;
    setFoldList([...new Set([...groupKeys, ...pickZones.map((x) => x.colour), "none"])].filter((k) => k !== z.colour));
    setFresh(firstId);
    openArea(firstId);
  };
  const { user } = useAuth();
  // After the sample Cutlery Drawer scan: carry on to the Batch Magic Scan walkthrough (yellow note, then the Batch button, then its Walk me through tick).
  const batchKey = `mbp_batch_hint:${user.user_id}`;
  const [batchHint, setBatchHint] = useState(() => localStorage.getItem(batchKey) === "1");
  const [batchGlow, setBatchGlow] = useState(false);
  const [optInGlow, setOptInGlow] = useState(false);
  const showBatchHint = batchHint && !readOnly && !!boat && !boat.owner_id && !zone && !["review", "save", "done"].includes(findStage)
    && !(findStage === "search" && findWords(areas).length > 0);
  const continueBatch = () => {
    localStorage.removeItem(batchKey); setBatchHint(false); setBatchGlow(true);
    setTimeout(() => document.querySelector('[data-testid="inventory-batch-zone-btn"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
  };
  // Yellow help in the first zone window this person ever opens, and in the Galley every time while it has no Galley photo and no cupboard photos;
  // in the Galley its Cutlery Drawer is made ready for a first Magic Scan.
  const helpKey = `mbp_zone_help:${user.user_id}`;
  const [zoneHelp, setZoneHelp] = useState(null);
  useEffect(() => {
    if (!zone) { setZoneHelp(null); return; }
    // Opened from a Search Boat Inventory result: the found cupboard opens, not the first-time help.
    if (readOnly || !boat || boat.owner_id || searchFocus) return;
    const galley = same(zone.label || "", "Galley");
    const inZone = (a) => zoneKey(a) === zone.colour || zoneKey(areas.find((p) => p.id === a.parent_id) || {}) === zone.colour;
    const bare = galley && (zone.tour || (!zonePhotos(boat, zone).length && !areas.some((a) => areaPhotos(a).length && inZone(a))));
    if (!bare && localStorage.getItem(helpKey)) return;
    localStorage.setItem(helpKey, "1");
    if (!galley) { setZoneHelp({ kind: "other" }); return; }
    const cut = (a) => !a.parent_id && same(a.name, "Cutlery Drawer");
    const have = zoneTops(zone.colour).find(cut) || areas.find((a) => cut(a) && !zoneKey(a));
    const place = { label: zone.label, colour: zone.colour };
    if (have && !zoneKey(have)) setArea(have.id, (x) => ({ ...x, zone: place }));
    const id = have?.id || newId();
    if (!have) onChange((list) => [...list, { id, name: "Cutlery Drawer", items: [], zone: place }]);
    setZoneHelp({ kind: "galley", id, made: !have });
    setFocus({ id, at: Date.now() });
  }, [zone]); // eslint-disable-line react-hooks/exhaustive-deps
  const helpArea = () => areas.find((a) => a.id === zoneHelp?.id);
  // Sample scan saved: its cupboard and items glow yellow in the Galley window until Done.
  const findCupboard = zone && findStage === "done" && zoneHelp?.kind === "galley" ? helpArea() : null;
  const sampleScan = async () => {
    const a = helpArea();
    if (!a) return;
    findTo("review");
    try { runScan(a, [await fetch(SAMPLE_CUTLERY).then((r) => { if (!r.ok) throw new Error(); return r.blob(); })], false, true); }
    catch { toast.error("Couldn't load the sample image, please try again"); }
  };
  // The sample scan saved: once its zone window closes, the guide moves on to Search.
  useEffect(() => { if (findStage === "done" && !zone) findTo("search"); }, [findStage, zone]); // eslint-disable-line react-hooks/exhaustive-deps
  // From Welcome: the Galley zone window (the Galley made like Batch Magic Scan's if the boat has none) with its yellow Cutlery Drawer help.
  const tourRef = useRef(null);
  tourRef.current = () => {
    sessionStorage.removeItem(GALLEY_TOUR);
    if (readOnly || !boat || boat.owner_id) return;
    const z = promptZones.find((x) => same(x.label, "Galley")) || GALLEY;
    setZone({ label: z.label, colour: z.colour, tour: true });
  };
  useEffect(() => {
    if (loaded && sessionStorage.getItem(GALLEY_TOUR)) tourRef.current();
    const go = () => tourRef.current();
    window.addEventListener(GALLEY_TOUR, go);
    return () => window.removeEventListener(GALLEY_TOUR, go);
  }, [loaded, boat?.key]);
  const [qrArea, setQrArea] = useState(null);
  useEffect(() => {
    const qr = pendingQr();
    if (!loaded || !qr || !boat || qrBoatKey(qr, user.user_id) !== boat.key) return;
    const a = areas.find((x) => String(x.id) === qr.area);
    clearQr();
    if (!a) { toast.error("That QR card's cupboard isn't on this boat any more"); return; }
    if (locked(a)) { toast.error(`Only the skipper can change ${a.name}`); return; }
    setQrArea(a);
    openArea(a.parent_id || a.id);
  }, [boat?.key, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveQr = (list, mode) => setArea(qrArea.id, (x) => ({ ...x, items: applyQr(x.items, list, mode) }));
  // null (never chosen on this phone): every zone starts folded.
  const [folds, setFolds] = useState(() => { try { return JSON.parse(localStorage.getItem(`mbp_zone_folds_${boat?.key}`)); } catch { return null; } });
  const setFoldList = (next) => { localStorage.setItem(`mbp_zone_folds_${boat?.key}`, JSON.stringify(next)); setFolds(next); };
  const isFolded = (k) => !folds || folds.includes(k);
  const allZoneKeys = () => [...new Set([...groupKeys, ...Object.values(zones).map((z) => z.colour), "none"])];
  // Opening a zone folds every other zone.
  const toggleFold = (k) => setFoldList(isFolded(k) ? allZoneKeys().filter((x) => x !== k) : [...folds, k]);
  const applyBatch = (list) => {
    const walked = batchWalk && isGalley(batchZone);
    const toItems = (items) => items.map((i) => ({ id: newId(), name: i.name, qty: i.qty }));
    const tag = batchZone ? { zone: { label: batchZone.label, colour: batchZone.colour } } : {};
    const pool = batchZone ? zoneTops(batchZone.colour) : tops;
    const ids = list.map(({ name }) => pool.find((a) => same(a.name, name))?.id || newId());
    onChange((cur) => {
      const next = [...cur];
      list.forEach(({ name, items, mode, where }, n) => {
        const at = next.findIndex((a) => a.id === ids[n]);
        const place = where ? { where } : {};
        if (at >= 0) next[at] = { ...next[at], ...tag, ...place, items: mode === "add" ? applyQr(next[at].items || [], items, "add") : toItems(items) };
        else next.push({ id: ids[n], name, ...tag, ...place, items: toItems(items) });
      });
      return next;
    });
    storePhotos(list.map((a, n) => [ids[n], a.photo]).filter(([, b]) => b));
    closeBatch();
    const count = list.reduce((n, a) => n + a.items.length, 0);
    const old = list.filter((a) => pool.some((x) => same(x.name, a.name)));
    const wasEmpty = (a) => !(pool.find((x) => same(x.name, a.name)).items || []).length;
    const filled = old.filter(wasEmpty).length;
    const merged = old.filter((a) => !wasEmpty(a) && a.mode === "add").length;
    const replaced = old.length - merged - filled;
    const added = list.length - old.length;
    const parts = [added && `${added} ${added === 1 ? "cupboard" : "cupboards"} added`, filled && `${filled} filled`, merged && `${merged} added to`, replaced && `${replaced} replaced`].filter(Boolean).join(", ");
    toast.success(`${parts} with ${count} ${count === 1 ? "item" : "items"}`);
    if (walked) onTourDone?.();
  };
  const renameArea = (name, where, comment, photos) => {
    const { area } = dialog;
    if (!name) return "Please enter a name";
    const scope = area.parent_id ? subsOf(area.parent_id) : zoneTops(zoneKey(area));
    if (scope.some((a) => a.id !== area.id && same(a.name, name))) return `${name} is already ${!area.parent_id && zones[area.id] ? `in ${zones[area.id].map}` : "on your list"}`;
    setArea(area.id, ({ where: _w, comment: _c, ...a }) => withPhotos({ ...a, name, ...(where ? { where } : {}), ...(comment ? { comment } : {}) }, photos || []));
    setDialog(null);
    return true;
  };
  const addItem = (area) => ({ name, qty }) => {
    if ((area.items || []).some((i) => same(i.name, name))) return `${name} is already in ${area.name}`;
    setArea(area.id, (a) => ({ ...a, items: [...(a.items || []), { id: newId(), name, qty }] }));
    return true;
  };
  const saveItem = ({ name, qty, target }) => {
    const { area, item } = dialog;
    if (target && target !== area.id) return moveItem(area, item, { name, qty }, target);
    if (area.items.some((i) => i.id !== item.id && same(i.name, name))) return `${name} is already in ${area.name}`;
    setArea(area.id, (a) => ({ ...a, items: a.items.map((i) => (i.id === item.id ? { ...i, name, qty } : i)) }));
    setDialog(null);
    return true;
  };
  const publish = async () => {
    if (!online) { toast.error("You need a signal to publish suggestions"); return; }
    try {
      const { data } = await api.put("/admin/inventory/area-defaults", { names: areas.map((a) => a.name) }, { timeout: 10000 });
      onSharedChange({ area_defaults: data.area_defaults });
      toast.success(`${data.area_defaults.length} cupboard names published as suggestions`);
    } catch (e) { toast.error(apiError(e, "Couldn't publish right now")); }
  };

  const labelled = areas.map((a) => (isTop(a) ? a : { ...a, name: `${areas.find((p) => p.id === a.parent_id).name} › ${a.name}` }));
  const groups = rainbowGroups(results, zones);
  const groupKeys = groups.map((g) => g.key || "none");
  const coloured = Object.keys(zones).length > 0;
  const [expand, setExpand] = useState({});
  const [groupOpen, setGroupOpen] = useState({});
  const expandGroup = (k, g) => {
    const open = !groupOpen[k];
    const at = Date.now();
    setExpand((e) => ({ ...e, ...Object.fromEntries(g.rows.map((r) => [r.area.id, { open, at }])) }));
    setGroupOpen((o) => ({ ...o, [k]: open }));
  };
  const renderArea = ({ area: a, visible, visibleLinked, subs = [] }, parent) => {
    const kids = parent ? [] : subsOf(a.id);
    const pin = pinFor[a.id] || (parent && pinFor[parent.id]);
    const ro = locked(a);
    const crewSub = readOnly && !!parent;
    return (
      <InventoryArea key={a.id} area={a} sub={!!parent} expand={parent ? undefined : expand[a.id]} colour={zones[a.id]?.hex || (coloured ? "var(--line)" : undefined)} subCount={kids.length} subItems={kids.reduce((n, k) => n + (k.items || []).length + (linked[k.id] || []).length, 0)} readOnly={ro} onAdd={addItem(a)} query={q} visible={visible}
        path={q ? [zones[a.id]?.map, parent?.name].filter(Boolean).join(" › ") : ""}
        linked={linked[a.id]} visibleLinked={visibleLinked} onToggleLinked={onToggleLinked}
        onScan={boat && !boat.owner_id ? startScan(a) : undefined} onScanPhotos={boat && !boat.owner_id && areaPhotos(a).length ? () => scanStored(a) : undefined} scanning={scanning === a.id} defaultOpen={!parent && fresh === a.id} coach={coach?.id === a.id ? coach : null}
        focusAt={focus && (focus.id === a.id || kids.some((k) => k.id === focus.id)) ? focus.at : 0} hiItem={zone && searchFocus ? searchFocus.itemId : null} findHi={!parent && findCupboard?.id === a.id}
        onShowOnMap={pin ? () => setMapFocus({ ...pin, at: Date.now() }) : undefined}
        onToggle={(i) => toggleItem(a.id, i)}
        onEditItem={(i) => setDialog({ type: "item", area: a, item: i })}
        onDeleteItem={(i) => setDialog({ type: "deleteItem", area: a, item: i })}
        onRename={() => setDialog({ type: "rename", area: a })} onDelete={() => setDialog({ type: "delete", area: a })}
        photoButton={boat ? <CupboardPhotoButton boat={boat} area={a} subs={kids} placeholder={!ro} locked={locked} onToggle={toggleItem} onEdit={(x, i) => setDialog({ type: "item", area: x, item: i })} /> : null}
        onToggleFood={crewSub ? undefined : flag(a, "food", `${a.name} is now a Food area. Its items count as stock for the MPA.`, `${a.name} is no longer a Food area`)}
        onToggleDrinks={crewSub ? undefined : flag(a, "drinks", `${a.name} is now a Drinks area for the Magic Bartender.`, `${a.name} is no longer a Drinks area`)}
        zoneButton={parent || !boat ? null : <AreaZoneButton area={a} zone={zones[a.id]} zones={pickZones} boatId={boat.key || boat.boat_id} glow={coloured && !ro && !zones[a.id]} onPick={(z) => {
          if (zoneTops(z.colour, a.id).some((t) => same(t.name, a.name))) { toast.error(`${z.label} already has a ${a.name}. Rename one of them first.`); return; }
          setArea(a.id, (x) => ({ ...x, zone: { label: z.label, colour: z.colour } })); toast.success(`${a.name} is now in ${z.label} – ${z.colour}`);
        }} />}>
        {!parent && subs.length > 0 && <ul className="flex flex-col border-t border-[var(--line)] pt-2" data-testid={`inventory-subs-${a.id}`}>{subs.map((s) => renderArea(s, a))}</ul>}
        {!readOnly && !q && <SubAreaTools area={a} sub={!!parent} parentName={parent?.name} canMerge={!kids.length && tops.length > 1}
          onAddSub={() => setDialog({ type: "sub", area: a })} onMerge={() => setDialog({ type: "merge", area: a })} onTakeOut={() => takeOut(a)} coach={coach?.id === a.id && coach.sub} />}
      </InventoryArea>
    );
  };

  return (
    <section className="flex flex-col gap-3" data-testid="inventory-list">
      {showBatchHint && (
        <div className={`${GUIDE_BOX} flex flex-col gap-2`} data-testid="inventory-batch-hint">
          <p>Continue the Boat Inventory Walkthrough with a Walkthrough of Batch Magic Scan, see &quot;Batch Magic Scan A Zone&quot; button below.</p>
          <button type="button" className="btn-solid h-10 self-start px-6" onClick={continueBatch} data-testid="inventory-batch-hint-continue-btn">Continue</button>
        </div>
      )}
      <ZoneMap version={shared.zone_map_v} admin={admin} online={online} onChanged={(v) => onSharedChange({ zone_map_v: v })}
        boat={boat} details={details} canEdit={!readOnly} onBoatMaps={onBoatMaps} onWalkStars={onWalkStars} areas={areas} onOpenArea={openArea} onAddAreas={addAreasNamed} onZoneDefaults={addZoneDefaults} focusPin={mapFocus} onSignOff={onSignOff} onZone={boat && !boat.owner_id ? setZone : undefined} />
      {!readOnly && suggestions.length > 0 && (
        <button type="button" className="btn-ghost h-12 justify-center" onClick={() => setDialog({ type: "suggest" })} data-testid="inventory-suggest-btn">
          <Lightbulb className="h-4 w-4" /> Add from suggested cupboards ({suggestions.length})
        </button>
      )}
      {areas.length > 0 && (
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-2 rounded-lg border-[1.5px] border-[var(--navy)] bg-white px-3" data-testid="inventory-search">
            <Search className="h-5 w-5 shrink-0 text-[var(--navy)]" />
            <input type="text" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an item, e.g. impeller" aria-label="Search inventory"
              className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none" data-testid="inventory-search-input" />
            {query && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQuery("")} data-testid="inventory-search-clear"><X className="h-5 w-5" /></button>}
          </label>
          {q && <p className="text-sm font-semibold text-[var(--muted)]" data-testid="inventory-search-summary">
            {results.length ? `${found} found in ${results.length} ${results.length === 1 ? "cupboard" : "cupboards"}${out ? ` · ${out} removed for now` : ""}` : `Nothing matches "${query.trim()}"`}</p>}
        </div>
      )}
      {readOnly ? <>
        {areas.length === 0 && <p className="rounded-lg border-[1.5px] border-dashed border-[var(--line)] bg-white p-4 text-sm text-[var(--muted)]" data-testid="inventory-empty">The skipper hasn't added any cupboards yet.</p>}
        {crewFood && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900" data-testid="inventory-crew-fd-note">You can add, change and remove the Food (F) and Drink (D) cupboards. The skipper looks after the rest.</p>}
      </> : (
        <InventoryInstructions online={online} tools={coloured && !q && groups.length > 0 && (
          <div className="flex shrink-0 items-stretch gap-2" data-testid="inventory-zone-fold-tools">
            {/* Narrow phones drop "cupboards" so all three buttons fit on one line. */}
            <button type="button" className="btn-ghost h-10 !min-h-0 gap-1.5 px-3 text-[13px]" onClick={() => setFoldList([])} data-testid="inventory-expand-cupboards-btn"><ChevronsUpDown className="h-4 w-4 shrink-0" />Expand<span className="hidden min-[460px]:inline"> cupboards</span></button>
            <button type="button" className="btn-ghost h-10 !min-h-0 gap-1.5 px-3 text-[13px]" onClick={() => setFoldList(allZoneKeys())} data-testid="inventory-collapse-cupboards-btn"><ChevronsDownUp className="h-4 w-4 shrink-0" />Collapse<span className="hidden min-[460px]:inline"> cupboards</span></button>
          </div>
        )} />
      )}
      <ul className="flex flex-col gap-2" data-testid="inventory-areas">
        {groups.map((g) => {
          const k = g.key || "none";
          const shut = !q && coloured && isFolded(k);
          const editZone = boatZoneList.find((z) => z.colour === k);
          return [
            coloured && (
              <li key={`group-${k}`} className="flex items-center gap-1" data-testid={`inventory-colour-group-${k.toLowerCase()}`}>
                <button type="button" onClick={() => toggleFold(k)} aria-expanded={!shut} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 pt-1 text-left text-xs font-extrabold uppercase tracking-wide text-[var(--navy)]" data-testid={`inventory-colour-group-${k.toLowerCase()}-toggle`}>
                  <ChevronDown className={`h-4 w-4 shrink-0 [transition:transform_.15s] ${shut ? "-rotate-90" : ""}`} />
                  <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-black/20" style={{ backgroundColor: g.zone ? g.zone.hex : "transparent" }} />
                  <span className="min-w-0" data-testid={`inventory-colour-group-${k.toLowerCase()}-label`}>{g.zone ? g.zone.map : "Not on a zone map"} - {g.rows.length}</span>
                </button>
                {g.zone && boat && <ZonePhotosButton boat={boat} zone={{ label: g.zone.map, colour: g.zone.colour }} testId={`inventory-colour-group-${k.toLowerCase()}-photos`} />}
              </li>
            ),
            coloured && !shut && (g.rows.length > 0 || editZone) && (
              <li key={`group-tools-${k}`} className="-mt-1 flex flex-wrap gap-2" data-testid={`inventory-colour-group-${k.toLowerCase()}-tools`}>
                {g.rows.length > 0 && (
                  <button type="button" onClick={() => expandGroup(k, g)} className="btn-ghost h-8 shrink-0 gap-1 px-2 text-[11px]" aria-label={groupOpen[k] ? "Collapse all cupboards" : "Expand all cupboards"}
                    data-testid={`inventory-colour-group-${k.toLowerCase()}-expand-btn`}>
                    <ChevronsUpDown className="h-3.5 w-3.5" /> {groupOpen[k] ? "Collapse all" : "Expand all"}
                  </button>
                )}
                {/* Same window as tapping this zone's colour on the zone map: add and Magic Scan its cupboards. */}
                {editZone && (
                  <button type="button" onClick={() => setZone(editZone)} className="btn-ghost h-8 shrink-0 gap-1 px-2 text-[11px]" data-testid={`inventory-colour-group-${k.toLowerCase()}-edit-zone-btn`}>
                    <Pencil className="h-3.5 w-3.5" /> Edit zone...
                  </button>
                )}
                {k === "none" && !readOnly && g.rows.length > 0 && (
                  <p className="w-full rounded-lg border-2 border-amber-400 bg-yellow-100 px-3 py-2 text-sm font-bold text-[var(--navy)]" data-testid="inventory-no-zone-hint">
                    Click the set zone icon on a cupboard (highlighted) to assign the cupboard a zone
                  </p>
                )}
              </li>
            ),
            ...(shut ? [] : g.rows.map((r) => renderArea(r))),
          ];
        })}
      </ul>
      {qrArea && <QrScanDialog area={qrArea} zone={zones[qrArea.id] || zones[qrArea.parent_id]} boat={boat} crew={readOnly} online={online} onSave={saveQr} onClose={() => setQrArea(null)} onSyncStores={onSyncStores} />}
      {!q && user.show_print_cards && <FolderCardsButton areas={areas} zones={zones} vessel={vessel} online={online} boat={boat} ownerId={user.user_id} />}
      {readOnly && crewFood && !q && <AddArea onAdd={(name) => addArea(name, { food: true })} placeholder="Add a Food area, e.g. Fridge or Dry Foods Store" />}
      {!readOnly && !q && (boatZoneList.length
        ? (cupZonesOn
          ? <ZonePicker zones={boatZoneList} counts={zoneCounts} onPick={setZone}><AddArea onAdd={addArea} onBatch={zoneBatch} batchHelp={batchHelp} batchGlow={batchGlow} /></ZonePicker>
          : <AddArea onAdd={addArea} onBatch={zoneBatch} batchHelp={batchHelp} batchGlow={batchGlow} />)
        : <AddArea onAdd={addArea} onBatch={boat && !boat.owner_id ? zoneBatch : undefined} batchHelp={batchHelp} batchGlow={batchGlow} />)}
      <BatchZonePrompt open={zonePrompt} zones={promptZones} counts={zoneCounts} glowOptIn={optInGlow} onClose={() => { setZonePrompt(false); setOptInGlow(false); }}
        onZone={(z, walk) => {
          setZonePrompt(false);
          const { fresh, ...pick } = z;
          // A new Galley, or the walkthrough's Galley with nothing in it yet, gets its usual cupboards (Cutlery Drawer, Pantry...).
          if (online && (fresh || (walk && !zoneTops(pick.colour).length))) onChange((list) => withZoneDefaults([pick], list).areas);
          setBatchWalk(!!walk);
          scanZone(pick);
        }} onWholeBoat={() => { setZonePrompt(false); openBatch(); }} />
      {batchOpen && <BatchScanDialog open boatId={boat.boat_id} areas={areas} zone={batchZone} boat={boat} walk={batchWalk} onClose={closeBatch} onConfirm={applyBatch} />}
      <ZoneDialog zone={zone} boat={boat} online={online} areaCount={zone ? zoneCounts[zone.colour] || 0 : 0} onMaps={onBoatMaps}
        onDeleteZone={!readOnly && boat && !boat.owner_id ? deleteZone : undefined} deleteSummary={zone ? zoneSummary(zone) : null}
        rows={zone ? zoneTops(zone.colour).map((a) => ({ ...hit(a, true), subs: subsOf(a.id).map((x) => hit(x, true)) })) : []} renderArea={(r) => renderArea(r)} onScan={scanZone} onClose={() => { setZone(null); if (searchFocus) onSearchDone?.(); }}
        onReturn={zone && searchFocus ? () => { setZone(null); onSearchReturn?.(); } : undefined}
        onQuickAdd={zone ? quickAdd(zone) : undefined} onQuickDone={(firstId) => quickDone(zone, firstId)} coach={zoneCoach} onUsual={readOnly ? undefined : addUsual}
        firstHelp={zoneHelp} helpScanning={!!zoneHelp && scanning === zoneHelp.id} onSampleScan={sampleScan} onOwnScan={(e) => { const a = helpArea(); if (a) startScan(a)(e); }}
        findDone={findCupboard ? findCupboard.name : ""} />
      {admin && !readOnly && areas.length > 0 && (
        <button type="button" className="btn-ghost h-11 justify-center text-sm" onClick={publish} data-testid="inventory-publish-defaults-btn">
          <UploadCloud className="h-4 w-4" /> Publish these cupboard names as suggestions for every skipper
        </button>
      )}
      <SuggestAreasDialog open={dialog?.type === "suggest"} names={suggestions} onClose={() => setDialog(null)} onConfirm={(names) => { addSuggested(names); setDialog(null); }} />
      <AreaEditDialog area={dialog?.type === "rename" ? dialog.area : null} zoneName={dialog?.type === "rename" ? zones[dialog.area.id]?.map : ""} onSave={renameArea} onClose={() => setDialog(null)}
        boat={boat} online={online} onMove={readOnly || dialog?.type !== "rename" ? undefined : () => startMove(dialog.area)} />
      <TextDialog open={dialog?.type === "sub"} title={dialog?.type === "sub" ? `Add a folder or box to ${dialog.area.name}` : ""} confirmLabel="Add" testId="inventory-sub"
        description="Take the folder or box out, empty it, then Magic Scan a photo of its contents. You can keep the photo with the folder or box."
        placeholder="e.g. Red folder" initial="" onConfirm={dialog?.type === "sub" ? addSub : () => true} onClose={() => { setDialog(null); setSubPic(null); }}>
        {boat && !boat.owner_id && (
          <label className="btn-ghost h-11 cursor-pointer justify-center gap-2 px-3 text-sm" data-testid="inventory-sub-scan-label">
            <Sparkles className="h-4 w-4" /> {subPic ? `Photo picked: ${subPic.name}` : "Add a photo to Magic Scan it (optional)"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { setSubPic(e.target.files?.[0] || null); e.target.value = ""; }} data-testid="inventory-sub-scan-input" />
          </label>
        )}
      </TextDialog>
      <MergeAreaDialog area={dialog?.type === "merge" ? dialog.area : null} onMerge={mergeInto} onClose={() => setDialog(null)} zones={zones}
        parents={dialog?.type === "merge" ? tops.filter((t) => t.id !== dialog.area.id) : []} />
      <InventoryItemDialog open={dialog?.type === "item"} item={dialog?.item} areaId={dialog?.area?.id} areas={readOnly ? labelled.filter(crewCan) : labelled} zones={zones} onConfirm={saveItem} onClose={() => setDialog(null)} />
      <ConfirmDelete item={dialog?.type === "deleteItem" ? dialog.item : null} testId="inventory-item-delete" note={dialog?.type === "deleteItem" ? `It comes off ${dialog.area.name}'s list.` : ""}
        body={<p className="flex gap-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-950" data-testid="inventory-item-delete-hint"><Info className="mt-0.5 h-4 w-4 shrink-0" />Hint. You can also delete all items in a cupboard or a box, and leave the cupboard or box empty.</p>}
        onClose={() => setDialog(null)} onConfirm={() => { deleteItem(dialog.area, dialog.item); setDialog(null); }} />
      <DeleteAreaDialog area={dialog?.type === "delete" ? dialog.area : null} subs={dialog?.type === "delete" ? subsOf(dialog.area.id).length : 0}
        onClose={() => setDialog(null)} onDelete={() => { deleteArea(dialog.area); setDialog(null); }} onEmpty={() => { emptyArea(dialog.area); setDialog(null); }} />
      <ScanReviewDialog scan={scan} onSave={saveScan} onClose={() => { if (scanGuide) findTo(""); setScan(null); }} guide={scanGuide} onGuide={findTo} />
      <MoveAreaDialog source={dialog?.type === "move" ? dialog.area : null} areas={labelled} zones={zones} links={dialog?.type === "move" ? linked[dialog.area.id] : []}
        onMove={finishMove} onClose={() => setDialog(null)} />
    </section>
  );
};
