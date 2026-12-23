/** Shared Tailwind class recipes, so long utility strings live in one place. */

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

type ButtonVariant = "primary" | "white" | "dark" | "danger" | "destructive";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-jade text-white shadow-[0_4px_12px_color-mix(in_oklab,var(--color-jade)_22%,transparent)] disabled:bg-line disabled:text-ink-soft disabled:shadow-none",
  white: "bg-white disabled:opacity-50",
  dark: "bg-ink text-white disabled:opacity-50",
  danger: "mt-1.5 bg-signal-soft text-signal disabled:opacity-50",
  destructive: "bg-signal text-white disabled:opacity-50",
};

export const button = (variant: ButtonVariant, opts: { block?: boolean; grow?: boolean; compact?: boolean } = {}) =>
  cx(
    "flex items-center justify-center gap-2 rounded-2xl px-5 text-center text-base font-bold disabled:cursor-not-allowed",
    opts.compact ? "h-[50px]" : "h-14",
    BUTTON_VARIANTS[variant],
    opts.block && "w-full",
    opts.grow && "flex-1",
  );

export const iconButton = "grid size-12 shrink-0 place-items-center rounded-[14px] bg-white text-lg";

export const chip = (on: boolean, kind: "avatar" | "text" = "avatar") =>
  cx(
    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-[1.5px] py-1.5 font-medium",
    kind === "avatar" ? "pl-[7px] pr-4" : "px-4",
    on ? "border-jade bg-jade-soft" : "border-line bg-white",
  );

export const textInputBase =
  "min-h-[50px] rounded-[14px] border-[1.5px] border-line bg-white px-4 py-3 text-base focus:border-jade focus:outline-none focus:ring-[3px] focus:ring-jade/20 disabled:bg-mist disabled:text-ink-soft";
export const textInput = `w-full ${textInputBase}`;

export const currencySelect = cx(
  "inline-flex min-h-11 min-w-48 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-sun-soft px-4 py-2",
  "font-sans text-base font-semibold text-sun-ink outline-none",
  "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-jade",
);

export const scrollRow = "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1.5 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export const fieldLabel = "mx-0.5 mb-2 mt-3.5 flex items-center justify-between text-sm font-medium text-ink-soft";
/** Section titles outrank the day labels and row text beneath them; a second span in the head is a quiet hint. */
export const sectionHead = "mx-0.5 mb-2 mt-4 flex items-center justify-between text-base font-semibold";
export const hint = "text-sm font-normal text-ink-soft";
/** Ellipsis that doesn't shave Thai tone marks or descenders (overflow:hidden clips at the line box). */
export const ellipsis = "truncate -my-[3px] py-[3px]";
export const card = "mb-3 block w-full rounded-[18px] bg-white p-[18px]";
/** Text link with a 44px-tall hit area that doesn't change the layout (the padding is cancelled by the margin). */
export const textLink = "-mx-1 -my-2.5 px-1 py-2.5 font-semibold text-jade-deep";
/** A `<details>` row for things most people rarely need: `disclosureRow` on the summary, `disclosureIcon` on its chevron. */
export const disclosureRow =
  "flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-[14px] px-0.5 text-sm font-medium text-ink-soft [&::-webkit-details-marker]:hidden";
export const disclosureIcon = "text-xs transition-transform group-open:rotate-90 motion-reduce:transition-none";
export const emptyMsg = "py-7 text-center text-ink-soft";

export const rows = "flex flex-col gap-px overflow-hidden rounded-2xl bg-line";
export const row = "flex min-h-16 w-full items-center gap-3 bg-white px-3.5 py-3 text-left";
export const bottomBar =
  "fixed inset-x-0 bottom-0 z-5 mx-auto flex max-w-[520px] gap-2.5 bg-linear-to-b from-transparent to-mist to-30% pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5";
// Side and top padding grow to clear the notch (landscape) and the status bar (installed app).
export const pageShell = "mx-auto max-w-[520px] pb-32 pt-[max(1rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]";
