import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { api } from "@/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// What each Welcome question tells us skippers want the app for.
const USE = { find: "Inventory", crew: "Crew safety", trip: "Trips", racer: "Racing", sell: "Selling", lend: "Lending", fish: "Fishing", provision: "Provisioning" };
const when = (s) => (s ? new Date(s).toLocaleString("en-NZ", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Before ticks were timed");

// The first 100 skippers who ticked interested (or not) on one question, earliest first; a star if they're interested in everything.
const InterestUsers = ({ pick, onClose }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!pick) return;
    setData(null); setError("");
    api.get("/admin/welcome-interest", { params: { key: pick.key, answer: pick.answer } }).then(({ data: d }) => setData(d)).catch(() => setError("Couldn't load these users. Check your signal."));
  }, [pick]);
  return (
    <Dialog open={!!pick} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] w-[calc(100%-1.5rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto rounded-lg" data-testid="welcome-interest-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-xl" data-testid="welcome-interest-dialog-title">{pick?.title}</DialogTitle>
          <DialogDescription>{data ? `${data.total} in all${data.total > 100 ? ", the first 100 shown" : ""}, earliest first.` : "Earliest first."} A star marks a skipper interested in everything.</DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm font-bold text-[var(--red)]" data-testid="welcome-interest-error">{error}</p>
          : !data ? <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          : !data.users.length ? <p className="text-sm text-[var(--muted)]" data-testid="welcome-interest-empty">Nobody yet.</p>
          : (
            <ul className="divide-y divide-[var(--line)]" data-testid="welcome-interest-list">
              {data.users.map((u, i) => (
                <li key={u.email || i} className="flex items-start justify-between gap-3 py-2.5" data-testid={`welcome-interest-row-${i}`}>
                  <span className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-1.5 break-words font-bold">
                      {u.everything && <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" aria-label="Interested in everything" data-testid={`welcome-interest-star-${i}`} />}
                      {u.name || "No name"}
                    </span>
                    <a href={`mailto:${u.email}`} className="break-all text-sm text-[var(--blue)] underline-offset-2 hover:underline" data-testid={`welcome-interest-email-${i}`}>{u.email}</a>
                  </span>
                  <span className="shrink-0 text-right text-xs text-[var(--muted)]" data-testid={`welcome-interest-at-${i}`}>{when(u.at)}</span>
                </li>
              ))}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  );
};

const Count = ({ n, label, onClick, testId, tone }) => (
  <button type="button" onClick={onClick} className={`flex min-w-[6.5rem] flex-col items-start rounded-md border-[1.5px] px-2.5 py-1.5 text-left hover:border-[var(--navy)] active:scale-[.98] [transition:border-color_.15s,transform_.1s] ${tone}`} data-testid={testId}>
    <span className="font-display text-xl font-extrabold tabular-nums" data-testid={`${testId}-value`}>{n}</span>
    <span className="text-[11px] font-bold uppercase tracking-wide">{label}</span>
  </button>
);

// Analytics: who wants the app for what, from the Welcome questions' interested / not interested ticks.
export const WelcomeInterest = ({ stats }) => {
  const [pick, setPick] = useState(null);
  if (!stats?.questions?.length) return null;
  return (
    <section className="flex flex-col gap-2" data-testid="analytics-welcome">
      <h2 className="font-display text-base font-extrabold uppercase tracking-tight md:text-lg">Welcome interests</h2>
      <p className="text-xs text-[var(--muted)]" data-testid="welcome-interest-excluded-note">Skippers marked "No Analytics for Welcome Interests" on ADMIN - 2FA Special Users aren't counted.</p>
      <button type="button" onClick={() => setPick({ key: "everything", answer: "yes", title: "Interested in everything" })}
        className="flex items-center gap-2 self-start rounded-md border-[1.5px] border-amber-400 bg-amber-50 px-3 py-2 text-sm font-bold hover:border-[var(--navy)]" data-testid="welcome-interest-everything">
        <Star className="h-4 w-4 fill-amber-400 text-amber-500" /> Interested in everything: <span className="tabular-nums" data-testid="welcome-interest-everything-value">{stats.everything}</span>
      </button>
      <ul className="flex flex-col gap-2">
        {stats.questions.map((q) => (
          <li key={q.key} className="flex flex-col gap-2 rounded-lg border-[1.5px] border-[var(--line)] bg-white p-3" data-testid={`welcome-interest-${q.key}`}>
            <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">{USE[q.key] || "Question"}</span>
            <span className="text-sm font-bold">{q.text}</span>
            <span className="flex flex-wrap gap-2">
              <Count n={q.yes} label="Interested" tone="border-emerald-600 bg-emerald-50" testId={`welcome-interest-${q.key}-yes`} onClick={() => setPick({ key: q.key, answer: "yes", title: `Interested: ${USE[q.key] || q.text}` })} />
              <Count n={q.no} label="Not interested" tone="border-red-300 bg-red-50" testId={`welcome-interest-${q.key}-no`} onClick={() => setPick({ key: q.key, answer: "no", title: `Not interested: ${USE[q.key] || q.text}` })} />
            </span>
          </li>
        ))}
      </ul>
      <InterestUsers pick={pick} onClose={() => setPick(null)} />
    </section>
  );
};
