import { CircleAlert } from "lucide-react";

/** Inline red error under a field (PRODUCT.md 6.3). Always rendered so aria-describedby has a target. */
export function FieldError({ id, message, testId }) {
  return (
    <p id={id} role="alert" hidden={!message} className="mt-1.5" data-testid={testId}>
      {message && (
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-coral-dark">
          <CircleAlert className="size-4 shrink-0" />
          {message}
        </span>
      )}
    </p>
  );
}
