// タスク一覧の絞り込みのフォーム。
// 絞り込みは GET で送る。チェックボックスはフォームの値として送るため、ブラウザ標準のまま使う。
import { Button } from "@ds/components/button/button";
import { CheckboxField } from "@ds/components/checkbox/checkbox";
import { Input } from "@ds/components/input/input";
import { Select } from "@ds/components/select/select";

import type { TagCount } from "@/lib/tags";
import {
  buildAssigneeFilterOptions,
  buildCheckboxOptions,
  type CheckboxOption,
} from "@/lib/task-filter-form";
import { DUE_FILTER_LABELS, SORT_LABELS, TASK_DUE_FILTERS, TASK_SORTS } from "@/lib/task-types";
import { RESET_TASK_VIEW_HREF } from "@/lib/task-view-prefs";

import { StatusOptions } from "./task-fields";
import type { TaskListFilters } from "./task-list-filters";

type Props = { filters: TaskListFilters; allTags: TagCount[] };

export function TaskFilterForm({ filters, allTags }: Props) {
  const tagOptions = buildCheckboxOptions(
    allTags.map((t) => ({ value: t.name, label: t.name })),
    filters.tags,
  );
  return (
    <form
      method="get"
      aria-label="絞り込み"
      className="my-4 flex max-w-200 flex-col gap-3 rounded-md border border-border bg-surface-soft p-4"
    >
      <KeywordAndStatus q={filters.q} status={filters.status} />
      <CheckboxGroup
        testId="assignee-filter"
        legend="担当者（選んだだれかが担当のタスクが出ます）"
        name="assignee"
        options={buildAssigneeFilterOptions(filters.assignees)}
      />
      <DueAndSort due={filters.due} sort={filters.sort} />
      <CheckboxField
        id="filter-archived"
        label="アーカイブ済みも表示"
        name="archived"
        value="include"
        defaultChecked={filters.includeArchived}
        data-testid="include-archived"
      />
      {allTags.length > 0 && (
        <CheckboxGroup
          testId="tag-filter-options"
          legend="タグ（5 つまで・すべてが付いたタスクだけ）"
          name="tag"
          options={tagOptions}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary">
          絞り込む
        </Button>
        <a href={RESET_TASK_VIEW_HREF} data-testid="reset-view">
          条件をすべて解除
        </a>
      </div>
    </form>
  );
}

/** キーワードとステータスの欄。 */
function KeywordAndStatus({ q, status }: Pick<TaskListFilters, "q" | "status">) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-60 flex-1">
        <Input
          label="キーワード"
          type="search"
          name="q"
          defaultValue={q ?? ""}
          maxLength={100}
          placeholder="タイトル・メモ・コメント"
        />
      </div>
      <div className="min-w-32">
        <Select label="ステータス" name="status" defaultValue={status ?? ""}>
          <option value="">すべて</option>
          <StatusOptions />
        </Select>
      </div>
    </div>
  );
}

/** 期限の範囲と並び順の欄。 */
function DueAndSort({ due, sort }: Pick<TaskListFilters, "due" | "sort">) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-32">
        <Select label="期限" name="due" defaultValue={due ?? ""} data-testid="due-filter">
          <option value="">指定なし</option>
          {TASK_DUE_FILTERS.map((d) => (
            <option key={d} value={d}>
              {DUE_FILTER_LABELS[d]}
            </option>
          ))}
        </Select>
      </div>
      <div className="min-w-40">
        <Select label="並び順" name="sort" defaultValue={sort}>
          {TASK_SORTS.map((s) => (
            <option key={s} value={s}>
              {SORT_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

type GroupProps = {
  testId: string;
  legend: string;
  /** フォームの name。チェックボックスの id（`filter-<name>-<番号>`）にも使う。 */
  name: "assignee" | "tag";
  options: CheckboxOption[];
};

/** 複数を選べる条件（担当者・タグ）の、チェックボックスのまとまり。 */
function CheckboxGroup({ testId, legend, name, options }: GroupProps) {
  return (
    <fieldset
      data-testid={testId}
      className="m-0 flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-border px-3 py-2"
    >
      <legend className="px-1 text-sm font-medium text-fg-2">{legend}</legend>
      {options.map((o, i) => (
        <CheckboxField
          key={o.value}
          id={`filter-${name}-${i}`}
          label={o.label}
          name={name}
          value={o.value}
          defaultChecked={o.checked}
        />
      ))}
    </fieldset>
  );
}
