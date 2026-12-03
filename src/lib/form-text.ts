/**
 * フォームの欄の値を文字列で取り出す。
 * 欄が無いとき・文字でない値（ファイル）のときは、空の文字列にする。
 */
export function formText(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}
