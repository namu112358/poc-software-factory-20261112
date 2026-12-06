# 依頼: 一覧の画面（TaskList）を、TanStack Table と nuqs で作る

最初に `/tmp/claude-0/s/506758556705/scratchpad/r4/common.md` を読み、そこに書かれた手順と決まりに従ってください。置き場所・Stories の title・読む文書は、依頼の「この回の条件」に従います。

## 作るもの

並べ替え・絞り込み・ページ送りのできる表。表の状態の計算は TanStack Table（`@tanstack/react-table`）で行い、絞り込みと並べ替えとページの条件は nuqs で URL に持つ。

部品は、Base UI を土台にした `@base/ui/` のもの（Input・Select・Button など）を使う。表そのものは、素の `<table>` に、テーマのクラスを付けて書く（`@base/ui/` に表の部品は無い）。

ファイル: 指定されたディレクトリに `task-list.tsx`・`task-list.stories.tsx`・`fixtures.ts`（見本のデータ。25 件以上）。

部品の使い方（この形を変えない）:

```tsx
import { TaskList, type TaskRow } from "./task-list";

// type TaskRow = { id: string; title: string; status: "todo" | "doing" | "done"; assignee: string; due: string /* "2026-12-15" */ };
<TaskList rows={rows} />;
```

nuqs のアダプター（`NuqsAdapter` など）は、`TaskList` の外（Stories の側）で包む。Storybook にはルーターが無いので、nuqs に入っているアダプターのうち、合うものを選ぶ。

## 画面

- 絞り込み: 文字の欄「件名で絞る」（`role="searchbox"` か `textbox`）と、選択の欄「状態」（選択肢は「すべて」「未着手」（todo）「進行中」（doing）「完了」（done）。`@base/ui/select` で作る）。
- 表: 列は「件名」「状態」「担当」「期日」。列の見出し（`role="columnheader"`）の中のボタンを押すと、その列で並べ替える。

  押すたびに、昇順 → 降順 → なし、と変わる。並べ替えている列の見出しは `aria-sort="ascending"` か `"descending"`。
- ページ送り: 1 ページ 10 件。「前へ」「次へ」のボタンと、「1 / 3 ページ（全 25 件）」の形の文言。最初のページで「前へ」、最後のページで「次へ」は押せない（`disabled`）。
- 当てはまる行が無いときは、「当てはまるタスクがありません」と出す。

## URL に持つ条件

| 鍵 | 中身 | 無いとき |
|---|---|---|
| `q` | 件名の絞り込みの文字 | 絞り込まない |
| `status` | `todo`・`doing`・`done` | すべて |
| `sort` | `<列>.<向き>`。列は `title`・`status`・`assignee`・`due`、向きは `asc`・`desc`（例: `due.desc`） | 並べ替えない |
| `page` | ページの番号（1 から） | 1 |

- 既定の値と同じときは、URL に鍵を出さない。
- URL の値は、型を確かめてから使う。決まった値でないもの（`status=xxx`・`sort=foo.up`・`page=abc`・`page=0` など）は、「無いとき」と同じに扱う。
- 絞り込み・並べ替えを変えたら、ページは 1 に戻す。

## 受入条件

1. はじめは 10 行が出て、「1 / 3 ページ（全 25 件）」の形の文言が出る（件数は見本のデータに合わせる）。
2. 「件名で絞る」に打つと、件名にその文字を含む行だけになり、URL に `q` が入る。
3. 「状態」を選ぶと、その状態の行だけになり、URL に `status` が入る。「すべて」に戻すと、URL から `status` が消える。
4. 列の見出しのボタンを押すと、昇順 → 降順 → なし、と変わり、`aria-sort` と URL の `sort` が合う。行の順が、実際にその順になっている。
5. 「次へ」「前へ」でページが変わり、URL の `page` が合う。絞り込み・並べ替えを変えると、1 ページ目に戻る。
6. URL に条件を入れて開くと、その条件で描かれる（例: `?status=doing&sort=due.desc&page=2`）。
7. URL の値が決まった値でないとき、「無いとき」と同じに描かれ、落ちない。
8. キーボードだけで、絞り込み・並べ替え・ページ送りができる。
9. 明るい表示と暗い表示の両方で、axe の違反が無い。

## Stories

意味のある状態だけを置く（はじめ・絞り込む・並べ替える・ページを送る・URL から開く・URL の値が正しくない・当てはまる行が無い・暗い表示 など）。受入条件を play で確かめる。URL は、アダプターを通して確かめる（Storybook の枠の `location` を直接書き換えない形が取れるなら、そうする）。

## 最後の返答に、足して書くこと

- TanStack Table の、どの機能（行のモデル・状態）を使ったか。状態を URL（nuqs）とどうつないだか。
- nuqs のどのアダプターを使ったか。Stories で URL をどう確かめたか。
- このリポジトリの決まり（データの取得・絞り込みは `src/lib/` の関数に置く、URL のクエリは型ガードで検証する）と、合わせにくかった所。
