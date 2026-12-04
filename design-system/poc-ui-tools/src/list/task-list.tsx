"use client";

import { Button } from "@base/ui/button";
import { Input } from "@base/ui/input";
import { Label } from "@base/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@base/ui/select";
import {
  columnFilteringFeature,
  constructSortFn,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  flexRender,
  functionalUpdate,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type PaginationState,
  type ReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { createParser, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useId, useMemo } from "react";

const TASK_STATUSES = ["todo", "doing", "done"] as const;
type TaskStatus = (typeof TASK_STATUSES)[number];

export type TaskRow = {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: string;
  /** 例: "2026-12-15" */
  due: string;
};

const SORT_COLUMNS = ["title", "status", "assignee", "due"] as const;
type SortColumn = (typeof SORT_COLUMNS)[number];

const PAGE_SIZE = 10;
const COLUMN_LABELS = { title: "件名", status: "状態", assignee: "担当", due: "期日" } as const;
const STATUS_LABELS = { todo: "未着手", doing: "進行中", done: "完了" } as const;
// 「すべて」は、URL には出さない（status の鍵を消す）。
const STATUS_ITEMS = [
  { value: "all", label: "すべて" },
  ...TASK_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
];
const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

// URL の値や、表から返ってきた値の型を確かめる。
const isTaskStatus = (value: unknown): value is TaskStatus =>
  TASK_STATUSES.some((status) => status === value);
const isSortColumn = (value: unknown): value is SortColumn =>
  SORT_COLUMNS.some((column) => column === value);

// URL の `sort`（例: `due.desc`）。決まった形でないものは null（並べ替えない）にする。
const parseAsSort = createParser<{ id: SortColumn; desc: boolean }>({
  parse(query) {
    const [id, direction, ...rest] = query.split(".");
    if (!isSortColumn(id) || rest.length > 0) return null;
    if (direction === "asc") return { id, desc: false };
    if (direction === "desc") return { id, desc: true };
    return null;
  },
  serialize: ({ id, desc }) => `${id}.${desc ? "desc" : "asc"}`,
});

// URL の `page`（1 から）。1 以上の整数でないもの（`abc`・`0`・`1.5`）は null（1 ページ目）にする。
const parseAsPage = createParser<number>({
  parse(query) {
    if (!/^[1-9]\d*$/.test(query)) return null;
    const page = Number(query);
    return Number.isSafeInteger(page) ? page : null;
  },
  serialize: (page) => String(page),
});

// 既定の値と同じときは、nuqs が URL から鍵を消す（clearOnDefault の既定）。
const queryParsers = {
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(TASK_STATUSES),
  sort: parseAsSort,
  page: parseAsPage.withDefault(1),
};
type Query = ReturnType<typeof useQueryStates<typeof queryParsers>>[0];

const features = tableFeatures({
  columnFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});
type TaskTable = ReactTable<typeof features, TaskRow>;

const sortText = constructSortFn({ sort: (a: string, b: string) => a.localeCompare(b, "ja") });
// 状態は、文字の順ではなく、未着手 → 進行中 → 完了 の順に並べる。
const sortByStatusOrder = constructSortFn({
  sort: (a: TaskStatus, b: TaskStatus) => TASK_STATUSES.indexOf(a) - TASK_STATUSES.indexOf(b),
});

const columnHelper = createColumnHelper<typeof features, TaskRow>();
const columns = columnHelper.columns([
  columnHelper.accessor("title", {
    header: COLUMN_LABELS.title,
    filterFn: filterFn_includesString,
    sortFn: sortText,
  }),
  columnHelper.accessor("status", {
    header: COLUMN_LABELS.status,
    cell: (context) => STATUS_LABELS[context.getValue()],
    filterFn: filterFn_equalsString,
    sortFn: sortByStatusOrder,
  }),
  columnHelper.accessor("assignee", { header: COLUMN_LABELS.assignee, sortFn: sortText }),
  columnHelper.accessor("due", { header: COLUMN_LABELS.due, sortFn: sortFn_basic }),
]);

/** URL の条件を、表の状態の形に直す。表の状態の持ち主は URL（nuqs）で、表は自分では持たない。 */
function useTableState({ q, status, sort, page }: Query) {
  const columnFilters = useMemo<ColumnFiltersState>(() => {
    const filters: ColumnFiltersState = [];
    if (q !== "") filters.push({ id: "title", value: q });
    if (status !== null) filters.push({ id: "status", value: status });
    return filters;
  }, [q, status]);
  const sortId = sort?.id;
  const sortDesc = sort?.desc ?? false;
  const sorting = useMemo<SortingState>(
    () => (sortId === undefined ? [] : [{ id: sortId, desc: sortDesc }]),
    [sortId, sortDesc],
  );
  const pagination = useMemo<PaginationState>(
    () => ({ pageIndex: page - 1, pageSize: PAGE_SIZE }),
    [page],
  );
  return { columnFilters, sorting, pagination };
}

/** 表（TanStack Table）を、URL の条件（nuqs）につなぐ。表が状態を変えようとしたら、URL に書く。 */
function useTaskTable(rows: TaskRow[]) {
  const [query, setQuery] = useQueryStates(queryParsers);
  const state = useTableState(query);
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    state,
    // 絞り込み・並べ替えを変えたら、ページは 1 に戻す（page の鍵を消す）。
    onColumnFiltersChange: (updater) => {
      const next = functionalUpdate(updater, state.columnFilters);
      const title = next.find((filter) => filter.id === "title")?.value;
      const status = next.find((filter) => filter.id === "status")?.value;
      void setQuery({
        q: typeof title === "string" && title !== "" ? title : null,
        status: isTaskStatus(status) ? status : null,
        page: null,
      });
    },
    onSortingChange: (updater) => {
      const first = functionalUpdate(updater, state.sorting).at(0);
      const sort =
        first !== undefined && isSortColumn(first.id) ? { id: first.id, desc: first.desc } : null;
      void setQuery({ sort, page: null });
    },
    onPaginationChange: (updater) => {
      void setQuery({ page: functionalUpdate(updater, state.pagination).pageIndex + 1 });
    },
    // ページを戻すのは、上で URL に書く。表が自分で戻すと、URL から開いたページを消してしまう。
    autoResetPageIndex: false,
    enableMultiSort: false,
    // 押すたびに、昇順 → 降順 → なし。
    enableSortingRemoval: true,
    sortDescFirst: false,
  });

  // URL のページが最後のページより後ろのとき（例: `page=99`）は、最後のページに直す。
  const lastPage = Math.max(table.getPageCount(), 1);
  useEffect(() => {
    if (query.page > lastPage) void setQuery({ page: lastPage });
  }, [query.page, lastPage, setQuery]);

  return { table, query, lastPage };
}

