import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NARROW_MAX_WIDTH, TOUCH_CSS, TOUCH_TARGET_PX } from "../src/lib/touch-css.ts";

// ボタン・入力欄・選択欄・チェックボックスの押せる大きさ（44px・文字 16px。#486）と、入力欄が画面の幅を超えないこと（#502）は、
// デザインシステムの部品が持つ。確かめは design-system/ の Button・Input・InlineSelect・Checkbox の「狭い画面」の Story（play）。
describe("狭い画面の押せる範囲（#486）", () => {
  it("すべての指定は狭い画面の条件の中だけにあり、広い画面には効かない", () => {
    assert.ok(TOUCH_CSS.startsWith(`@media (max-width:${NARROW_MAX_WIDTH}px){`));
    assert.ok(TOUCH_CSS.endsWith("}}"));
    assert.equal(TOUCH_CSS.split("@media").length, 2);
  });
  it("段落にそれだけで置かれたリンクと、フォームの直下のリンクも 44px 以上にする", () => {
    const rule = TOUCH_CSS.split("}").find((r) => r.includes("nav a"));
    assert.ok(rule);
    // 指定は「（@media の条件の {）選択子 { 宣言」の形。選択子は、宣言の { の直前の部分。
    const parts = rule.split("{");
    const selectors = parts[parts.length - 2].split(",");
    assert.ok(selectors.includes("p>a:only-child"));
    assert.ok(selectors.includes("form>a"));
    assert.match(rule, new RegExp(`min-height:${TOUCH_TARGET_PX}px`));
  });
  it("フォーカスの枠を消さない", () => {
    assert.doesNotMatch(TOUCH_CSS, /outline/);
  });
});
