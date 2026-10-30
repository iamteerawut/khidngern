import assert from "node:assert/strict";
import { test } from "node:test";
import { installKind, type InstallState } from "./install-kind.ts";

const state = (over: Partial<InstallState> = {}): InstallState => ({ installed: false, hasPrompt: false, ios: false, ...over });

test("one-tap install when the browser allows it, even on an iPhone-like browser", () => {
  assert.equal(installKind(state({ hasPrompt: true })), "prompt");
  assert.equal(installKind(state({ hasPrompt: true, ios: true })), "prompt");
});

test("iPhone gets the steps, since Safari has no install button", () => {
  assert.equal(installKind(state({ ios: true })), "ios");
});

test("any other browser is pointed to its own menu", () => {
  assert.equal(installKind(state()), "manual");
});

test("nothing is offered once the app is installed", () => {
  assert.equal(installKind(state({ installed: true, hasPrompt: true })), "none");
  assert.equal(installKind(state({ installed: true, ios: true })), "none");
});
