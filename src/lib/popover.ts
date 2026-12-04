/** CSS `anchor-name` from React `useId()`, which often includes colons. */
export function cssAnchorName(id: string) {
  const ident = id.replace(/[^a-zA-Z0-9_-]/g, "");
  return `--a${ident || "0"}`;
}

/** Sit the popover under `anchor` when CSS anchor positioning is missing (Firefox). */
export function placePopover(panel: HTMLElement, anchor: HTMLElement) {
  if (typeof CSS !== "undefined" && CSS.supports("position-area: block-end")) return;
  const gap = 8;
  const r = anchor.getBoundingClientRect();
  panel.style.position = "fixed";
  panel.style.inset = "auto";
  panel.style.margin = "0";
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  let top = r.bottom + gap;
  let left = Math.min(r.left, window.innerWidth - w - gap);
  if (top + h > window.innerHeight - gap) top = Math.max(gap, r.top - h - gap);
  if (left < gap) left = gap;
  panel.style.top = `${top}px`;
  panel.style.left = `${left}px`;
}

/** Open a popover tied to `source` so CSS `position-area` has an invoker; then place it. */
export function showAnchoredPopover(panel: HTMLElement, source: HTMLElement) {
  const show = panel.showPopover as (options?: { source?: Element }) => void;
  try {
    show.call(panel, { source });
  } catch {
    panel.showPopover();
  }
  placePopover(panel, source);
}
