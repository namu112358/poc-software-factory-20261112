/** 狭い画面（スマートフォン）の幅の上限（px）。これより狭いときだけ、押せる範囲を広げる。 */
export const NARROW_MAX_WIDTH = 599;

/** 指で押せる大きさの下限（px）。 */
export const TOUCH_TARGET_PX = 44;

/**
 * 狭い画面で、リンクを指で押しやすくする CSS。
 * ボタン・入力欄・選択欄・チェックボックスは、デザインシステムの部品が自分で 44px 以上・文字 16px にする
 * （design-system/ の各部品の「狭い画面」の Story で確かめている）。ここでは部品でないリンクだけを広げる。
 * リンクは、ナビ・表・リストの中と、段落にそれだけで置かれたもの・フォームの直下のものを広げる（文中のリンクは対象外）。
 * 広い画面には効かない。フォーカスの枠は変えない。
 */
export const TOUCH_CSS =
  `@media (max-width:${NARROW_MAX_WIDTH}px){` +
  `nav a,td a,th a,li a,p>a:only-child,form>a{display:inline-flex;align-items:center;min-height:${TOUCH_TARGET_PX}px;min-width:${TOUCH_TARGET_PX}px}` +
  `header{gap:12px 12px!important}` +
  `}`;
