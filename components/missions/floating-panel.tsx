"use client";

/*
 * Floating side panels (photo review, notifications, new / edit mission): the panel sits 12px in from
 * the top, right and bottom of the window with rounded corners and a soft shadow, over a subtle overlay
 * that dims the page (clicking it closes the panel). The Compare bar above the page isn't dimmed.
 */

/** SheetContent classes for a floating panel; pass the width as a Tailwind class (e.g. "!w-[440px]"). */
export const floatingPanel = (width: string) =>
  `!top-[calc(2.75rem+12px)] !right-3 !h-[calc(100vh-2.75rem-24px)] ${width} !max-w-[calc(100vw-24px)] gap-0 overflow-hidden rounded-2xl border border-border bg-background p-0 shadow-[0_24px_48px_rgba(15,23,42,0.18),0_4px_12px_rgba(15,23,42,0.08)] [&>button:last-child]:hidden`;

/** The page overlay behind a floating panel. Render it next to the Sheet while the panel is open. */
export function PanelOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <div aria-hidden onClick={onClose} className="ev-overlay fixed inset-x-0 top-11 bottom-0 z-40 bg-[rgba(15,23,42,0.24)]" />;
}

/** The small "esc" key hint shown next to a panel's close button. */
export function EscHint() {
  return <kbd className="rounded-md border border-border bg-background-muted px-1.5 py-0.5 font-sans text-xs leading-4 text-muted-foreground">esc</kbd>;
}
