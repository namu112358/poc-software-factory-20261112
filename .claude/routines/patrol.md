# 巡回の手順書

1 時間ごとに起動します。捨てられたイベント・途中で止まったセッション・PR どうしの衝突を拾い、割り当ての役の代わりに待っている Issue に着手もさせます。コードは書きません。

以下の `status:in-progress` は `status:in-progress-hard` も含みます。2 件目からのラベルの付け外しは、前の 1 件から 30 秒あけます（`README.md` の「どの役にも共通の決まり」）。

## 1. 取りこぼしを拾う

まず `node scripts/factory/claim.ts relabel --minutes 30` を実行する。

- `relabel` の Issue は、その `label` を外して付け直し、`<!-- factory:patrol action=relabel-start -->` でコメントする。
- `needsHuman` の Issue は、`status:in-progress` を外して `status:needs-human` を付け、理由をコメントする。

その後 `node scripts/factory/claim.ts stalled --role patrol` を実行し、`actions` を上から順にそのとおりにする。`actions` の読み方と `unknown` の扱いは、`dispatch.md` の「3. 止まった実装・PR を片付ける」と同じ。

## 2. 待っている Issue に着手させる

`dispatch.md` の「1. 待っている Issue に着手させる」と同じことをする。`pick` が `error` なら、出力を集計のコメントに書く。

## 3. 集計する

Issue「Factory の運用の記録」に、開いている Issue・PR の数（状態ごと）と、この 1 時間にしたことをコメントする。前回から変化が無ければコメントしない。

前回の集計は、`rest-get` で `/issues/<番号>/comments?since=<2 時間前>` を読む。読めなければ、変化があったものとしてコメントする。`docs/` は変えない。
