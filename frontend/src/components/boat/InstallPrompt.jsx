import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { INSTALL_DISMISS_KEY, INSTALL_EVENT, installOffer, isIos, promptInstall } from "@/lib/install";

const IosSteps = () => (
  <ol className="mt-3 flex list-decimal flex-col gap-1.5 pl-5 text-sm" data-testid="install-prompt-ios-steps">
    <li>Tap the <b>Share</b> button <Share className="inline h-4 w-4 -translate-y-0.5" /> in Safari&apos;s toolbar.</li>
    <li>Scroll down and tap <b>Add to Home Screen</b> <SquarePlus className="inline h-4 w-4 -translate-y-0.5" />.</li>
    <li>Tap <b>Add</b>. My Boat Prep appears on your Home Screen.</li>
  </ol>
);

// Shown from the skipper's third visit, under the header, until it's installed or dismissed.
export const InstallPrompt = () => {
  const [, bump] = useState(0);
  const [hidden, setHidden] = useState(() => !!localStorage.getItem(INSTALL_DISMISS_KEY));
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    window.addEventListener(INSTALL_EVENT, f);
    return () => window.removeEventListener(INSTALL_EVENT, f);
  }, []);
  if (hidden || !installOffer()) return null;
  const dismiss = () => { localStorage.setItem(INSTALL_DISMISS_KEY, "dismissed"); setHidden(true); };
  const install = async () => { if (await promptInstall()) dismiss(); else bump((n) => n + 1); };
  return (
    <aside role="dialog" aria-label="Add My Boat Prep to your Home Screen" className="mbp-pop rounded-lg border-2 border-[var(--navy)] bg-white p-4 text-[var(--navy)] shadow-md" data-testid="install-prompt">
      <div className="flex items-start gap-3">
        <img src="/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl border border-[var(--line)]" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="font-display text-base font-extrabold leading-tight" data-testid="install-prompt-title">Add My Boat Prep to your Home Screen</b>
          <p className="text-sm text-[var(--muted)]">It opens full screen like an app, and works at sea with no signal.</p>
        </div>
        <button type="button" className="icon-btn -mr-1 -mt-1" onClick={dismiss} aria-label="Close" data-testid="install-prompt-close-btn"><X className="h-5 w-5" /></button>
      </div>
      {isIos() ? <IosSteps /> : (
        <button type="button" className="btn-solid mt-3 h-11 w-full justify-center gap-2" onClick={install} data-testid="install-prompt-install-btn"><Download className="h-4 w-4" /> Install My Boat Prep</button>
      )}
      <button type="button" className="mt-2 text-xs font-bold text-[var(--muted)] underline underline-offset-2" onClick={dismiss} data-testid="install-prompt-not-now-btn">No thanks</button>
    </aside>
  );
};
