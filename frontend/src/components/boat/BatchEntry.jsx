import { useState } from "react";
import { AlertTriangle, Check, Loader2, PackageOpen, RotateCcw, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScanRows, checkRows } from "@/components/boat/ScanReviewDialog";
import { StorePhotoTick } from "@/components/boat/inventory/CupboardPhoto";

const STATUS = {
  queued: { text: "Waiting to scan", cls: "bg-slate-100 text-slate-700" },
  scanning: { text: "Scanning...", cls: "bg-sky-100 text-sky-900" },
  done: { text: "Ready to review", cls: "bg-amber-100 text-amber-900" },
  error: { text: "Scan failed", cls: "bg-red-100 text-[var(--red)]" },
};

// Ticking Reviewed on a cupboard already on the boat: add to it or replace its contents (replace by default), with what's there and what was found.
const FilledAsk = ({ entry, existing, n, onDone }) => {
  const [mode, setMode] = useState(entry.mode || "replace");
  const have = existing.items || [];
  const found = (entry.rows || []).filter((r) => r.keep && r.name.trim());
  const List = ({ title, items, testId }) => (
    <div className="flex flex-col gap-1" data-testid={testId}>
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">{title}</p>
      <ul className="max-h-32 overflow-y-auto rounded-md border border-[var(--line)] bg-white px-2 py-1 text-sm">
        {items.length ? items.map((t, k) => <li key={k} className="py-0.5">{t}</li>) : <li className="py-0.5 text-[var(--muted)]">Nothing listed</li>}
      </ul>
    </div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onDone(mode)}>
      <DialogContent guard={false} className="max-h-[90vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" data-testid={`batch-entry-ask-${n}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-lg font-extrabold text-[var(--navy)]">
            <input type="checkbox" checked readOnly className="h-5 w-5 shrink-0 accent-green-700" aria-label="Reviewed" data-testid={`batch-entry-ask-tick-${n}`} /> {entry.name} reviewed
          </DialogTitle>
          <DialogDescription className="flex items-start gap-1.5 text-left text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {existing.name} is already on your boat with {have.length} listed {have.length === 1 ? "item" : "items"}.
          </DialogDescription>
        </DialogHeader>
        <List title={`Already in ${existing.name}`} items={have.map((i) => `${i.qty > 1 ? `${i.qty} x ` : ""}${i.name}`)} testId={`batch-entry-ask-have-${n}`} />
        <List title="Found by this scan" items={found.map((r) => `${Number(r.qty) > 1 ? `${r.qty} x ` : ""}${r.name.trim()}`)} testId={`batch-entry-ask-found-${n}`} />
        <div className="flex flex-col gap-1 rounded-md bg-amber-50 p-2" role="radiogroup" aria-label={`What to do with ${existing.name}`}>
          {[["add", `Add to ${existing.name} (same names add up)`], ["replace", "Replace its contents"]].map(([m, label]) => (
            <label key={m} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold" data-testid={`batch-entry-ask-${m}-${n}`}>
              <input type="radio" name={`batch-ask-${entry.key}`} checked={mode === m} onChange={() => setMode(m)} className="h-4 w-4 accent-[var(--navy)]" data-testid={`batch-entry-ask-${m}-radio-${n}`} /> {label}
            </label>
          ))}
        </div>
        <button type="button" className="btn-solid h-11 justify-center" onClick={() => onDone(mode)} data-testid={`batch-entry-ask-done-${n}`}>Done</button>
      </DialogContent>
    </Dialog>
  );
};

export const BatchEntry = ({ entry, n, existing, glow = false, onPatch, onDelete, onRetry }) => {
  const filled = !!existing && (existing.items || []).length > 0;
  const [error, setError] = useState("");
  const [ask, setAsk] = useState(false);
  const st = entry.ticked ? { text: "Reviewed", cls: "bg-green-100 text-green-900" } : entry.empty ? { text: "Empty cupboard", cls: "bg-amber-100 text-amber-900" } : STATUS[entry.status];
  const tick = (v) => {
    if (!v) { onPatch({ ticked: false }); return; }
    const res = checkRows(entry.rows);
    if (typeof res === "string") { setError(res); return; }
    setError("");
    if (filled) { setAsk(true); return; }
    onPatch({ ticked: true });
  };
  return (
    <li className={`flex flex-col gap-2 rounded-lg border-[1.5px] p-3 ${entry.ticked ? "border-green-600 bg-green-50" : "border-[var(--line)] bg-white"}`} data-testid={`batch-entry-${n}`}>
      <div className="flex items-center gap-3">
        <span className={`flex shrink-0 rounded-md p-1 ${glow && !entry.ticked ? "mbp-glow" : ""}`} data-testid={`batch-entry-tick-wrap-${n}`}>
          <input type="checkbox" checked={!!entry.ticked || ask} disabled={entry.status !== "done"} onChange={(e) => tick(e.target.checked)}
            className="h-6 w-6 shrink-0 accent-green-700 disabled:opacity-30" aria-label={`Contents of ${entry.name} reviewed`} data-testid={`batch-entry-tick-${n}`} />
        </span>
        {entry.preview ? <img src={entry.preview} alt="" className="h-12 w-12 shrink-0 rounded-md border border-[var(--line)] object-cover" />
          : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-[var(--line)] text-[var(--muted)]" data-testid={`batch-entry-no-photo-${n}`}><PackageOpen className="h-5 w-5" /></span>}
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold" data-testid={`batch-entry-name-${n}`}>{entry.name}</div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${st.cls}`} data-testid={`batch-entry-status-${n}`}>
            {entry.status === "scanning" && <Loader2 className="h-3 w-3 animate-spin" />}{entry.ticked && <Check className="h-3 w-3" />}
            {st.text}{entry.status === "done" && !entry.ticked && !entry.empty ? ` · ${entry.found} found` : ""}
          </span>
        </div>
        {entry.status === "error" && <button type="button" className="icon-btn" aria-label="Retry scan" onClick={onRetry} data-testid={`batch-entry-retry-${n}`}><RotateCcw className="h-[18px] w-[18px]" /></button>}
        <button type="button" className="icon-btn hover:text-[var(--red)]" aria-label={`Remove ${entry.name} from batch`} onClick={onDelete} data-testid={`batch-entry-delete-${n}`}><Trash2 className="h-[18px] w-[18px]" /></button>
      </div>
      {entry.blob && <StorePhotoTick checked={entry.keepPhoto !== false} onChange={(v) => onPatch({ keepPhoto: v })} testId={`batch-entry-store-photo-${n}`} />}
      {filled && !entry.ticked && (
        <div className="flex flex-col gap-1 rounded-md bg-amber-50 p-2 text-xs font-semibold text-amber-900" role="radiogroup" aria-label={`What to do with ${existing.name}`} data-testid={`batch-entry-replace-${n}`}>
          <span className="flex items-start gap-1.5"><AlertTriangle className="h-4 w-4 shrink-0" /> {existing.name} is already on your boat with {(existing.items || []).length} listed {(existing.items || []).length === 1 ? "item" : "items"}.</span>
          {[["add", `Add to ${existing.name} (same names add up)`], ["replace", "Replace its contents"]].map(([m, label]) => (
            <label key={m} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm" data-testid={`batch-entry-mode-${m}-${n}`}>
              <input type="radio" name={`batch-mode-${entry.key}`} checked={entry.mode === m} onChange={() => { onPatch({ mode: m }); setError(""); }} className="h-4 w-4 accent-[var(--navy)]" data-testid={`batch-entry-mode-${m}-radio-${n}`} /> {label}
            </label>
          ))}
        </div>
      )}
      {filled && entry.ticked && <p className="text-xs font-semibold text-green-900" data-testid={`batch-entry-mode-note-${n}`}>{entry.mode === "add" ? `Adds to ${existing.name}` : `Replaces the contents of ${existing.name}`}</p>}
      {entry.status === "error" && <p className="text-sm font-semibold text-[var(--red)]" data-testid={`batch-entry-error-${n}`}>{entry.error}. Tap retry to scan it again.</p>}
      {entry.status === "done" && !entry.ticked && (
        <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-2">
          <p className="text-sm">{entry.empty ? "No photo, so this cupboard is created empty. Add anything you know is in it below, or Magic Scan it later. Then tick the box above." : entry.found ? "Fix names or quantities, untick anything wrong, or add what it missed. Then tick the box above." : "Magic Scan couldn't spot any items. Add them below, then tick the box above."}</p>
          <ScanRows rows={entry.rows} setRows={(fn) => onPatch((e) => ({ rows: fn(e.rows) }))} prefix={`batch-${n}`} />
          {error && <p role="alert" className="text-sm font-bold text-[var(--red)]" data-testid={`batch-entry-rows-error-${n}`}>{error}</p>}
        </div>
      )}
      {ask && <FilledAsk entry={entry} existing={existing} n={n} onDone={(mode) => { setAsk(false); onPatch({ mode, ticked: true }); }} />}
    </li>
  );
};
