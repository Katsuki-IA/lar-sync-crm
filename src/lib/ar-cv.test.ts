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
