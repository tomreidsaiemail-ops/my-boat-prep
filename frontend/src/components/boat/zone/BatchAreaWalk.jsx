import { ANOTHER_LINES, reviewLines, SCAN_LINES, WalkButton, WalkList, WalkSection } from "@/components/boat/zone/BatchWalk";
import { ShowMe } from "@/components/boat/welcome/WelcomeHelp";

// The Galley scan's yellow walkthrough: the first cupboard step by step, then how to carry on, then reviewing (stage: scan -> another -> review).
// marks: name = cupboard picked or typed (tick 1), where = location typed (tick 2), photo = photo chosen (tick 4); both make step 5 bold.
// onShowMe: step 1's { label, onClick }: "Show me" picks the Cutlery Drawer, then "Undo" puts it back.
export const BatchAreaWalk = ({ stage, shown, marks, count, onToggle, onDone, onShowMe }) => (
  <div className="flex flex-col gap-2" data-testid="batch-area-walk">
    <WalkSection title="Batch Magic Scanning Instructions" open={shown.scan} onToggle={() => onToggle("scan")} testId="batch-area-walk-scan">
      <WalkList lines={[<>{SCAN_LINES[0]}{onShowMe && <ShowMe onClick={onShowMe.onClick} testId="batch-area-walk-show-cutlery-btn">{onShowMe.label}</ShowMe>}</>, ...SCAN_LINES.slice(1)]} numbered testId="batch-area-walk-scan-list"
        ticks={[marks.name && 0, marks.where && 1, marks.photo && 3].filter((i) => i !== false)} bold={marks.where && marks.photo ? [4] : []} />
    </WalkSection>
    {stage !== "scan" && (
      <WalkSection title="Adding another cupboard" open={shown.another} onToggle={() => onToggle("another")} testId="batch-area-walk-another">
        <WalkList lines={ANOTHER_LINES} />
        {stage === "another" && <WalkButton onClick={onDone} testId="batch-area-walk-done">OK.  I got all that, I know how to batch magic scan!</WalkButton>}
      </WalkSection>
    )}
    {stage === "review" && (
      <WalkSection title="Reviewing the batch" open={shown.review} onToggle={() => onToggle("review")} testId="batch-area-walk-review">
        <WalkList lines={reviewLines(count)} testId="batch-area-walk-review-list" />
      </WalkSection>
    )}
  </div>
);
