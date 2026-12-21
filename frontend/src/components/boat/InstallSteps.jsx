import { Download, Share, SquarePlus } from "lucide-react";
import { canPrompt, isIos, isMacSafari, promptInstall } from "@/lib/install";

const Icon = ({ as: I }) => <I className="inline h-4 w-4 -translate-y-0.5" />;

const IosSteps = () => (
  <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm" data-testid="install-ios-steps">
    <li>Tap the <b>Share</b> button <Icon as={Share} /> (Safari&apos;s toolbar, or the address bar in Chrome).</li>
    <li>Scroll down and tap <b>Add to Home Screen</b> <Icon as={SquarePlus} />.</li>
    <li>Tap <b>Add</b>. My Boat Prep appears on your Home Screen.</li>
  </ol>
);

const MacSteps = () => (
  <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm" data-testid="install-mac-steps">
    <li>In Safari&apos;s menu bar, click <b>File</b> (or the <b>Share</b> button <Icon as={Share} />).</li>
    <li>Click <b>Add to Dock</b>, then <b>Add</b>. My Boat Prep opens from your Dock like an app.</li>
  </ol>
);

const OtherSteps = () => (
  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm" data-testid="install-other-steps">
    <li><b>Chrome or Edge on a computer:</b> click the install icon at the right of the address bar, or the browser menu, then <b>Install My Boat Prep</b>.</li>
    <li><b>Android:</b> in Chrome tap the menu <b>⋮</b>, then <b>Add to Home screen</b> or <b>Install app</b>.</li>
    <li><b>iPhone or iPad:</b> open myboatprep.com in Safari, tap <b>Share</b> <Icon as={Share} />, then <b>Add to Home Screen</b>.</li>
  </ul>
);

// The right way to install on this device: Chrome/Edge's own install, iPhone/iPad or Mac Safari steps, else all the options.
// onDone(true) once installed; onDone(false) if the skipper said no to the browser's install.
export const InstallSteps = ({ onDone, testId = "install" }) => {
  if (canPrompt()) return (
    <button type="button" className="btn-solid h-11 w-full justify-center gap-2" onClick={async () => onDone?.(await promptInstall())} data-testid={`${testId}-install-btn`}>
      <Download className="h-4 w-4" /> Install My Boat Prep
    </button>
  );
  if (isIos()) return <IosSteps />;
  if (isMacSafari()) return <MacSteps />;
  return <OtherSteps />;
};
