import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OfficerContactFields } from "./OfficerContactFields";

const contacts = [
  { officer_name: "Cap. Exemplo", phone: "5596991112233", source: "roster" as const },
  { officer_name: "Ten. Outro", phone: "5511992223344" },
];
describe("escolha do oficial", () => {
  it("preenche o nome e o contato juntos e permite corrigir o destino", () => {
    render(<OfficerContactFields contacts={contacts} />);
    expect(
      screen.getByRole("option", { name: /Cap. Exemplo.*previsto no GBM.*escala DOP/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /Ten. Outro.*contato confirmado/ }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "0" } });
    expect(screen.getByLabelText(/posto e nome/)).toHaveValue("Cap. Exemplo");
    expect(screen.getByLabelText(/Contato de destino/)).toHaveValue("5596991112233");
    fireEvent.change(screen.getByLabelText(/Contato de destino/), {
      target: { value: "5596995556677" },
    });
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(screen.getByLabelText(/posto e nome/)).toHaveValue("Cap. Exemplo");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "1" } });
    expect(screen.getByLabelText(/posto e nome/)).toHaveValue("Ten. Outro");
    expect(screen.getByLabelText(/Contato de destino/)).toHaveValue("5511992223344");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "" } });
    expect(screen.getByLabelText(/posto e nome/)).toHaveValue("");
    expect(screen.getByLabelText(/Contato de destino/)).toHaveValue("");
  });
  it("preserva os dados de um convite existente quando a agenda está vazia", () => {
    render(
      <OfficerContactFields
        recipientName="Cap. Existente"
        recipientContact="contato@exemplo.invalid"
      />,
    );
    expect(screen.getByLabelText(/posto e nome/)).toHaveValue("Cap. Existente");
    expect(screen.getByLabelText(/Contato de destino/)).toHaveValue("contato@exemplo.invalid");
    expect(screen.getByText(/Os oficiais aparecem aqui após/)).toBeInTheDocument();
  });
});

it("identifica a sugestão vinda da escala do oficial de praia", () => {
  render(
    <OfficerContactFields
      contacts={[{ officer_name: "CAP PRAIA", phone: "5596991234567", source: "roster-praia" }]}
    />,
  );
  expect(
    screen.getByRole("option", { name: /CAP PRAIA.*oficial de praia · escala/ }),
  ).toBeInTheDocument();
});
