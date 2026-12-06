import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Ship } from "lucide-react";
import { FoldHeader } from "@/components/boat/navigator/FoldHeader";
import { closeMenu, glow, holdDistressHighlight, openMenu, previewList, wait } from "@/lib/glow";

const P = ({ children, testId }) => <p className="text-sm" data-testid={testId}>{children}</p>;
export const ShowMe = ({ onClick, testId, children = "Show me" }) => (
  <button type="button" onClick={onClick} className="ml-1 inline rounded border border-[var(--navy)] bg-white px-1.5 align-baseline text-sm font-bold text-[var(--navy)] hover:bg-[var(--navy)] hover:text-white" data-testid={testId}>{children}</button>
);
// Help drop-down highlighted, then Help > Model Vessel opens and one of its tutorials glows (Crew Registration and Invites unless another is named); Model Vessel folds and glows, then the menu closes.
// A Help item outside Model Vessel (e.g. the Trip Planning Tour) just glows in Help.
export const showTutorial = async (item = "app-menu-help-model-wizard-crew-registration") => {
  const model = item.startsWith("app-menu-help-model-wizard-");
  window.scrollTo({ top: 0, behavior: "smooth" });
  await wait(400);
  openMenu("menu");
  await wait(200);
  openMenu("help");
  await wait(100);
  await glow("app-menu-help-item", 2000);
  if (model) { openMenu("model"); await wait(2000); }
  const el = document.querySelector(`[data-testid^="${item}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "nearest" });
  await glow(el.dataset.testid, 5000);
  if (model) {
    closeMenu("model");
    await wait(150);
    await glow("app-menu-help-model-vessel-item", 5000);
  }
  closeMenu("help");
  closeMenu("menu");
};
// The boat list drops down and scrolls to the Model Vessel (yellow, 5 seconds), then back to the current boat (yellow, 2 seconds); nothing is selected.
const showBoats = async () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
  await wait(400);
  openMenu("boats");
  await wait(300);
  const opts = [...document.querySelectorAll('[data-testid^="boat-option-"]')];
  const cur = opts.find((o) => o.dataset.state === "checked");
  const model = opts.find((o) => o.dataset.testid === "boat-option-model_vessel");
  for (const o of [model !== cur && model, cur].filter(Boolean)) {
    o.scrollIntoView({ behavior: "smooth", block: "nearest" });
    await glow(o.dataset.testid, o === model ? 5000 : 2000);
  }
  closeMenu("boats");
};
// A yellow ring round MAYDAY and PAN-PAN for 5 seconds; the red and orange buttons keep their colours.
const showDistress = () => { window.scrollTo({ top: 0, behavior: "smooth" }); return glow("distress-call-buttons", 5000, "mbp-ring"); };
const showHome = () => Promise.all([glow("boat-details-home-btn", 5000), glow("set-home-list-btn", 5000)]);
const showCross = (pulse) => { const done = previewList("Boat Inventory", 5000, pulse === true); setTimeout(() => { glow("list-selector-preview", 4950); glow("set-home-list-btn", 4950); }, 50); return done; };

// Home, Model Vessel and Safer Crew help: one 5-second yellow highlight of the list picker, Home button and Home icon, then folded into one line once the skipper ticks "Thanks".
// Until "Thanks" is ticked (new skippers, a restart or a resume): one sub-section at a time, each ending in a yellow Continue, then the "Thanks" tick glows.
const GoOn = ({ onClick, testId }) => (
  <button type="button" onClick={onClick} className="btn-solid mt-1 h-11 self-start gap-2 !border-2 !border-yellow-500 !bg-yellow-300 px-5 !text-[var(--navy)] hover:!bg-yellow-400" data-testid={testId}>
    Continue <ArrowRight className="h-4 w-4" />
  </button>
);

// mayday: { ready, onSetup } for the "Prefilled MAYDAY script with GPS" line (skippers only).
export const WelcomeHelp = ({ welcomeHome, homeName = "Boat Inventory", ack, onAck, onSwitchModel, startOpen, onOpen, mayday }) => {
  const [open, setOpen] = useState(!ack || !!startOpen);
  const [stage, setStage] = useState(!ack ? "home" : "");
  const [homeOpen, setHomeOpen] = useState(true);
  const [crewOpen, setCrewOpen] = useState(!stage);
  // MAYDAY, PAN-PAN and GPS stay yellow while the MAYDAY line shows, until MAYDAY is set up.
  const holdHl = open && crewOpen && !!mayday && !mayday.ready;
  useEffect(() => { holdDistressHighlight(holdHl); return () => holdDistressHighlight(false); }, [holdHl]);
  const [mvOpen, setMvOpen] = useState(!stage);
  const toCrew = () => { setHomeOpen(false); setCrewOpen(true); setStage("crew"); };
  const toMv = () => { setCrewOpen(false); setMvOpen(true); setStage("mv"); };
  const [mvNote, setMvNote] = useState(false);
  const ran = useRef(false);
  const tour = async () => {
    await Promise.all([glow("list-selector", 5000), glow("boat-details-home-btn", 5000), glow("set-home-list-btn", 5000)]);
    setMvNote(true);
  };
  useEffect(() => { if (!ack && !ran.current) { ran.current = true; tour(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const thanks = () => { onAck(); setOpen(false); setTimeout(() => glow("welcome-help-toggle", 2000), 100); };
  return (
    <section className="flex flex-col gap-3 rounded-md border-[1.5px] border-[var(--navy)] bg-white p-3" data-testid="welcome-help">
      <FoldHeader open={open} onToggle={() => { if (!open) onOpen?.(); setOpen((o) => !o); }} testId="welcome-help-toggle">Home, Model Vessel and Safer Crew Help</FoldHeader>
      {open && <>
        <FoldHeader open={homeOpen} onToggle={() => setHomeOpen((o) => !o)} testId="welcome-home-toggle" mixed>Home Button Setting</FoldHeader>
        {homeOpen && <div className="flex flex-col gap-2 border-l-4 border-amber-400 pl-3" data-testid="welcome-home-help">
          {/* The points always show; when another list is home, they name it. */}
          <P testId="welcome-home-made">{welcomeHome ? "The Welcome screen has been made your home screen." : `${homeName} is your home screen.`}<ShowMe onClick={showHome} testId="welcome-show-home-btn" /></P>
          <P testId="welcome-home-cross">{welcomeHome ? "Selecting Boat Inventory the home icon would get a cross." : `Selecting any list other than ${homeName}, the home icon gets a cross.`}<ShowMe onClick={showCross} testId="welcome-show-cross-btn" /></P>
          <P testId="welcome-home-remains">{welcomeHome ? "Welcome" : homeName} remains your home screen.<ShowMe onClick={() => glow("boat-details-home-btn", 5000)} testId="welcome-show-remains-btn" /></P>
          <P testId="welcome-home-set-new">If cross icon showing, click it sets new home.<ShowMe onClick={() => showCross(true)} testId="welcome-show-set-new-btn" /></P>
          {!welcomeHome && <P testId="welcome-home-other">This will be showing the Home icon with a cross, not a tick. It will change to your Home icon with a tick and the &quot;Welcome&quot; button will change to your list.</P>}
          {stage === "home" && <GoOn onClick={toCrew} testId="welcome-home-continue-btn" />}
        </div>}
        <FoldHeader open={crewOpen} onToggle={() => setCrewOpen((o) => !o)} testId="welcome-crew-toggle" mixed>Do you want to make your crew safer?</FoldHeader>
        {crewOpen && <P testId="welcome-crew-help">
          {mayday && <><span data-testid="welcome-mayday-line">Prefilled MAYDAY script with GPS</span>
            {mayday.ready
              ? <span className="ml-1 inline-flex items-center gap-1 rounded border border-emerald-600 bg-emerald-50 px-1.5 align-baseline text-sm font-bold text-emerald-800" data-testid="welcome-mayday-done"><CheckCircle2 className="h-4 w-4" />MAYDAY set up</span>
              : <ShowMe onClick={mayday.onSetup} testId="welcome-mayday-setup-btn">Help me set that up</ShowMe>}<br />
            {mayday.ready && <><span data-testid="welcome-mayday-call-line">Make MAYDAY or PAN-PAN call by clicking at the top.</span><ShowMe onClick={showDistress} testId="welcome-show-distress-btn" /><br /></>}</>}
          Register and invite crew<ShowMe onClick={() => { setHomeOpen(false); glow("boat-crew-btn", 5000); }} testId="welcome-show-crew-btn" /><br />
          Register and invite your crew by cutting and pasting from your crew spreadsheet, or simply typing in a list of names and emails.<br />
          Take the Model Vessel tutorial<br />
          Crew Registration and Invites<ShowMe onClick={() => showTutorial()} testId="welcome-show-crew-tutorial-btn" /><br />
          Any changes, even crew registrations, stay with the Model Vessel.</P>}
        {crewOpen && stage === "crew" && <GoOn onClick={toMv} testId="welcome-crew-continue-btn" />}
        <FoldHeader open={mvOpen} onToggle={() => setMvOpen((o) => !o)} testId="welcome-mv-toggle" mixed>Model Vessel</FoldHeader>
        {mvOpen && <div className="flex flex-col gap-3" data-testid="welcome-mv-help">
        <P testId="welcome-mv-boat-list">The Model Vessel is like another boat you own<ShowMe onClick={() => { setCrewOpen(false); showBoats(); }} testId="welcome-show-boats-btn" /></P>
        {mvNote && <P testId="welcome-mv-green">The Model Vessel is green themed so you will know you are working with it and not your own boat.</P>}
        <P>The Model Vessel tutorials are very quick to go through, and you don&apos;t even have to type in route details: they have a &quot;Do It For Me&quot; feature that fills in what it wants. The Model Vessel comes with a boat schematic showing the galley, saloon and cabin layouts, so it is a great starting point to see how to organise your own schematic, and it can do magic scanning without you taking a photo, as the photos already exist.</P>
        <P>You can switch to the Model Vessel while going through the Welcome screen, or hop out to the Model Vessel or any list like Trip Planning. The Welcome screen opens each time you sign in, right where you left off, until you have been through every section. After that you select it like any other list.</P>
        {onSwitchModel && <button type="button" className="btn-solid h-11 justify-center" onClick={onSwitchModel} data-testid="welcome-switch-model-btn"><Ship className="h-4 w-4" />Switch to the Model Vessel</button>}
        </div>}
        <label className={`flex cursor-pointer items-start gap-3 rounded-md border-[1.5px] border-[var(--navy)] p-3 text-sm font-bold ${stage === "mv" && !ack ? "bg-yellow-200" : ""}`} data-testid="welcome-mv-ack">
          <input type="checkbox" checked={!!ack} disabled={!!ack} onChange={thanks} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--navy)]" data-testid="welcome-mv-ack-checkbox" />
          <span>Thanks for the info on the Model Vessel, I&apos;ll check it out later by switching to it as if it was another boat I own.</span>
        </label>
      </>}
      {ack && !open && <p className="text-xs text-[var(--muted)]" data-testid="welcome-fold-note">My Boat Prep uses this hide and show, collapse and expand feature in lots of places. So if something appears missing, it may just be hidden or collapsed.</p>}
    </section>
  );
};
