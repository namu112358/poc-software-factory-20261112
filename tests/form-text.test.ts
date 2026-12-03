import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formText } from "../src/lib/form-text.ts";

describe("formText（フォームの欄の値を文字列で取り出す）", () => {
  it("文字の値は、そのまま返す", () => {
    const data = new FormData();
    data.set("title", "買い物");
    assert.equal(formText(data, "title"), "買い物");
  });

  it("欄が無いときは、空の文字列を返す", () => {
    assert.equal(formText(new FormData(), "title"), "");
  });

  it("ファイルが入っていたときは、空の文字列を返す", () => {
    const data = new FormData();
    data.set("title", new File(["x"], "x.txt"));
    assert.equal(formText(data, "title"), "");
  });
});
