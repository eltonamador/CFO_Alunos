"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";

type Props = {
  fullName: string;
  warName: string;
  studentNumber: number | null;
  phone: string;
};

const BLANK = "\u00a0";

function formatDate(value: string) {
  if (!value) return "____/____/________";
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}

export function transitDays(from: string, to: string): number | null {
  if (!from || !to) return null;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return days > 0 ? days : null;
}

export function GuiaTransitoForm({ fullName, warName, studentNumber, phone: initialPhone }: Props) {
  const [phone, setPhone] = useState(initialPhone);
  const [destination, setDestination] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const days = transitDays(from, to);
  const number = studentNumber ? String(studentNumber).padStart(2, "0") : "";

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body:has(#guia-transito) { background: #fff; }
          body:has(#guia-transito) * { visibility: hidden; }
          body:has(#guia-transito) #guia-transito,
          body:has(#guia-transito) #guia-transito * { visibility: visible; }
          #guia-transito { position: absolute; inset: 0 auto auto 0; width: 190mm; margin: 0; box-shadow: none; }
        }
      `}</style>

      <section className="space-y-4 rounded-lg border bg-card p-4 print:hidden">
        <h2 className="font-semibold">1. Preencha</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="gt-phone">Telefone</Label>
            <Input id="gt-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="gt-dest">Destino (cidade/UF ou país)</Label>
            <Input
              id="gt-dest"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Ex.: Belém/PA"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="gt-from">Saída de Macapá</Label>
            <Input id="gt-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="gt-to">Retorno a Macapá</Label>
            <Input id="gt-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Nada aqui é salvo no sistema. Campos em branco saem com linha para preencher à mão.
        </p>
        <Button type="button" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden /> 2. Imprimir a guia
        </Button>
      </section>

      <article
        id="guia-transito"
        className="mx-auto w-full max-w-[190mm] border-2 border-black bg-white p-5 font-sans text-[12px] leading-snug text-black shadow-sm"
        aria-label="Guia de Trânsito para impressão"
      >
        <header className="border-b border-black pb-2 text-center">
          <p className="text-[11px] font-semibold tracking-wide">CBMAP · ABM · CFO 2026</p>
          <h2 className="text-lg font-bold tracking-wider">GUIA DE TRÂNSITO</h2>
        </header>

        <p className="mt-3 font-bold">Cadete</p>
        <table className="w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-1.5">
          <tbody>
            <tr>
              <td className="w-[34%]">Nome completo</td>
              <td>{fullName || BLANK}</td>
            </tr>
            <tr>
              <td>Nome de guerra e número</td>
              <td>{warName ? `Cad ${warName}${number ? ` — ${number}` : ""}` : BLANK}</td>
            </tr>
            <tr>
              <td>Telefone</td>
              <td>{phone || BLANK}</td>
            </tr>
            <tr>
              <td>Destino</td>
              <td>{destination || BLANK}</td>
            </tr>
            <tr>
              <td>Trânsito</td>
              <td>
                de {formatDate(from)} a {formatDate(to)} ({days ?? "____"} dias)
              </td>
            </tr>
          </tbody>
        </table>

        <p className="mt-3 font-bold">
          Apresentação no destino <span className="font-normal">(preenchido por quem recebeu)</span>
        </p>
        <table className="w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-2 [&_td]:py-2.5">
          <tbody>
            <tr>
              <td className="w-[34%]">OBM / OPM / OM</td>
              <td>{BLANK}</td>
            </tr>
            <tr>
              <td>Data e hora</td>
              <td>____/____/________, ____h____</td>
            </tr>
            <tr>
              <td>Recebido por (posto ou graduação e nome de guerra)</td>
              <td>{BLANK}</td>
            </tr>
            <tr>
              <td className="py-5">Assinatura</td>
              <td>{BLANK}</td>
            </tr>
          </tbody>
        </table>

        <p className="mt-2 text-[10px]">
          Apresentação em qualquer unidade militar do destino (Bombeiros, PM ou Forças Armadas),
          inclusive na guarita. No retorno, entregar esta guia à Coordenação do CFO.
        </p>
      </article>
    </>
  );
}
