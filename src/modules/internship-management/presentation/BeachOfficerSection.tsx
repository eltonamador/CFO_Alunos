import { Button } from "@/components/ui/Button";
import { formatOfficerPhone } from "../domain/officerContact";
import { removeBeachOfficerAction, saveBeachOfficerAction } from "./officerRosterActions";

const field = "h-11 w-full rounded-md border border-input bg-background px-3";
const feedback: Record<string, string> = {
  salvo: "Oficial de praia salvo. O cartão do plantão e o convite de avaliação já o sugerem.",
  removido: "Oficial de praia removido desta data.",
  invalido: "Revise a data, o nome (3 a 120 caracteres) e o telefone com DDD.",
  falha: "Não foi possível salvar. Tente novamente.",
};

export function BeachOfficerSection({
  duties,
  result,
}: {
  duties: { duty_date: string; officer_name: string; phone: string }[] | null;
  result?: string;
}) {
  if (!duties) return null;
  return (
    <section id="oficial-praia" className="space-y-4 rounded-xl border bg-card p-4">
      <div>
        <h2 className="font-display text-xl font-bold">Oficial de praia</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Um oficial responsável por dia, para todos os postos de praia. Aparece no cartão do
          plantão do cadete e como primeira sugestão no convite de avaliação. Não altera escalas já
          publicadas; o cadete continua enviando o link a quem de fato acompanhou o serviço.
        </p>
      </div>
      {result && feedback[result] ? (
        <p role="status" className="rounded-md border bg-muted p-3 text-sm">
          {feedback[result]}
        </p>
      ) : null}
      <form action={saveBeachOfficerAction} className="grid gap-3 text-sm md:grid-cols-4">
        <label className="space-y-1">
          <span className="font-medium">Data</span>
          <input name="dutyDate" type="date" required className={field} />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="font-medium">Posto e nome do oficial</span>
          <input name="officerName" required minLength={3} maxLength={120} placeholder="Ex.: CAP FULANO" className={field} />
        </label>
        <label className="space-y-1">
          <span className="font-medium">Telefone (WhatsApp)</span>
          <input name="phone" required inputMode="tel" maxLength={32} placeholder="(96) 99999-9999" className={field} />
        </label>
        <div className="md:col-span-4">
          <Button type="submit">Salvar oficial do dia</Button>
          <span className="ml-3 text-xs text-muted-foreground">
            Se a data já tiver oficial, ele será substituído.
          </span>
        </div>
      </form>
      {duties.length ? (
        <ul className="space-y-2 text-sm">
          {duties.map((duty) => (
            <li key={duty.duty_date} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
              <span>
                <strong>{duty.duty_date.split("-").reverse().join("/")}</strong> · {duty.officer_name}{" "}
                · {formatOfficerPhone(duty.phone)}
              </span>
              <form action={removeBeachOfficerAction}>
                <input type="hidden" name="dutyDate" value={duty.duty_date} />
                <Button type="submit" variant="outline">
                  Remover
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhum oficial de praia cadastrado a partir desta semana.</p>
      )}
    </section>
  );
}
