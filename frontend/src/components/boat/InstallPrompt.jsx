import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { INSTALL_DISMISS_KEY, INSTALL_EVENT, installOffer } from "@/lib/install";
import { InstallSteps } from "@/components/boat/InstallSteps";

// Re-renders when the browser offers an install, the app is installed, or a visit is counted.
export const useInstallState = () => {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    window.addEventListener(INSTALL_EVENT, f);
    return () => window.removeEventListener(INSTALL_EVENT, f);
  }, []);
  return () => bump((n) => n + 1);
};

// Shown from the skipper's third visit (sign-in, or opening the app after 30 minutes away), under the header, until installed or dismissed.
export const InstallPrompt = () => {
  const refresh = useInstallState();
  if (!installOffer()) return null;
  const dismiss = () => { localStorage.setItem(INSTALL_DISMISS_KEY, "dismissed"); refresh(); };
  return (
    <aside role="dialog" aria-label="Add My Boat Prep to your Home Screen" className="mbp-pop rounded-lg border-2 border-[var(--navy)] bg-white p-4 text-[var(--navy)] shadow-md" data-testid="install-prompt">
      <div className="mb-3 flex items-start gap-3">
        <img src="/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl border border-[var(--line)]" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="font-display text-base font-extrabold leading-tight" data-testid="install-prompt-title">Add My Boat Prep to your Home Screen</b>
          <p className="text-sm text-[var(--muted)]">It opens full screen like an app, and works at sea with no signal.</p>
        </div>
        <button type="button" className="icon-btn -mr-1 -mt-1" onClick={dismiss} aria-label="Close" data-testid="install-prompt-close-btn"><X className="h-5 w-5" /></button>
      </div>
      <InstallSteps testId="install-prompt" onDone={(ok) => (ok ? dismiss() : refresh())} />
      <button type="button" className="mt-2 text-xs font-bold text-[var(--muted)] underline underline-offset-2" onClick={dismiss} data-testid="install-prompt-not-now-btn">No thanks</button>
    </aside>
  );
};
