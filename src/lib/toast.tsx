"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

export interface ToastAction {
  label: string;
  run: () => void;
}

type Toast = (message: string, action?: ToastAction) => void;

const Ctx = createContext<Toast | null>(null);

/** A short message at the bottom of the screen, optionally with one action (e.g. Undo). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ message: string; action?: ToastAction; show: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback<Toast>((message, action) => {
    clearTimeout(timer.current);
    setState({ message, action, show: true });
    timer.current = setTimeout(() => setState((s) => s && { ...s, show: false }), action ? 6000 : 2200);
  }, []);

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div
        className={cx(
          "fixed bottom-24 left-1/2 z-30 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3.5 rounded-[14px] bg-ink py-2.5 pl-[18px] pr-2.5 text-white transition duration-200",
          state?.show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
        )}
        role="status"
        aria-live="polite"
      >
        <span>{state?.message}</span>
        {state?.action && (
          <button className="shrink-0 rounded-[10px] px-2.5 py-2 font-bold text-sun" onClick={() => { state.action?.run(); setState({ ...state, show: false }); }}>
            {state.action.label}
          </button>
        )}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useToast must be used inside <ToastProvider>");
  return v;
}
