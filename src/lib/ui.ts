/** Shared Tailwind class recipes, so long utility strings live in one place. */

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

type ButtonVariant = "primary" | "white" | "dark" | "danger" | "destructive";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-jade text-white disabled:bg-line disabled:text-ink-soft",
  white: "bg-white disabled:opacity-50",
  dark: "bg-ink text-white disabled:opacity-50",
  danger: "bg-signal-soft text-signal disabled:opacity-50",
  destructive: "bg-signal text-white disabled:opacity-50",
};

export const button = (variant: ButtonVariant, opts: { block?: boolean; grow?: boolean; compact?: boolean } = {}) =>
  cx(
    "flex items-center justify-center gap-2 rounded-xl px-4 text-center text-sm font-semibold disabled:cursor-not-allowed",
    opts.compact ? "h-11" : "h-12",
    BUTTON_VARIANTS[variant],
    opts.block && "w-full",
    opts.grow && "flex-1",
  );

export const iconButton = "grid size-11 shrink-0 place-items-center rounded-xl bg-white text-base";

export const chip = (on: boolean, kind: "avatar" | "text" = "avatar") =>
  cx(
    "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border py-1 text-sm font-medium",
    kind === "avatar" ? "pl-1.5 pr-3" : "px-3",
    on ? "border-jade bg-jade-soft" : "border-line bg-white",
  );

export const textInputBase =
  "min-h-11 rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-jade focus:outline-none focus:ring-2 focus:ring-jade/20 disabled:bg-mist disabled:text-ink-soft";
export const textInput = `w-full ${textInputBase}`;

export const currencySelect = cx(
  "inline-flex min-h-11 min-w-44 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-sun-soft px-3 py-1.5",
  "font-sans text-sm font-semibold text-sun-ink outline-none",
  "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-jade",
);

export const scrollRow = "-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export const fieldLabel = "mb-1 mt-2.5 flex items-center justify-between text-xs font-medium text-ink-soft";
export const sectionHead = "mb-1.5 mt-3 flex items-center justify-between text-sm font-semibold";
export const hint = "text-xs font-normal text-ink-soft";
export const ellipsis = "truncate -my-[3px] py-[3px]";
export const card = "mb-2 block w-full rounded-xl bg-white p-3";
export const textLink = "-mx-1 -my-2 px-1 py-2 text-sm font-semibold text-jade-deep";
export const disclosureRow =
  "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-0.5 text-sm font-medium text-ink-soft [&::-webkit-details-marker]:hidden";
export const disclosureIcon = "text-xs transition-transform group-open:rotate-90 motion-reduce:transition-none";
export const emptyMsg = "py-5 text-center text-sm text-ink-soft";

export const rows = "flex flex-col gap-px overflow-hidden rounded-xl bg-line";
export const row = "flex min-h-12 w-full items-center gap-2.5 bg-white px-3 py-2 text-left";
export const bottomBar =
  "fixed inset-x-0 bottom-0 z-5 mx-auto flex max-w-[520px] gap-2 bg-linear-to-b from-transparent to-mist to-30% pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5";
export const pageShell = "mx-auto max-w-[520px] pb-24 pt-[max(0.75rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]";
