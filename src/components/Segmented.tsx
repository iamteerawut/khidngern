import { cx } from "@/lib/ui";

interface Props<T extends string> {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  /** Stretch to the full width, with equal buttons. */
  fill?: boolean;
}

/** A row of mutually exclusive choices (a radio group that looks like one control). */
export function Segmented<T extends string>({ options, value, onChange, label, fill }: Props<T>) {
  return (
    <div className={cx("rounded-full border border-line bg-white p-[3px]", fill ? "flex w-full" : "inline-flex")} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "h-11 rounded-full px-3 text-center text-sm font-semibold",
            fill ? "min-w-0 flex-1 px-1" : "min-w-12",
            value === o.id ? "bg-ink text-white" : "text-ink-soft",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
