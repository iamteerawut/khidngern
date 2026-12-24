import assert from "node:assert/strict";
import { test } from "node:test";
import { liveUrl, watchTrip } from "./live-trip.ts";

test("live URLs follow the configured API host or local origin", () => {
  assert.equal(liveUrl("/api/trips/t", "http://localhost:3000"), "ws://localhost:3000/api/trips/t/live");
  assert.equal(liveUrl("https://sync.example/api/trips/t", "https://app.example"), "wss://sync.example/api/trips/t/live");
});

test("refresh after subscribing, on changes and after reconnect; ignore old sockets", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sockets: WebSocket[] = [];
  let checks = 0;
  const stop = watchTrip("ws://localhost/live", () => { checks++; }, () => {
    const ws = { close: t.mock.fn() } as unknown as WebSocket;
    sockets.push(ws);
    return ws;
  });
  const first = sockets[0];
  first.onopen?.(new Event("open"));
  first.onmessage?.(new MessageEvent("message", { data: "ignored" }));
  first.onmessage?.(new MessageEvent("message", { data: "changed" }));
  assert.equal(checks, 2);
  first.onclose?.({} as CloseEvent);
  assert.equal(checks, 3); // Immediate HTTP fallback while disconnected.
  t.mock.timers.tick(3000);
  assert.equal(sockets.length, 2);
  sockets[1].onopen?.(new Event("open"));
  first.onmessage?.(new MessageEvent("message", { data: "changed" }));
  assert.equal(checks, 4);
  stop();
  sockets[1].onclose?.({} as CloseEvent);
  t.mock.timers.tick(120_000);
  assert.equal(sockets.length, 2);
  assert.equal(checks, 4);
});

test("a blocked WebSocket still checks by HTTP and stops when hidden", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let checks = 0;
  const stop = watchTrip("ws://localhost/live", () => { checks++; }, () => { throw new Error("blocked"); });
  assert.equal(checks, 1);
  t.mock.timers.tick(60_000);
  assert.ok(checks >= 2);
  stop();
  const before = checks;
  t.mock.timers.tick(120_000);
  assert.equal(checks, before);
});

test("a stalled handshake falls back to HTTP and cannot take over after timeout", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const close = t.mock.fn();
  const ws = { close } as unknown as WebSocket;
  const check = t.mock.fn();
  const stop = watchTrip("ws://localhost/live", check, () => ws);
  t.mock.timers.tick(8000);
  assert.equal(close.mock.callCount(), 1);
  ws.onopen?.(new Event("open"));
  ws.onclose?.({} as CloseEvent);
  assert.equal(check.mock.callCount(), 1);
  stop();
});
