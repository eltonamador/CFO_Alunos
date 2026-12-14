"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { publishScoreRelease, withdrawScoreRelease } from "./scoringActions";

type Row = { id: string; label: string; status: string };

/** Seleção deliberada: nenhum cadete vem marcado e publicar exige confirmação expressa. */
export function ScoreReleaseForm({ students }: { students: Row[] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function run(form: FormData, publish: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const r = await (publish ? publishScoreRelease(form) : withdrawScoreRelease(form));
      setMessage(
        "error" in r
          ? (r.error ?? "")
          : publish
            ? `${r.count} nota(s) publicada(s).`
            : `${r.count} publicação(ões) retirada(s).`,
      );
      router.refresh();
    } catch {
      setMessage("Não foi possível concluir. Atualize a página e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="space-y-3 rounded-lg border p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        void run(new FormData(e.currentTarget), submitter?.value === "publicar");
      }}
    >
      <fieldset className="grid gap-1 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">Cadetes</legend>
        {students.map((s) => (
          <label key={s.id} className="flex items-center gap-2">
            <input type="checkbox" name="studentId" value={s.id} />
            {s.label} <span className="text-muted-foreground">· {s.status}</span>
          </label>
        ))}
      </fieldset>
      <label className="block">
        Fundamento (ex.: ata da reunião da Coordenação)
        <textarea
          name="reason"
          required
          minLength={10}
          maxLength={2000}
          className="mt-1 w-full rounded-md border bg-background p-2"
        />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="confirm" value="sim" />A Coordenação autorizou a publicação
        das notas aos cadetes selecionados.
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="acao" value="publicar" disabled={busy}>
          {busy ? "Salvando…" : "Publicar para os selecionados"}
        </Button>
        <Button type="submit" name="acao" value="retirar" variant="outline" disabled={busy}>
          Retirar publicação dos selecionados
        </Button>
      </div>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
