import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Home, X } from "lucide-react";
import { glow } from "@/lib/glow";
import { GUIDE_BOX } from "@/lib/findGuide";
import { ShowMe, showTutorial } from "@/components/boat/welcome/WelcomeHelp";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const Bullets = ({ items, testId }) => <ul className="list-disc pl-5 text-sm text-[var(--ink)]" data-testid={testId}>{items.map((t) => <li key={t}>{t}</li>)}</ul>;
// The yellow way into Boat Inventory: the always ticked Cutlery Drawer example (tour; not shown once the drawer has a photo of its own) and Make Home, and Open Boat Inventory.
const TourDive = ({ tour, onDive, testId }) => (
  <>
    {tour && (
      <label className="mbp-glow flex items-center gap-2 rounded-md px-2 py-2 text-sm font-bold" data-testid={`${testId}-tour`}>
        <input type="checkbox" checked readOnly disabled className="h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid={`${testId}-tour-checkbox`} />
        Help me get started with that Cutlery Drawer example
      </label>
    )}
    <button type="button" className="btn-ghost mbp-glow h-11 justify-center gap-1.5" onClick={onDive} data-testid={`${testId}-dive-btn`}>
      <Home className="h-4 w-4" /> Make Home, and Open Boat Inventory <ArrowRight className="h-4 w-4" />
    </button>
  </>
);
// "I am interested" in finding things: what happens after Welcome, or skip the rest of Welcome and go straight to Boat Inventory.
// The dive choice glows orange with its own Continue; that folds the top into "Continuing to Boat Inventory" and shows the set-up note and the way in.
const FindNoteDialog = ({ open, onContinue, onDive, tour }) => {
  const [diving, setDiving] = useState(false);
  const [peek, setPeek] = useState(false);
  useEffect(() => { if (open) { setDiving(false); setPeek(false); } }, [open]);
  const top = !diving || peek;
  const dive = "I would like to dive straight into Boat Inventory and be guided through Magic Scanning.";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onContinue(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-lg border-2 border-[var(--navy)]" guard={false} data-testid="welcome-find-note">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold text-[var(--navy)]">Finding things on your boat</DialogTitle>
        </DialogHeader>
        {diving && (
          <button type="button" onClick={() => setPeek((v) => !v)} aria-expanded={peek} className="flex items-center gap-2 rounded-md bg-[var(--panel)] px-3 py-2 text-left text-sm font-extrabold text-[var(--navy)]" data-testid="welcome-find-note-diving-toggle">
            <span className="flex-1">Continuing to Boat Inventory</span><ChevronDown className={`h-4 w-4 shrink-0 [transition:transform_.15s] ${peek ? "rotate-180" : ""}`} />
          </button>
        )}
        <DialogDescription className={top ? "text-sm text-[var(--ink)]" : "sr-only"}>At the end of Welcome, My Boat Prep will</DialogDescription>
        {top && <>
          <Bullets testId="welcome-find-note-steps" items={["open Boat Inventory, and set it \"Home\"", "guide you through a magic scan", "help you find what you scanned"]} />
          <button type="button" className="btn-solid h-11 justify-center" onClick={onContinue} data-testid="welcome-find-note-continue-btn">Continue with Welcome...</button>
          <hr className="border-[var(--line)]" />
          <p className="text-sm font-bold">I know how to</p>
          <Bullets testId="welcome-find-note-know" items={["get to the Welcome panel from the Help", "select the Welcome panel, and make it home."]} />
          {diving ? <p className="text-sm font-bold" data-testid="welcome-find-note-dive-line">{dive}</p> : (
            <div className="flex flex-col gap-2 rounded-md border-2 border-orange-400 bg-orange-100 p-3 text-sm" data-testid="welcome-find-note-dive-choice">
              <p className="font-bold">{dive}</p>
              <button type="button" className="btn-solid h-10 self-start px-6" onClick={() => setDiving(true)} data-testid="welcome-find-note-dive-continue-btn">Continue</button>
            </div>
          )}
        </>}
        {diving && <>
          <hr className="border-[var(--line)]" />
          <p className="text-sm font-bold">Note Boat Inventory set up will ask you for</p>
          <Bullets testId="welcome-find-note-setup" items={["Boat type, Make, Model and year of manufacture", "Give you a blank schematic that you can replace later",
            "Guide you through, opening the Galley zone and magic scanning a cutlery drawer with a sample cutlery drawer image that you can also replace later", "Help you find what you scanned"]} />
          <hr className="border-[var(--line)]" />
          <div className={`${GUIDE_BOX} flex flex-col gap-2`} data-testid="welcome-find-note-dive">
            {tour && <p className="flex items-center gap-1.5 font-bold" data-testid="welcome-find-note-tour">Help me get started with that Cutlery Drawer example <Check className="h-5 w-5 shrink-0 text-emerald-600" strokeWidth={3} /></p>}
            <p className="flex items-center gap-1.5 font-bold" data-testid="welcome-find-note-dive-text"><Home className="h-4 w-4 shrink-0" /> Make Home, and Open Boat Inventory <ArrowRight className="h-4 w-4 shrink-0" /></p>
            <button type="button" className="btn-solid h-10 self-start px-6" onClick={onDive} data-testid="welcome-find-note-dive-btn">Continue...</button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  );
};

const MV = "Admin - Model Vessel - ";
// What an "I am interested" answer recommends: Model Vessel tutorials, and a home list if none is recommended yet.
const RECOMMEND = {
  find: { tutorials: ["Basic Introduction Walkthrough", "Magic Scanning", "Batch Magic Scanning"], home: ["boatInventory", "Boat Inventory"] },
  crew: { tutorials: ["Crew Registration and Invites"], home: ["routeHazards", "Trip Planning"] },
  trip: { tutorials: ["Crew Registration and Invites"], home: ["routeHazards", "Trip Planning"] },
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// have: the Model Vessel tutorial titles that exist (from Help > Model Vessel); only those are recommended once they've loaded.
export const recommendations = (questions, answers, have = []) => {
  const yes = questions.filter((q) => answers[q.key] === "yes" && RECOMMEND[q.key]).map((q) => RECOMMEND[q.key]);
  const real = new Set(have.map(slug));
  const tutorials = [...new Set(yes.flatMap((r) => r.tutorials))].filter((t) => !real.size || real.has(slug(t)));
  return { tutorials, home: yes[0]?.home || null };
};

// **bold** and *italic* in the admin-written bullets.
const Rich = ({ text }) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((p, i) => (p.length > 4 && p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b>
  : p.length > 2 && p.startsWith("*") && p.endsWith("*") ? <i key={i}>{p.slice(1, -1)}</i> : p));

const Choice = ({ on, label, onPick, testId, hint = false }) => (
  <label className={`flex flex-1 cursor-pointer items-center gap-2 rounded-md border-[1.5px] px-3 py-2 text-sm font-bold ${on ? "border-[var(--navy)] bg-[var(--navy)] text-white" : hint ? "border-yellow-500 bg-yellow-200" : "border-[var(--line)] bg-white"}`} data-hint={hint || undefined} data-testid={testId}>
    <input type="checkbox" checked={on} onChange={onPick} className="h-5 w-5 accent-[var(--navy)]" data-testid={`${testId}-checkbox`} />{label}
  </label>
);

// Interested in trip plans: take the Trip Planning step-by-step tour on the Model Vessel now, or carry on with Welcome.
const TripTourExtra = ({ onTour, onLater }) => (
  <div className="flex flex-col gap-2 rounded-md border-[1.5px] border-[var(--navy)] bg-white p-2.5" data-testid="welcome-trip-extra">
    <label className="flex cursor-pointer items-start gap-2 text-sm font-bold" data-testid="welcome-trip-tour">
      <input type="checkbox" checked={false} onChange={onTour} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid="welcome-trip-tour-checkbox" />
      <span>Take the &quot;<button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTour(); }}
        className="mbp-glow rounded px-0.5 font-extrabold text-[var(--navy)] underline underline-offset-2" data-testid="welcome-trip-tour-link">Trip Planning step-by-step</button>&quot; tour on the Model Vessel</span>
    </label>
    <p className="text-sm" data-testid="welcome-trip-tour-help">The tour is also available under &quot;Help-&gt;Trip Planning Tour&quot;
      <ShowMe onClick={() => showTutorial("app-menu-help-trip-planning-tour")} testId="welcome-show-trip-tutorial-btn" /></p>
    <label className="flex cursor-pointer items-start gap-2 text-sm font-bold" data-testid="welcome-trip-later">
      <input type="checkbox" checked={false} onChange={onLater} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid="welcome-trip-later-checkbox" />
      <span>Thanks I will check out the tour later, I want to see what else My Boat Prep does</span>
    </label>
  </div>
);

