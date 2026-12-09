import { it, expect } from "vitest";
import { preview, totals, type Row } from "./ar-cv";
const a: Row = {
  broker: 222,
  label: "Liliane",
  team: "Bravacasa",
  manager: "Liliane",
  manager_id: 222,
  stage: 4,
  stage_name: "Em atendimento",
  total: 1,
  recent: 0,
  overdue: 0,
  critical: 1,
  unknown: 0,
};
const b = { ...a, broker: 24, label: "Cláudio", critical: 0, recent: 1 };
it("lista apenas os casos ativos do corretor acima de 30 dias, do mais antigo ao mais recente", () => {
  const date = "01/10/2026";
  const rows = [
    {
      ...a,
      priorities: [
        { id: 101, days: 31, date },
        { id: 102, days: 30, date },
      ],
    },
    { ...a, stage: 8, priorities: [{ id: 103, phone: "+55 (41) 99999-1234", days: 68, date }] },
    { ...a, stage: 3, priorities: [{ id: 104, days: 60, date }] },
    { ...b, priorities: [{ id: 105, phone: "41999992222", days: 62, date }] },
  ];
  const text = preview(rows, "hoje", 222);
  expect(text).toContain("Registro até 7 dias");
  expect(text.match(/Lead #\d+/g)).toEqual(["Lead #103", "Lead #101"]);
  expect(text.match(/https:\/\/wa\.me\/\d+/g)).toEqual(["https://wa.me/5541999991234"]);
  expect(text).toContain("Telefone indisponível");
  expect(text).not.toContain("cvcrm.com.br");
  expect(preview(rows, "hoje")).not.toContain("wa.me");
  expect(preview(rows, "hoje")).not.toContain("Lead #");
});
it("separa vendas e descartes dos prazos", () =>
  expect(totals([a, b, { ...a, stage: 3 }, { ...a, stage: 6 }])).toMatchObject({
    active: 2,
    recent: 1,
    critical: 1,
    sold: 1,
    discarded: 1,
  }));
it("separa as duas funções da gestora", () => {
  expect(preview([a, b], "hoje")).toContain("Cláudio");
  expect(preview([a, b], "hoje", 222)).not.toContain("Cláudio");
  expect(preview([a, b], "hoje", 222)).toContain("ativa — 1");
});
it("recusa consolidar equipes diferentes", () =>
  expect(preview([a, { ...b, manager_id: 313 }], "hoje")).toBe(""));
it("mantém corretor sem carteira", () =>
  expect(preview([{ ...a, total: 0, critical: 0, stage: null }], "hoje")).toContain(
    "⚪ Liliane — 0 ativos",
  ));
