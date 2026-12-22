import { AlarmClock } from "lucide-react";
import { COPY } from "../lib/copy.js";

/**
 * "השרת מתעורר..." line shown while a slow (cold-start) request is waiting.
 * Always rendered so the aria-live region exists before the text appears; `hidden` until `show`.
 */
export function WakingLine({ show, testId, id }) {
  return (
    <p id={id} hidden={!show} className="mt-1.5" aria-live="polite" data-testid={testId}>
      {show && (
        <span className="flex items-center justify-center gap-1.5 text-xs font-bold text-purple">
          <AlarmClock className="size-3.5 shrink-0" />
          {COPY.waking}
        </span>
      )}
    </p>
  );
}
