const APP_TITLE = "Khidngern · คิดเงิน";

/** Browser tab title for a trip that is already on this device. */
export function tripDocumentTitle(name: string) {
  const trimmed = name.trim();
  return trimmed ? `${trimmed} · Khidngern` : APP_TITLE;
}

/**
 * Keep the tab title after Next streams route metadata.
 * Local trips are not in the Worker snapshot, so the server title stays generic.
 */
export function keepDocumentTitle(title: string) {
  const apply = () => {
    if (document.title !== title) document.title = title;
  };
  apply();
  const head = document.head;
  const observer = new MutationObserver(apply);
  observer.observe(head, { childList: true, characterData: true, subtree: true });
  return () => observer.disconnect();
}
