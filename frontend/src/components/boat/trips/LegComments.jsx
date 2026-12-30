import { useState } from "react";
import { Loader2, MessageSquarePlus, NotebookPen, Pencil, Trash2 } from "lucide-react";
import { when } from "@/lib/routeNotes";
import { toLocalInput } from "@/lib/logTime";

// The comment form: text, the time it applies to (default the leg's Departure) and Log in Ship's Log (on by default).
const CommentForm = ({ init, onSave, onCancel, testId }) => {
  const [text, setText] = useState(init.text || "");
  const [at, setAt] = useState(init.at);
  const [log, setLog] = useState(init.log !== false);
  const [busy, setBusy] = useState(false);
  const ok = text.trim() && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at || "");
  const save = async () => { setBusy(true); if (!(await onSave({ text: text.trim(), at, log }))) setBusy(false); };
  return (
    <div className="flex flex-col gap-2 rounded-md border-2 border-amber-400 bg-amber-50 p-2" data-testid={`${testId}-form`}>
      <textarea className="field-input min-h-[72px] text-sm" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} autoFocus
        placeholder="e.g. Strong gusts off the headland, reefed early" aria-label="Comment" data-testid={`${testId}-text`} />
      <label className="flex flex-col gap-1 text-xs font-bold">
        Time this comment applies to
        <input type="datetime-local" className="field-input h-11 min-h-0 min-w-0 text-sm" value={at} onChange={(e) => setAt(e.target.value)} data-testid={`${testId}-at`} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="h-5 w-5" checked={log} onChange={(e) => setLog(e.target.checked)} data-testid={`${testId}-log`} />
        Log in the Ship&apos;s Log
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost h-10 min-h-0 px-3 text-sm" onClick={onCancel} data-testid={`${testId}-cancel-btn`}>Cancel</button>
        <button type="button" className="btn-solid h-10 min-h-0 gap-1.5 px-4 text-sm" disabled={!ok || busy} onClick={save} data-testid={`${testId}-save-btn`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save comment
        </button>
      </div>
    </div>
  );
};

const Comment = ({ c, onEdit, onDelete }) => {
  const [sure, setSure] = useState(false);
  const t = `archived-trip-comment-${c.id}`;
  return (
    <li className="flex flex-col gap-1 rounded-md bg-slate-50 px-2 py-1.5 text-sm" data-testid={t}>
      <p className="text-xs font-bold text-[var(--muted)]" data-testid={`${t}-at`}>{when(c.at)}{c.log && <span className="ml-1.5 inline-flex items-center gap-0.5 text-emerald-700"><NotebookPen className="h-3 w-3" /> In Ship&apos;s Log</span>}</p>
      <p className="whitespace-pre-line break-words" data-testid={`${t}-text`}>{c.text}</p>
      {sure ? (
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs font-bold">Delete this comment{c.log ? " and its Ship's Log entry" : ""}?</span>
          <button type="button" className="btn-ghost h-9 min-h-0 px-3 text-xs" onClick={() => setSure(false)} data-testid={`${t}-delete-no`}>Keep</button>
          <button type="button" className="btn-solid h-9 min-h-0 bg-[var(--red)] px-3 text-xs" onClick={onDelete} data-testid={`${t}-delete-yes`}>Delete</button>
        </div>
      ) : (
        <div className="flex justify-end gap-1">
          <button type="button" className="icon-btn h-9 w-9 min-h-0" onClick={onEdit} aria-label="Change comment" data-testid={`${t}-edit-btn`}><Pencil className="h-4 w-4" /></button>
          <button type="button" className="icon-btn h-9 w-9 min-h-0 text-[var(--red)]" onClick={() => setSure(true)} aria-label="Delete comment" data-testid={`${t}-delete-btn`}><Trash2 className="h-4 w-4" /></button>
        </div>
      )}
    </li>
  );
};

// One leg's comments, oldest first, with Add comment. save(c, old) / remove(c) resolve truthy when done.
export const LegComments = ({ n, leg, list, save, remove }) => {
  const [form, setForm] = useState(null); // "new", or the comment being changed
  const t = `archived-trip-leg-${n + 1}-comment`;
  const start = leg.depart_at && /T\d{2}:\d{2}/.test(leg.depart_at) ? leg.depart_at.slice(0, 16) : leg.depart_at ? `${leg.depart_at.slice(0, 10)}T12:00` : toLocalInput(Date.now());
  const done = (ok) => { if (ok) setForm(null); return ok; };
  return (
    <div className="mt-1.5 flex flex-col gap-1.5 border-t border-dashed border-[var(--line)] pt-1.5">
      {list.length > 0 && (
        <ul className="flex flex-col gap-1.5" data-testid={`${t}s`}>
          {[...list].sort((a, b) => a.at.localeCompare(b.at)).map((c) => (form?.id === c.id
            ? <CommentForm key={c.id} init={c} testId={`${t}-edit`} onCancel={() => setForm(null)} onSave={async (v) => done(await save({ ...v, leg: n }, c))} />
            : <Comment key={c.id} c={c} onEdit={() => setForm(c)} onDelete={() => remove(c)} />))}
        </ul>
      )}
      {form === "new"
        ? <CommentForm init={{ at: start }} testId={t} onCancel={() => setForm(null)} onSave={async (v) => done(await save({ ...v, leg: n }))} />
        : (
          <button type="button" className="btn-ghost h-10 min-h-0 justify-center gap-1.5 px-3 text-sm" onClick={() => setForm("new")} data-testid={`${t}-add-btn`}>
            <MessageSquarePlus className="h-4 w-4" /> Add comment
          </button>
        )}
    </div>
  );
};
