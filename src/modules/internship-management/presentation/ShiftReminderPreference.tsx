import { PushNotificationControl } from "@/components/app/PushNotificationControl";
import { Button } from "@/components/ui/Button";
import { formatLead, leadParts } from "../domain/shiftReminders";
import { disableShiftReminderAction, saveShiftReminderAction } from "./cadetActions";

const field = "h-11 w-20 rounded-md border border-input bg-background px-3";

export function ShiftReminderPreference({ leadMinutes }: { leadMinutes: number | null }) {
  const current = leadParts(leadMinutes ?? 120);
  return (
    // Sem lembrete configurado, o cartão abre em destaque para o cadete descobrir a opção.
    <details
      open={!leadMinutes}
      className={`rounded-lg border p-4 text-sm ${leadMinutes ? "bg-card" : "border-primary bg-primary/5"}`}
    >
      <summary className="cursor-pointer font-semibold">
        Lembrete dos plantões ·{" "}
        {leadMinutes ? `${formatLead(leadMinutes)} antes` : "desativado"}
      </summary>
      <div className="mt-3 space-y-3">
        {!leadMinutes && (
          <p className="font-semibold text-primary">
            Novo: seja avisado antes de cada plantão. Escolha a antecedência, salve e ative as
            notificações deste aparelho.
          </p>
        )}
        <p className="text-muted-foreground">
          Escolha com quanto tempo de antecedência quer ser avisado antes do início de cada plantão
          do estágio (até 7 dias). O aviso chega por notificação neste aparelho e por e-mail, com
          diferença de até 5 minutos.
        </p>
        <form action={saveShiftReminderAction} className="flex flex-wrap items-end gap-2">
          <label className="space-y-1">
            <span className="block">Dias</span>
            <input name="days" type="number" min={0} max={7} defaultValue={current.days} className={field} />
          </label>
          <label className="space-y-1">
            <span className="block">Horas</span>
            <input name="hours" type="number" min={0} max={23} defaultValue={current.hours} className={field} />
          </label>
          <label className="space-y-1">
            <span className="block">Minutos</span>
            <input name="minutes" type="number" min={0} max={59} defaultValue={current.minutes} className={field} />
          </label>
          <Button type="submit">Salvar lembrete</Button>
        </form>
        {leadMinutes ? (
          <form action={disableShiftReminderAction}>
            <Button type="submit" variant="outline">
              Desativar lembrete
            </Button>
          </form>
        ) : null}
        <PushNotificationControl description="Ative as notificações neste aparelho para receber o lembrete mesmo com o app fechado." />
      </div>
    </details>
  );
}
