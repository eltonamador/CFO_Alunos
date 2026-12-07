import { describe, expect, it } from "vitest";
import { parseDopRosterText } from "./dopRosterParser";

const sample = `OFÍCIO Nº 360101.0077.6720.0258/2026 DOP-SAD
(0123/2026 – DOP)
ESCALA DE SUPERIOR DE DIA Nº 01
DATA DIA OFICIAL SUPERIOR MATRÍCULA TELEFONE
14/10/2026 Quarta-feira TEN CEL HEYDER 681598 99151-5672
DISTRIBUIÇÃO DOS CONDUTORES
ESCALA DE OFICIAL CHEFE DO SOCORRO Nº 02
1º GBM (Macapá/Centro)
DATA DIA OFICIAL CHEFE DO SOS MATRÍCULA TELEFONE
14/10/2026 Quarta-feira CAP SANT'ANA 1195638 98441-4800
ESCALA DE OFICIAL DIA/CH SOS/CMDO SOS Nº 03
2º GBM – (Macapá/Norte)
DATA DIA MILITAR MATRÍCULA TELEFONE
14/102026 Quarta-feira SUBTEN DAMASCENO 452076 98113-3414
5º GBM – (Santana/AP)
DATA DIA MILITAR MATRÍCULA TELEFONE
14/102026 Quarta-feira 2º TEN ANNE 682128 99169-4212`;

describe("parseDopRosterText", () => {
  it("identifica as quatro tabelas, a referência DOP e os telefones sem DDD", () => {
    const result = parseDopRosterText(sample);
    expect(result.reference).toBe("DOP 0123/2026");
    expect(result.complete).toBe(true);
    expect(result.entries).toHaveLength(4);
    expect(result.entries.find((entry) => entry.site_code === "superior")).toMatchObject({
      responsible_name: "TEN CEL HEYDER",
      phone: "5596991515672",
    });
    expect(result.entries.find((entry) => entry.site_code === "gbm2")?.is_officer).toBe(false);
  });

  it("sinaliza quando falta uma posição", () => {
    const result = parseDopRosterText(
      sample.replace("14/102026 Quarta-feira 2º TEN ANNE 682128 99169-4212", ""),
    );
    expect(result.complete).toBe(false);
    expect(result.warnings.join(" ")).toContain("gbm5");
  });

  it("reconcilia patente abreviada pela mesma matrícula e telefone", () => {
    const result = parseDopRosterText(
      sample.replace(
        "14/102026 Quarta-feira SUBTEN DAMASCENO 452076 98113-3414",
        "14/102026 Quarta-feira 2º TEN ANNE 682128 99169-4212\n15/10/2026 Quinta-feira 2º ANNE 682128 99169-4212",
      ),
    );
    expect(result.warnings.some((warning) => warning.includes("patente abreviada"))).toBe(true);
    expect(
      result.entries.find((entry) => entry.duty_date === "2026-10-15" && entry.site_code === "gbm2")
        ?.responsible_name,
    ).toBe("2º TEN ANNE");
  });
});
