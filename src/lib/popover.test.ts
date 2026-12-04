import assert from "node:assert/strict";
import { test } from "node:test";
import { cssAnchorName } from "./popover.ts";

test("cssAnchorName is a dashed ident even when React useId includes colons", () => {
  assert.equal(cssAnchorName(":r1:"), "--ar1");
  assert.equal(cssAnchorName("_R_0_"), "--a_R_0_");
  assert.equal(cssAnchorName("!!!"), "--a0");
});
