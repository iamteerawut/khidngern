"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleNotch, faClone, faDownload } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { ToastAction } from "@/lib/toast";
import { button, cx } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  title: string;
  image: { filename: string; render: () => Promise<Blob> };
  toast: (msg: string, action?: ToastAction) => void;
  onClose: () => void;
}

/** Shows the settle-up receipt as a picture, to copy or save and send from there. */
export function ShareSheet({ title, image, toast, onClose }: Props) {
  const { t } = useI18n();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [failed, setFailed] = useState(false);

  // The picture is built once, when the sheet opens (the caller's `image` object is new on every render).
  const filename = image.filename;
  const render = useRef(image.render);
  useEffect(() => {
    let live = true;
    render.current().then(
      (b) => live && setBlob(b),
      () => live && setFailed(true),
    );
    return () => { live = false; };
  }, []);

  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // Exactly one clipboard item holding exactly one PNG. (Copying the on-screen <img> by hand also puts an
  // HTML snippet on the clipboard, and some apps then paste the picture twice.)
  const canCopy = typeof ClipboardItem !== "undefined" && typeof navigator !== "undefined" && !!navigator.clipboard?.write;
  const copy = async () => {
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast(t.imageCopied);
      onClose();
    } catch {
      toast(t.couldntCopyImage);
    }
  };
  const save = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  };

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="mb-4 flex min-h-40 items-center justify-center rounded-2xl border border-line bg-white p-2">
        {url ? (
          // A generated blob: picture; next/image only serves URLs it can optimise.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={t.slipImageAlt} draggable={false} className="pointer-events-none max-h-[46vh] w-auto max-w-full select-none rounded-lg [-webkit-touch-callout:none]" />
        ) : failed ? null : (
          <span className="inline-flex items-center gap-2 text-ink-soft" role="status"><FontAwesomeIcon icon={faCircleNotch} spin />{t.preparingImage}</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {canCopy && (
          <button className={button("primary")} disabled={!blob} onClick={copy}><FontAwesomeIcon icon={faClone} />{t.copyImage}</button>
        )}
        <button className={cx(button(canCopy ? "white" : "primary"), !canCopy && "col-span-2")} disabled={!url} onClick={save}><FontAwesomeIcon icon={faDownload} />{t.saveImage}</button>
      </div>
    </Sheet>
  );
}
