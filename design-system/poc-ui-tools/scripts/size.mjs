// 画面に載る量を測る: 部品を 1 つだけ描く入り口をビルドし、JavaScript の大きさ（縮めた後・gzip の後）を出す。
// React を含めた合計と、React だけの入り口（土台なし）との差の、両方を出す。CSS は数えない。
// 使い方: npm run size（結果は表で出る。--json を付けると JSON でも出る）
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { build } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = `${root}size/.gen`;

const people = `[{ value: "a", label: "見本の係" }, { value: "b", label: "別の係" }]`;
const rows = `[{ id: "a", label: "見本 1" }, { id: "b", label: "見本 2" }]`;
const noop = "() => {}";

// [名前, 読む場所, 部品の名前, props]
const entries = [
  [
    "A1 入力のフォーム（Base UI）",
    "@/base/entry-form/entry-form",
    "EntryForm",
    `{ onSubmit: ${noop} }`,
  ],
  [
    "A1 入力のフォーム（ui-sdk）",
    "@/uisdk/entry-form/entry-form",
    "EntryForm",
    `{ onSubmit: ${noop} }`,
  ],
  [
    "A2 ダイアログ（Base UI）",
    "@/base/edit-dialog/edit-dialog",
    "EditDialog",
    `{ name: "見本", onSave: ${noop} }`,
  ],
  [
    "A2 ダイアログ（ui-sdk）",
    "@/uisdk/edit-dialog/edit-dialog",
    "EditDialog",
    `{ name: "見本", onSave: ${noop} }`,
  ],
  [
    "A3 コンボボックス（Base UI）",
    "@/base/combobox-field/combobox-field",
    "ComboboxField",
    `{ label: "担当", items: ${people} }`,
  ],
  [
    "A3 コンボボックス（ui-sdk）",
    "@/uisdk/combobox-field/combobox-field",
    "ComboboxField",
    `{ label: "担当", items: ${people} }`,
  ],
  [
    "A4 並べ替えの一覧（Base UI）",
    "@/base/sortable-list/sortable-list",
    "SortableList",
    `{ label: "並び", items: ${rows} }`,
  ],
  [
    "A4 並べ替えの一覧（ui-sdk）",
    "@/uisdk/sortable-list/sortable-list",
    "SortableList",
    `{ label: "並び", items: ${rows} }`,
  ],
  [
    "B 注文のフォーム（React Hook Form）",
    "@/forms/rhf/order-form",
    "OrderForm",
    `{ onSubmit: async () => ({ ok: true }) }`,
  ],
  [
    "B 注文のフォーム（TanStack Form）",
    "@/forms/tanstack/order-form",
    "OrderForm",
    `{ onSubmit: async () => ({ ok: true }) }`,
  ],
];

const alias = {
  "@base": `${root}shadcn/base`,
  "@uisdk": `${root}shadcn/uisdk`,
  "@": `${root}src`,
};

async function measure(file) {
  const result = await build({
    root,
    configFile: false,
    logLevel: "error",
    resolve: { alias },
    build: { write: false, minify: true, rollupOptions: { input: file } },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const code = outputs
    .flatMap((o) => o.output)
    .filter((chunk) => chunk.type === "chunk")
    .map((chunk) => chunk.code)
    .join("\n");
  return { raw: Buffer.byteLength(code), gzip: gzipSync(code).length };
}

mkdirSync(out, { recursive: true });
const head = `import { createElement } from "react";\nimport { createRoot } from "react-dom/client";\n`;
const mount = (what) => `createRoot(document.body).render(${what});\n`;

writeFileSync(`${out}/baseline.tsx`, head + mount(`createElement("p", null, "見本")`));
const baseline = await measure(`${out}/baseline.tsx`);

const kb = (n) => (n / 1024).toFixed(1);
const table = [
  { 名前: "React だけ（土台なし）", "縮めた後 kB": kb(baseline.raw), "gzip kB": kb(baseline.gzip) },
];
const json = [{ name: "baseline", ...baseline }];
for (const [name, from, component, props] of entries.filter(([name]) =>
  process.argv.slice(2).every((a) => a.startsWith("--") || name.includes(a)),
)) {
  const file = `${out}/entry-${json.length}.tsx`;
  writeFileSync(
    file,
    `${head}import { ${component} } from "${from}";\n` +
      mount(`createElement(${component}, ${props})`),
  );
  try {
    const size = await measure(file);
    table.push({
      名前: name,
      "縮めた後 kB": kb(size.raw),
      "gzip kB": kb(size.gzip),
      "React を除いた gzip kB": kb(size.gzip - baseline.gzip),
    });
    json.push({ name, ...size });
  } catch (error) {
    table.push({ 名前: name, "縮めた後 kB": `測れない: ${String(error).slice(0, 80)}` });
  }
}

// 土台の部品は共有されるので、A1〜A4 を 1 つの画面にまとめて載せたときの大きさも測る。
for (const [label, dir] of [
  ["A1〜A4 をまとめて（Base UI）", "base"],
  ["A1〜A4 をまとめて（ui-sdk）", "uisdk"],
]) {
  const parts = entries.filter(([, from]) => from.startsWith(`@/${dir}/`));
  const file = `${out}/all-${dir}.tsx`;
  writeFileSync(
    file,
    head +
      parts
        .map(([, from, component], i) => `import { ${component} as C${i} } from "${from}";\n`)
        .join("") +
      mount(
        `createElement("div", null, ${parts.map(([, , , props], i) => `createElement(C${i}, ${props})`).join(", ")})`,
      ),
  );
  const size = await measure(file);
  table.push({
    名前: label,
    "縮めた後 kB": kb(size.raw),
    "gzip kB": kb(size.gzip),
    "React を除いた gzip kB": kb(size.gzip - baseline.gzip),
  });
  json.push({ name: label, ...size });
}
console.table(table);
if (process.argv.includes("--json")) console.log(JSON.stringify(json));
