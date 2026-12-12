"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, Power, ShieldCheck } from "lucide-react";
import {
  acknowledgeReadinessAction,
  setReadinessActiveAction,
  setReadinessPresenceAction,
} from "./actions";
import { formatTime } from "../domain/time";

export function ConfirmAcknowledgeButton({
  acknowledgedAt,
  preview = false,
}: {
  acknowledgedAt: string | null;
  preview?: boolean;
}) {
  const [at, setAt] = useState(acknowledgedAt);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (at) {
    return (
      <div role="status" className="flex items-center justify-center gap-3 rounded-md border-2 border-emerald-400 bg-emerald-500/15 px-4 py-5 text-center">
        <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-400" aria-hidden />
        <div>
          <p className="font-display text-2xl font-bold uppercase tracking-wider text-emerald-300">Ciência confirmada</p>
          <p className="text-sm text-emerald-100">Registrada às {formatTime(at)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending || preview}
        onClick={() =>
          start(async () => {
            setError(null);
            const result = await acknowledgeReadinessAction();
            if (result.ok) setAt(result.at ?? new Date().toISOString());
            else setError(result.error);
          })
        }
        className="w-full rounded-md border-2 border-orange-300 bg-orange-600 px-6 py-5 font-display text-3xl font-black uppercase tracking-[0.2em] text-white shadow-[0_0_30px_rgba(234,88,12,0.45)] transition hover:bg-orange-500 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-orange-200 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Registrando…" : "Confirmar ciência"}
      </button>
      {preview && (
        <p className="text-center text-xs text-stone-300">Prévia da Coordenação: o botão fica inativo aqui.</p>
      )}
      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

export function ActivationToggle({ planId, active }: { planId: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const next = !active;
  const label = active ? "Desativar plano de chamada" : "Ativar plano de chamada";

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const question = next
            ? "ATIVAR o plano de chamada agora? Os cadetes passarão a ver a ordem de mobilização."
            : "DESATIVAR o plano de chamada? Os cadetes deixarão de ver a ordem de mobilização.";
          if (!window.confirm(question)) return;
          start(async () => {
            setError(null);
            const result = await setReadinessActiveAction(planId, next);
            if (!result.ok) setError(result.error);
            router.refresh();
          });
        }}
        className={`inline-flex items-center gap-2 rounded-md px-5 py-3 font-display text-lg font-bold uppercase tracking-wider text-white disabled:opacity-60 ${
          active ? "bg-stone-700 hover:bg-stone-600" : "bg-red-700 hover:bg-red-600"
        }`}
      >
        <Power className="h-5 w-5" aria-hidden />
        {pending ? "Processando…" : label}
      </button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function PresenceToggle({
  planId,
  studentId,
  presentedAt,
  name,
}: {
  planId: string;
  studentId: string;
  presentedAt: string | null;
  name: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const present = Boolean(presentedAt);

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={present ? `Desfazer apresentação de ${name}` : `Registrar apresentação de ${name}`}
      onClick={() => {
        if (present && !window.confirm(`Desfazer a apresentação de ${name}?`)) return;
        start(async () => {
          await setReadinessPresenceAction(planId, studentId, !present);
          router.refresh();
        });
      }}
      className={`inline-flex min-h-9 items-center gap-1 rounded px-3 py-1 text-xs font-bold uppercase tracking-wide disabled:opacity-60 ${
        present
          ? "bg-emerald-700 text-white hover:bg-emerald-600"
          : "border border-stone-400 text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
      }`}
    >
      <ShieldCheck className="h-4 w-4" aria-hidden />
      {pending ? "…" : present ? `Apresentado ${formatTime(presentedAt)}` : "Registrar apresentação"}
    </button>
  );
}

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
      className="inline-flex items-center gap-2 rounded-md border border-stone-400 px-4 py-2 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
    >
      <Copy className="h-4 w-4" aria-hidden />
      {copied ? "Link copiado" : "Copiar link de acionamento"}
    </button>
  );
}

/** Atualiza o painel a cada 5 s enquanto a aba estiver visível. */
export function AutoRefresh({ intervalMs = 5000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);
  return null;
}
