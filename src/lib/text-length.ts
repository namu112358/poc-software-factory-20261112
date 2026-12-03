// 文字の数え方。絵文字なども 1 文字と数えるため、UTF-16 の長さではなくコードポイントの数で数える。

/** 文字列の、見た目の文字（コードポイント）の数。 */
export function countCodePoints(text: string): number {
  return Array.from(text).length;
}
