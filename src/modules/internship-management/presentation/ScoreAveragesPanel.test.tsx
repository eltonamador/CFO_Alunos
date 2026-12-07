import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ScoreAverage, ScoreAverages } from "../domain/scoring";
import { ScoreAveragesPanel } from "./ScoreAveragesPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

function average(value: number | null): ScoreAverage {
  return {
    average: value,
    count: value === null ? 0 : 1,
    sum: value,
    excludedCount: 0,
    historicalCount: 0,
    historicalCommonCount: 0,
    members: [],
  };
}
const data: ScoreAverages = {
  version: "media-interna-modalidade-v2",
  includedCount: 2,
  excludedCount: 0,
  historicalCommonCount: 0,
  groupsWithScores: 2,
  possibleGroups: 9,
  missing: [],
  excluded: [],
  students: [
    {
      studentId: "1",
      studentNumber: "1",
      warName: "Alfa",
      overall: average(8),
      modalities: { usb: average(8), ar: average(10), guarda_vida: average(null) },
    },
    {
      studentId: "2",
      studentNumber: "2",
      warName: "Bravo",
      overall: average(10),
      modalities: { usb: average(10), ar: average(0), guarda_vida: average(null) },
    },
    {
      studentId: "3",
      studentNumber: "3",
      warName: "Charlie",
      overall: average(null),
      modalities: { usb: average(null), ar: average(null), guarda_vida: average(null) },
    },
  ],
};
function names() {
  return within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((r) => r.textContent);
}

describe("consulta ordenável das médias", () => {
  it("sincroniza seletor, sentido, cabeçalho acessível e filtro sem mudar a fonte", () => {
    render(<ScoreAveragesPanel data={data} calculatedAt="2026-10-19T12:00:00Z" />);
    fireEvent.change(screen.getByLabelText("Ordenar médias por"), { target: { value: "overall" } });
    expect(names()).toEqual(["02 · Bravo", "01 · Alfa", "03 · Charlie"]);
    expect(screen.getByRole("columnheader", { name: /Média geral parcial/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    fireEvent.click(screen.getByRole("button", { name: "Menor → maior" }));
    expect(names()).toEqual(["01 · Alfa", "02 · Bravo", "03 · Charlie"]);
    fireEvent.change(screen.getByLabelText("Filtrar médias por cadete"), {
      target: { value: "Bravo" },
    });
    expect(names()).toEqual(["02 · Bravo"]);
    fireEvent.change(screen.getByLabelText("Filtrar médias por cadete"), { target: { value: "" } });
    expect(names()).toEqual(["01 · Alfa", "02 · Bravo", "03 · Charlie"]);
    expect(data.students.map((s) => s.studentId)).toEqual(["1", "2", "3"]);
  });

  it("alterna a modalidade pelo cabeçalho, mantém ausência no fim e volta ao número", () => {
    render(<ScoreAveragesPanel data={data} calculatedAt="2026-10-19T12:00:00Z" />);
    fireEvent.click(screen.getByRole("button", { name: "Ordenar por AR, ordem decrescente" }));
    expect(screen.getByLabelText("Ordenar médias por")).toHaveValue("ar");
    expect(names()).toEqual(["01 · Alfa", "02 · Bravo", "03 · Charlie"]);
    fireEvent.click(screen.getByRole("button", { name: "Ordenar por AR, ordem crescente" }));
    expect(names()).toEqual(["02 · Bravo", "01 · Alfa", "03 · Charlie"]);
    expect(screen.getByRole("button", { name: "Menor → maior" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Ordenar por Número do cadete, ordem crescente" }),
    );
    expect(names()).toEqual(["01 · Alfa", "02 · Bravo", "03 · Charlie"]);
  });
});
