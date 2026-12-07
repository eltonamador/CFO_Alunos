import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("react-dom", async (original) => ({
  ...((await original()) as object),
  useFormStatus: () => ({ pending: false }),
}));
vi.mock("./activityCatalogActions", () => ({ saveInternshipActivity: vi.fn() }));
import { ActivityCatalogForm } from "./ActivityCatalogForm";
import { parseActivityCatalogForm } from "../application/activityCatalog";
import { cfsdActivityDefaults, type InternshipActivity } from "../domain/activityCatalog";

const programId = "11111111-1111-4111-8111-111111111111";
const activity: InternshipActivity = {
  ...cfsdActivityDefaults,
  id: "22222222-2222-4222-8222-222222222222",
  program_id: programId,
  code: "apoio_ao_cfsd",
  active: true,
};

it("oferece Liderança e o alcance das 20 participações CFSD, incluindo Dia e apoio", () => {
  const { container } = render(<ActivityCatalogForm programId={programId} cfsd />);
  expect(screen.getByRole("combobox", { name: "Vertente do estágio" })).toHaveValue("lideranca");
  expect(
    screen.getByRole("textbox", { name: "Descrição e alcance do aproveitamento" }),
  ).toHaveValue(cfsdActivityDefaults.description);
  const payload = parseActivityCatalogForm(new FormData(container.querySelector("form")!));
  expect(payload?.p_default_minutes).toBe(720);
  expect(payload?.p_requires_operation_plan).toBe(true);
  expect(payload?.p_description).toContain("as 20 participações incluem Dia ao 1º Ano");
  expect(payload?.p_description).toContain("12h de Liderança por participação");
  expect(payload?.p_description).toContain("não altera outros serviços ABM");
});

it("mantém a definição de modalidade usada e permite somente desativá-la", () => {
  const { container } = render(
    <ActivityCatalogForm programId={programId} activity={activity} inUse />,
  );
  expect(screen.getByRole("textbox", { name: "Nome da modalidade" })).toBeDisabled();
  expect(screen.getByRole("combobox", { name: "Vertente do estágio" })).toBeDisabled();
  const availability = screen.getByRole("checkbox", { name: "Disponível para novos cadastros" });
  expect(availability).toBeEnabled();
  fireEvent.click(availability);
  const payload = parseActivityCatalogForm(new FormData(container.querySelector("form")!));
  expect(payload).toMatchObject({
    p_name: activity.name,
    p_description: activity.description,
    p_default_minutes: 720,
    p_training_axis: "lideranca",
    p_requires_operation_plan: true,
    p_active: false,
    p_expected: activity,
  });
});