// Not interested in trip plans: skip Trip Planning and Meal Plans and use Quick Trips and Provisioning, or just carry on.
const TripNoExtra = ({ onQuick, onShow, onLater }) => (
  <div className="flex flex-col gap-2 rounded-md border-[1.5px] border-[var(--navy)] bg-white p-2.5" data-testid="welcome-trip-no-extra">
    <label className="flex cursor-pointer items-start gap-2 text-sm font-bold" data-testid="welcome-trip-quick">
      <input type="checkbox" checked={false} onChange={onQuick} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid="welcome-trip-quick-checkbox" />
      <span>Bypass all Trip Planning and Meal Plans for now, and set Quick Trips and Provisioning
        <ShowMe onClick={(e) => { e?.preventDefault?.(); e?.stopPropagation?.(); onShow(); }} testId="welcome-show-quick-trips-btn" /></span>
    </label>
    <p className="text-sm" data-testid="welcome-trip-quick-note">This has all the benefits of crew onboarding already mentioned in &quot;I want my crew to be better prepared and safer&quot;.</p>
    <label className="flex cursor-pointer items-start gap-2 text-sm font-bold" data-testid="welcome-trip-no-later">
      <input type="checkbox" checked={false} onChange={onLater} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid="welcome-trip-no-later-checkbox" />
      <span>Thanks, I&apos;ll carry on without Trip Planning, I want to see what else My Boat Prep does</span>
    </label>
  </div>
);

