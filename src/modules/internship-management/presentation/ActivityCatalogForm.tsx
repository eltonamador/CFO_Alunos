"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import {
  cfsdActivityDefaults,
  trainingAxes,
  type InternshipActivity,
} from "../domain/activityCatalog";
import { saveInternshipActivity, type ActivityCatalogState } from "./activityCatalogActions";

const field = "mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2";

function Submit({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Salvando…" : editing ? "Salvar modalidade" : "Cadastrar modalidade"}
    </Button>
  );
}

export function ActivityCatalogForm({
  programId,
  activity,
  inUse = false,
  cfsd = false,
}: {
  programId: string;
  activity?: InternshipActivity;
  inUse?: boolean;
  cfsd?: boolean;
}) {
  const [result, setResult] = useState<ActivityCatalogState>({});
  const defaults = activity ?? (cfsd ? cfsdActivityDefaults : undefined);
  const readOnly = !!activity && inUse;
  return (
    <form
      className="space-y-4"
      action={async (form) => {
        setResult({});
        try {
          setResult(await saveInternshipActivity(form));
        } catch {
          setResult({ error: "Não foi possível salvar a modalidade. Tente novamente." });
        }
      }}
    >
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="id" value={activity?.id ?? ""} />
      {activity ? <input type="hidden" name="expected" value={JSON.stringify(activity)} /> : null}
      {readOnly ? (
        <p className="text-sm text-muted-foreground">
          Esta modalidade já foi usada em uma escala publicada. Apenas sua disponibilidade para
          novos cadastros pode ser alterada.
        </p>
      ) : null}
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Definição da modalidade</legend>
        <label className="text-sm font-medium sm:col-span-2">
          Nome da modalidade
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={defaults?.name}
            className={field}
          />
        </label>
        <label className="text-sm font-medium">
          Vertente do estágio
          <select
            name="trainingAxis"
            required
            defaultValue={defaults?.training_axis ?? ""}
            className={field}
          >
            <option value="" disabled>
              Selecione a vertente
            </option>
            {trainingAxes.map((axis) => (
              <option key={axis.value} value={axis.value}>
                {axis.label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="text-sm font-medium">Duração sugerida</legend>
          <label className="text-sm">
            Horas
            <input
              name="hours"
              type="number"
              required
              min={0}
              max={72}
              defaultValue={Math.floor((defaults?.default_minutes ?? 720) / 60)}
              className={field}
            />
          </label>
          <label className="text-sm">
            Minutos
            <input
              name="minutes"
              type="number"
              required
              min={0}
              max={59}
              defaultValue={(defaults?.default_minutes ?? 720) % 60}
              className={field}
            />
          </label>
        </fieldset>
        <label className="text-sm font-medium sm:col-span-2">
          Descrição e alcance do aproveitamento
          <textarea
            name="description"
            rows={4}
            maxLength={2000}
            defaultValue={defaults?.description}
            className={field}
          />
        </label>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="requiresOperationPlan"
            defaultChecked={defaults?.requires_operation_plan ?? false}
            className="mt-1"
          />
          Exigir plano de atividade autorizado para publicar turnos
        </label>
      </fieldset>
      {readOnly && activity ? (
        <>
          <input type="hidden" name="name" value={activity.name} />
          <input type="hidden" name="trainingAxis" value={activity.training_axis} />
          <input type="hidden" name="hours" value={Math.floor(activity.default_minutes / 60)} />
          <input type="hidden" name="minutes" value={activity.default_minutes % 60} />
          <input type="hidden" name="description" value={activity.description} />
          {activity.requires_operation_plan ? (
            <input type="hidden" name="requiresOperationPlan" value="on" />
          ) : null}
        </>
      ) : null}
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={activity?.active ?? true}
          className="mt-1"
        />
        Disponível para novos cadastros
      </label>
      {result.error ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : null}
      {result.success ? (
        <p role="status" className="text-sm">
          {result.success}
        </p>
      ) : null}
      <Submit editing={!!activity} />
    </form>
  );
}
