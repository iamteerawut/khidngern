"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { cx, iconButton } from "@/lib/ui";

interface Props {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Pinned to the bottom of the sheet, e.g. the primary action. */
  footer?: ReactNode;
  /** Pinned above the footer, outside the scrolling body. */
  dock?: ReactNode;
  /** Wider on tablets and landscape phones, for sheets that lay out in two columns. */
  wide?: boolean;
  /** Change this number to scroll the sheet back to the top (e.g. after "save and add another"). */
  topSignal?: number;
  /** Another sheet is open on top. Stay mounted so scroll and filters survive, but ignore input. */
  covered?: boolean;
}

const EXIT_MS = 200;
const DISMISS_DISTANCE = 100; // px dragged down to dismiss
const DISMISS_SPEED = 0.6; // px/ms flick

export function Sheet({ title, onClose, children, footer, dock, wide, topSignal, covered }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (topSignal) scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [topSignal]);
  const [closing, setClosing] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; at: number } | null>(null);

  // Slide out, then tell the parent. A timer (not animationend) so reduced-motion still closes.
  const dismiss = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, EXIT_MS);
  }, [closing, onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (covered) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      dismiss();
    };
    dialog.addEventListener("cancel", onCancel);

    // Safari does not yet support closedby="any", so light-dismiss is restored by hand.
    const outside = (e: globalThis.PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: Event) => {
      pressedOutside = outside(e as globalThis.PointerEvent);
    };
    const onUp = (e: Event) => {
      if (pressedOutside && outside(e as globalThis.PointerEvent)) dismiss();
    };
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
    }
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [covered, dismiss]);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, at: Date.now() };
    setDrag(0);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (start.current) setDrag(Math.max(0, e.clientY - start.current.y));
  };
  const onUp = () => {
    const s = start.current;
    start.current = null;
    if (!s || drag === null) return;
    const speed = drag / Math.max(1, Date.now() - s.at);
    setDrag(null);
    if (drag > DISMISS_DISTANCE || (speed > DISMISS_SPEED && drag > 30)) dismiss();
  };

  return (
    <dialog
      ref={ref}
      {...{ closedby: "any" }}
      aria-labelledby={titleId}
      className={cx(
        "khid-sheet fixed inset-x-0 top-auto bottom-0 z-11 mx-auto w-full max-h-[94dvh] max-w-[520px] animate-sheet-up flex-col overflow-hidden rounded-t-3xl bg-mist p-0 outline-none @container/sheet",
        "md:inset-y-0 md:my-auto md:h-fit md:max-h-[90dvh] md:rounded-3xl",
        wide ? "md:max-w-[720px]" : "md:max-w-[520px]",
        closing && "translate-y-full",
        covered && "invisible",
      )}
      style={{
        transform: closing ? "translateY(100%)" : drag ? `translateY(${drag}px)` : undefined,
        transition: drag !== null ? "none" : `transform ${EXIT_MS}ms ease-in`,
      }}
    >
      <div className="shrink-0 cursor-grab touch-none px-4 pb-1 pt-2.5 [@media(max-height:500px)]:pb-0 [@media(max-height:500px)]:pt-1.5" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="mx-auto h-[5px] w-11 rounded-full bg-[#c6cfcb]" />
      </div>
      <div className="mb-2 flex shrink-0 items-center px-4 [@media(max-height:500px)]:mb-1">
        <h1 id={titleId} className="flex-1 text-xl font-bold">{title}</h1>
        <button type="button" className={iconButton} onClick={dismiss} aria-label={t.close}><FontAwesomeIcon icon={faXmark} /></button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3">{children}</div>
      {dock && <div className="shrink-0 bg-mist px-4 pb-1 pt-1">{dock}</div>}
      {footer && <div className="shrink-0 border-t border-line bg-mist px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </dialog>
  );
}
