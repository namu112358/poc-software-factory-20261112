"use client";

import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input as AgentInput } from "@ui-sdk/react/input";

import { Button } from "../../components/button/button";
import { Input } from "../../components/input/input";
import { CheckboxField } from "../checkbox/checkbox";
import { ConfirmDialog } from "../confirm-dialog/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../tabs/tabs";

type AgentSettingsProps = {
  /** 設定を消すことに同意したときに呼ばれる。 */
  onReset?: () => void;
  /** 通知の箱が変わったときに呼ばれる。だれが変えたか（人の操作か、エージェントか）も渡す。 */
  onNotifyChange?: (name: string, checked: boolean, source: string) => void;
};

const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-bg px-2.5 text-base text-fg max-sm:h-11";

/**
 * PoC: エージェントが画面を操作する口（`@ui-sdk/react/agent`）を確かめるための、設定の画面。
 * UI SDK で作った部品（タブ・チェックボックス・確認のダイアログ・入力欄）と、
 * UI SDK を使わない、いまの部品（表示名の入力欄・保存のボタン）を、わざと混ぜて置いてある。
 */
function AgentSettings({ onReset, onNotifyChange }: AgentSettingsProps) {
  return (
    <Tabs defaultValue="basic">
      <TabsList aria-label="設定の種類">
        <TabsTrigger value="basic">基本</TabsTrigger>
        <TabsTrigger value="notify">通知</TabsTrigger>
      </TabsList>
      <TabsContent value="basic" className="flex flex-col items-start gap-3">
        <Field name="project" className="flex flex-col gap-1">
          <FieldLabel className="text-base font-semibold text-fg">プロジェクト名</FieldLabel>
          <AgentInput defaultValue="見本の計画" className={inputClass} />
        </Field>
        <Input label="表示名" defaultValue="見本の利用者" />
        <Button>保存する</Button>
        <ConfirmDialog
          trigger="設定を消す"
          title="設定をすべて消しますか？"
          description="消すと、元に戻せません。"
          confirmLabel="すべて消す"
          agentConfirm="この画面の設定をすべて消す。元に戻せない。"
          onConfirm={onReset}
        />
      </TabsContent>
      <TabsContent value="notify" className="flex flex-col items-start gap-2">
        <CheckboxField
          label="週のまとめを受け取る"
          onCheckedChange={(checked, details) =>
            onNotifyChange?.("週のまとめ", checked === true, details.source)
          }
        />
        <CheckboxField
          label="期限の前日に知らせる"
          defaultChecked
          onCheckedChange={(checked, details) =>
            onNotifyChange?.("期限の前日", checked === true, details.source)
          }
        />
      </TabsContent>
    </Tabs>
  );
}

export { AgentSettings };