function Filters({ table, query }: { table: TaskTable; query: Query }) {
  const searchId = useId();
  const statusId = useId();
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={searchId}>件名で絞る</Label>
        <Input
          id={searchId}
          type="search"
          className="w-64"
          value={query.q}
          onChange={(event) => table.getColumn("title")?.setFilterValue(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={statusId}>状態</Label>
        <Select
          items={STATUS_ITEMS}
          value={query.status ?? "all"}
          onValueChange={(value) =>
            table.getColumn("status")?.setFilterValue(isTaskStatus(value) ? value : undefined)
          }
        >
          <SelectTrigger id={statusId} className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function SortIcon({ direction }: { direction: false | "asc" | "desc" }) {
  if (direction === "asc") return <ArrowUpIcon />;
  if (direction === "desc") return <ArrowDownIcon />;
  return <ChevronsUpDownIcon className="text-muted-foreground" />;
}

function HeaderRow({ table }: { table: TaskTable }) {
  return table.getHeaderGroups().map((headerGroup) => (
    <tr key={headerGroup.id}>
      {headerGroup.headers.map(({ id, column }) => {
        const direction = column.getIsSorted();
        return (
          <th
            key={id}
            scope="col"
            aria-sort={direction === false ? undefined : ARIA_SORT[direction]}
            className="p-1 font-medium whitespace-nowrap"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => column.toggleSorting(undefined, false)}
            >
              {isSortColumn(column.id) ? COLUMN_LABELS[column.id] : column.id}
              <SortIcon direction={direction} />
            </Button>
          </th>
        );
      })}
    </tr>
  ));
}

function Rows({ table }: { table: TaskTable }) {
  if (table.getRowCount() === 0) {
    return (
      <tr>
        <td colSpan={columns.length} className="px-3.5 py-8 text-center text-muted-foreground">
          当てはまるタスクがありません
        </td>
      </tr>
    );
  }
  return table.getRowModel().rows.map((row) => (
    <tr key={row.id} className="border-b border-border last:border-b-0">
      {row.getAllCells().map((cell) => (
        <td key={cell.id} className="px-3.5 py-2 tabular-nums">
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
    </tr>
  ));
}

function Pager({ table, page, lastPage }: { table: TaskTable; page: number; lastPage: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <output className="block text-sm text-muted-foreground tabular-nums">
        {Math.min(page, lastPage)} / {lastPage} ページ（全 {table.getRowCount()} 件）
      </output>
      <div className="flex gap-2">
        <Button
          variant="outline"
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          前へ
        </Button>
        <Button
          variant="outline"
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          次へ
        </Button>
      </div>
    </div>
  );
}

export function TaskList({ rows }: { rows: TaskRow[] }) {
  const { table, query, lastPage } = useTaskTable(rows);
  return (
    <div className="flex flex-col gap-4">
      <Filters table={table} query={query} />
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">タスクの一覧</caption>
          <thead className="border-b border-border bg-muted/50">
            <HeaderRow table={table} />
          </thead>
          <tbody>
            <Rows table={table} />
          </tbody>
        </table>
      </div>
      <Pager table={table} page={query.page} lastPage={lastPage} />
    </div>
  );
}
