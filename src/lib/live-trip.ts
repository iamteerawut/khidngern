export function liveUrl(apiUrl: string, origin: string) {
  const url = new URL(`${apiUrl}/live`, origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}

/** Watch one visible trip. Only HTTP snapshots, never socket messages, supply trip data. */
export function watchTrip(url: string, check: () => void, connect = (url: string) => new WebSocket(url)) {
  let socket: WebSocket | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let delay = 1000;

  function retry() {
    socket = undefined;
    clearTimeout(timer);
    // Also works against older Workers or networks that block upgrades.
    check();
    timer = setTimeout(open, delay + Math.random() * 500);
    delay = Math.min(delay * 2, 60_000);
  }

  function open() {
    let ws: WebSocket;
    try {
      ws = connect(url);
    } catch {
      retry();
      return;
    }
    socket = ws;
    timer = setTimeout(() => {
      retry();
      ws.close();
    }, 8000);
    ws.onopen = () => {
      if (socket !== ws) return;
      clearTimeout(timer);
      delay = 1000;
      check(); // Catch changes between the initial GET and subscription.
    };
    ws.onmessage = (event) => {
      if (socket === ws && event.data === "changed") check();
    };
    ws.onclose = () => {
      if (socket === ws) retry();
    };
  }

  open();
  return () => {
    clearTimeout(timer);
    const current = socket;
    socket = undefined;
    current?.close();
  };
}
