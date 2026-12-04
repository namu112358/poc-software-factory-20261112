# 依頼: 打って絞り込める選択の欄（ComboboxField）を作る

最初に `/tmp/claude-0/s/506758556705/scratchpad/r4/common.md` を読み、そこに書かれた手順と決まりに従ってください。土台・置き場所・Stories の title・読む文書は、依頼の「この回の条件」に従います。

## 作るもの

担当の係などを、名前を打って絞り込みながら 1 つ選ぶ欄。土台の `ui/combobox`（と、要れば `ui/field`・`ui/label`）で作る。

ファイル: 指定されたディレクトリに `combobox-field.tsx` と `combobox-field.stories.tsx`。

部品の使い方（この形を変えない）:

```tsx
import { ComboboxField } from "./combobox-field";

<ComboboxField
  label="担当" // 欄の名前。目に見えるラベルとして出し、欄の読み上げの名前になる
  items={[
    { value: "dev", label: "開発の係" },
    { value: "sales", label: "営業の係" },
  ]}
  value={value} // string | null（選んだ項目の value。未選択は null）。省くと部品が自分で持つ
  defaultValue={null} // 省ける
  onValueChange={(value: string | null) => {}} // 選んだとき・消したときに呼ばれる
  placeholder="名前で探す" // 省ける
  emptyText="該当する候補がありません" // 省ける。既定はこの文言
  disabled={false} // 省ける
/>;
```

## 受入条件

1. 欄は `role="combobox"` の入力（`<input>`）で、読み上げの名前が `label` の文言になる。候補が開いている間も、同じ名前で見つかる。
2. 欄に文字を打つと候補の一覧（`role="listbox"`、項目は `role="option"`）が出て、`label` に打った文字を含む項目だけに絞られる。
3. ↓ キーで候補に移り、Enter キーで選べる。選ぶと `onValueChange` がその項目の `value` で 1 回呼ばれ、欄にその項目の `label` が入り、候補が閉じる。
4. 候補をマウスで押しても選べる。
5. Esc キーで候補が閉じる。フォーカスは欄に残る。`onValueChange` は呼ばれない。
6. 当てはまる項目が無いとき、`emptyText` の文言が見える。
7. `disabled` のとき、欄に打てず、候補が開かない。
8. `value` を渡したとき、欄にその項目の `label` が入っている。
9. 明るい表示と暗い表示の両方で、候補を開いた状態で、axe の違反が無い。

## Stories

意味のある状態だけを置く（ふつう・絞り込む・キーボードで選ぶ・当てはまる項目が無い・押せない・暗い表示 など）。受入条件を play で確かめる。