// One question; once answered it folds, green (interested) or light red.
// A new question: its bold title glows 5s straight away (the answered one just folds green or red); then its two choices stay yellow until one is ticked while its bullets go grey one by one.
// onTripTour: the trip question's "I am interested" opens the Trip Planning tour choices under it; Welcome carries on once one is ticked.
// onTripNo: its "I am not interested" opens the Quick Trips and Provisioning choices the same way.
const Question = ({ q, answer, onAnswer, focus, onOpen, beforeYes, onTripTour, onTripNo }) => {
  const [open, setOpen] = useState(!answer || focus);
  const [hint, setHint] = useState(false);
  const [held, setHeld] = useState(false);
  const [heldNo, setHeldNo] = useState(false);
  const ran = useRef(false);
  useEffect(() => {
    if (answer || ran.current) return;
    ran.current = true;
    (async () => {
      await glow(`welcome-q-${q.key}-toggle`, 5000);
      setHint(true);
      for (let i = 0; i < q.bullets.length; i += 1) await glow(`welcome-${q.key}-bullet-${i}`, 5000, "mbp-glow-soft");
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const done = (v) => { setHeld(false); setHeldNo(false); onAnswer(v); setOpen(false); };
  const pick = async (v) => {
    if (v === "yes" && onTripTour) { setHeldNo(false); setHeld((h) => !h); return; }
    if (v === "no" && onTripNo) { setHeld(false); setHeldNo((h) => !h); return; }
    if (v === "yes" && beforeYes) await beforeYes();
    done(v);
  };
  const tone = answer === "yes" ? "border-emerald-600 bg-emerald-50" : answer === "no" ? "border-red-300 bg-red-50" : "border-[var(--navy)] bg-white";
  return (
    <div className={`flex flex-col gap-2 rounded-md border-[1.5px] p-3 ${tone}`} data-testid={`welcome-q-${q.key}`}>
      <button type="button" onClick={() => { if (!open) onOpen(); setOpen((o) => !o); }} className="flex items-start gap-2 text-left text-sm font-extrabold" aria-expanded={open} data-testid={`welcome-q-${q.key}-toggle`}>
        {answer === "yes" ? <Check className="h-5 w-5 shrink-0 text-emerald-700" /> : answer === "no" ? <X className="h-5 w-5 shrink-0 text-red-700" /> : null}
        <span className="flex-1">{q.text}</span>
        <ChevronDown className={`h-5 w-5 shrink-0 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <>
        {q.notes.map((n) => <p key={n} className="text-xs text-[var(--muted)]"><Rich text={n} /></p>)}
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {q.bullets.map((b, i) => <li key={b} className="rounded px-1" data-testid={`welcome-${q.key}-bullet-${i}`}><Rich text={b} /></li>)}
        </ul>
        <div className="flex gap-2">
          <Choice on={(answer === "yes" && !heldNo) || held} label="I am interested" onPick={() => pick("yes")} testId={`welcome-q-${q.key}-yes`} hint={hint && !answer && !held && !heldNo} />
          <Choice on={(answer === "no" && !held) || heldNo} label="I am not interested" onPick={() => pick("no")} testId={`welcome-q-${q.key}-no`} hint={hint && !answer && !held && !heldNo} />
        </div>
        {held && <TripTourExtra onTour={() => { done("yes"); onTripTour(); }} onLater={() => done("yes")} />}
        {heldNo && <TripNoExtra onQuick={() => { done("no"); onTripNo(); }} onShow={onTripNo} onLater={() => done("no")} />}
      </>}
    </div>
  );
};

// The questions one at a time (the next shows once this one is answered), then what we recommend.
export const WelcomeQuestions = ({ questions, answers, onAnswer, homeId, onMakeHome, focus, onOpen, onTutorial, tour = false, onTripGuide, have = [], onQuickTrips }) => {
  const next = questions.findIndex((q) => !answers[q.key]);
  const shown = next < 0 ? questions : questions.slice(0, next + 1);
  const rec = recommendations(questions, answers, have);
  // Interested in finding things: the tutorials are just named for later, and Boat Inventory opens with the yellow Cutlery Drawer tour.
  const find = rec.home?.[0] === "boatInventory";
  const [findNote, setFindNote] = useState(null);
  return (
    <section className="flex flex-col gap-3" data-testid="welcome-questions">
      <p className="text-sm">My Boat Prep would like to know what you would like from it, so we don&apos;t clutter up your session with features you have no interest in. You can always turn them on later: when getting started, less is more.</p>
      {shown.map((q) => <Question key={q.key} q={q} answer={answers[q.key]} onAnswer={(v) => onAnswer(q.key, v)} focus={focus === q.key} onOpen={() => onOpen(q.key)}
        beforeYes={q.key === "find" ? () => new Promise((done) => setFindNote(() => done)) : undefined}
        onTripTour={q.key === "trip" && onTripGuide ? onTripGuide : undefined}
        onTripNo={q.key === "trip" && onQuickTrips && answers.crew !== "no" ? onQuickTrips : undefined} />)}
      <FindNoteDialog open={!!findNote} tour={tour} onContinue={() => { findNote(); setFindNote(null); }}
        onDive={() => { findNote(); setFindNote(null); onMakeHome("boatInventory", true, tour); }} />
      {(rec.tutorials.length > 0 || rec.home) && (
        <div className="flex flex-col gap-2 rounded-md border-[1.5px] border-emerald-600 bg-white p-3" data-testid="welcome-recommend">
          <p className="text-sm font-extrabold uppercase tracking-wide">Recommended for you</p>
          {rec.tutorials.length > 0 && (find ? <>
            <p className="text-sm" data-testid="welcome-recommend-later">Model Vessel tutorials to take later
              <ShowMe onClick={() => showTutorial(`app-menu-help-model-wizard-${slug(rec.tutorials[0])}`)} testId="welcome-show-later-tutorials-btn" /></p>
            <ul className="list-disc pl-5 text-sm font-bold" data-testid="welcome-recommend-tutorials">{rec.tutorials.map((t) => (
              <li key={t} title={MV + t} data-testid={`welcome-tutorial-${t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{t}</li>
            ))}</ul>
          </> : <>
            <p className="text-sm">Model Vessel tutorials to take (tap one to switch to the Model Vessel and start it):</p>
            <ul className="list-disc pl-5 text-sm" data-testid="welcome-recommend-tutorials">{rec.tutorials.map((t) => (
              <li key={t} title={MV + t}><button type="button" onClick={() => onTutorial(t)} className="text-left font-bold text-[var(--navy)] underline underline-offset-2 hover:text-[var(--blue)]"
                data-testid={`welcome-tutorial-${t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{t}</button></li>
            ))}</ul>
          </>)}
          {find ? <TourDive tour={tour} onDive={() => onMakeHome("boatInventory", true, tour)} testId="welcome-recommend" />
            : rec.home && (rec.home[0] === homeId
              ? <p className="text-sm font-bold text-emerald-700" data-testid="welcome-recommend-home-done">{rec.home[1]} is your home list.</p>
              : <button type="button" className="btn-solid h-11 justify-center" onClick={() => onMakeHome(rec.home[0])} data-testid="welcome-make-home-btn"><Home className="h-4 w-4" />Make {rec.home[1]} my home</button>)}
        </div>
      )}
    </section>
  );
};
