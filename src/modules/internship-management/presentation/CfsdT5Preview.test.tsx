import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { buildCfsdT5Preview, cfsdT5SourceRows } from "../application/cfsdT5Preview";
import { CfsdT5PreviewPanel } from "./CfsdT5Preview";

it("exibe todas as participações e seus créditos sem formulário nem comando de gravação", () => {
  const preview = buildCfsdT5Preview({
    cadets: [...new Set(cfsdT5SourceRows.map((row) => row.name))].map((name, index) => ({
      id: String(index),
      name,
      number: index + 1,
      status: "matriculado",
    })),
    duties: [],
    internships: [],
    pdfAssignments: [],
  });
  const { container } = render(<CfsdT5PreviewPanel preview={preview} />);
  expect(screen.getByRole("status")).toHaveTextContent("20 participações de 18 cadetes");
  expect(screen.getByRole("status")).toHaveTextContent("240 h 00 min propostas");
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(20);
  expect(rows.every((row) => within(row).getByText("12 h 00 min"))).toBe(true);
  expect(container.querySelector("form")).toBeNull();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
